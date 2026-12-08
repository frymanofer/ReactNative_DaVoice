// DaVoice SV Test: compare speaker-verification (SV) settings on a phone.
//   1. Onboarding: record the owner's voice signature (5 sentences), saved as sv_enrollment.json.
//   2. Wake word loop: say "Hey DaVoice" again and again; every detection is counted.
//   3. STT + SV: speak; only what passes the speaker gate is transcribed (with the speaker ids).
// The settings on top apply live to the wake word AND STT: SV on/off and the speaker-gate timing (pre-roll, hangover, decision
// interval; react-native-wakeword 1.1.177 / react-native-davoice 1.0.145). Their defaults differ per engine and platform, so each
// engine's timing is shown and "Library defaults" puts back each one's own. Results are counted per test, per setting and per speaker
// (Owner / Other) with your attempts, so the settings can be compared: Owner should pass, Other should not, no clipped first words
// (pre-roll too short), no cut endings (hangover too short).
// Grid to compare (davoice_phonemes_private, 2026-12-08): check every 0/160/250/500 ms, hangover 400/1000/1500, pre-roll 640/1000/2000.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  SafeAreaView, ScrollView, Share, StatusBar, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import RNFS from 'react-native-fs';
import type { SpeechResultsEvent } from 'react-native-davoice/speech';
import {
  ensureMicPermission, getGateTiming, giveMicTo, initEngine, setGateTiming, setSpeaker, WAKE_PHRASE, type GateTiming,
} from './src/engine';
import {
  enrollmentSentences, loadEnrollmentJsonFromFile, runSpeakerVerifyEnrollment, SV_ONBOARDING_SAMPLE_COUNT, writeEnrollmentJsonToFile,
} from './src/sv';

type Tab = 'enroll' | 'wake' | 'stt';
type Tester = 'Owner' | 'Other';
type Bucket = { test: 'wake' | 'stt'; config: string; tester: Tester; attempts: number; passes: number };
type LogLine = { t: string; text: string };

const RESULTS_FILE = `${RNFS.DocumentDirectoryPath}/sv_test_results.json`;
type Timings = { wake: GateTiming; stt: GateTiming };
const GRID: Record<keyof GateTiming, number[]> = { preRollMs: [640, 1000, 2000], hangoverMs: [400, 1000, 1500], decisionIntervalMs: [0, 160, 250, 500] };
const timingText = (t: GateTiming) => `pre ${t.preRollMs} · hang ${t.hangoverMs} · int ${t.decisionIntervalMs}`;
const now = () => new Date().toTimeString().slice(0, 8);

export default function App() {
  const [status, setStatus] = useState('Starting...');
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>('enroll');
  const [enrollmentPath, setEnrollmentPath] = useState<string | null>(null);
  const [svOn, setSvOn] = useState(false);
  const [timings, setTimings] = useState<Timings | null>(null);
  const [defaults, setDefaults] = useState<Timings | null>(null);
  const [edit, setEdit] = useState({ preRollMs: '', hangoverMs: '', decisionIntervalMs: '' });
  const [tester, setTester] = useState<Tester>('Owner');
  const [running, setRunning] = useState<'wake' | 'stt' | null>(null);
  const [buckets, setBuckets] = useState<Record<string, Bucket>>({});
  const [log, setLog] = useState<LogLine[]>([]);
  const [partial, setPartial] = useState('');
  const [enrollStep, setEnrollStep] = useState<{ collected: number; target: number } | null>(null);
  const [enrolling, setEnrolling] = useState(false);

  // the bucket the next detection / transcript counts into (refs: the native callbacks are set once)
  const keyRef = useRef({ test: 'wake' as 'wake' | 'stt', config: 'SV off', tester: 'Owner' as Tester });
  const runningRef = useRef<'wake' | 'stt' | null>(null);
  runningRef.current = running;

  const test: 'wake' | 'stt' = running ?? (tab === 'stt' ? 'stt' : 'wake');
  // the setting under test is the timing of the engine being tested
  const configLabel = svOn && timings ? `SV on · ${timingText(timings[test])}` : 'SV off';
  keyRef.current = { test, config: configLabel, tester };

  const addLog = useCallback((text: string) => {
    console.log('[SVTEST]', text);
    setLog((l) => [{ t: now(), text }, ...l].slice(0, 80));
  }, []);

  const bump = useCallback((field: 'attempts' | 'passes', delta = 1, test?: 'wake' | 'stt') => {
    const k = { ...keyRef.current, test: test ?? keyRef.current.test };
    const id = `${k.test}|${k.config}|${k.tester}`;
    setBuckets((b) => {
      const cur = b[id] ?? { test: k.test, config: k.config, tester: k.tester, attempts: 0, passes: 0 };
      const next = { ...b, [id]: { ...cur, [field]: Math.max(0, cur[field] + delta) } };
      RNFS.writeFile(RESULTS_FILE, JSON.stringify(Object.values(next), null, 1), 'utf8').catch(() => undefined);
      return next;
    });
  }, []);

  // start-up: permission, engines, the saved enrollment, the library's default gate timing
  useEffect(() => {
    (async () => {
      try {
        if (!(await ensureMicPermission())) {
          setStatus('Microphone permission is needed.');
          return;
        }
        await initEngine({
          onWake: (phrase) => {
            if (runningRef.current !== 'wake') return;
            bump('passes', 1, 'wake');
            addLog(`WAKE "${phrase}" (${keyRef.current.tester}, ${keyRef.current.config})`);
          },
          onSttResult: (e: SpeechResultsEvent, final) => {
            if (runningRef.current !== 'stt') return;
            const text = (e.value ?? [])[0] ?? '';
            if (!final) {
              setPartial(text);
              return;
            }
            setPartial('');
            if (!text.trim()) return;
            bump('passes', 1, 'stt');
            const ids = e.speakerIds?.length ? e.speakerIds.join(', ') : e.speakerId ?? '-';
            addLog(`STT "${text}" speakers [${ids}] (${keyRef.current.tester}, ${keyRef.current.config})`);
          },
          onSttError: (e) => addLog(`STT error ${JSON.stringify(e)}`),
        });
        const saved = await loadEnrollmentJsonFromFile();
        if (saved) setEnrollmentPath(`${RNFS.DocumentDirectoryPath}/sv_enrollment.json`);
        const t = await getGateTiming();
        setDefaults(t);
        setTimings(t);
        setEdit({ preRollMs: String(t.wake.preRollMs), hangoverMs: String(t.wake.hangoverMs), decisionIntervalMs: String(t.wake.decisionIntervalMs) });
        await giveMicTo('none');
        setReady(true);
        setStatus(saved ? 'Ready. A saved voice signature was found.' : 'Ready. Record a voice signature first (Onboarding).');
        addLog(`ready; library defaults: wake word ${timingText(t.wake)}; STT ${timingText(t.stt)}`);
      } catch (e) {
        setStatus(`Start-up failed: ${String((e as Error)?.message ?? e)}`);
        addLog(`start-up failed: ${String(e)}`);
      }
    })();
  }, [addLog, bump]);

  async function toggleSv(on: boolean) {
    if (on && !enrollmentPath) return;
    try {
      await setSpeaker(on ? enrollmentPath : null);
      setSvOn(on);
      addLog(on ? 'SV on (wake word + STT)' : 'SV off (wake word + STT)');
    } catch (e) {
      addLog(`SV switch failed: ${String(e)}`);
    }
  }

  async function applyTiming(target: 'both' | 'wake' | 'stt') {
    const want = { preRollMs: Number(edit.preRollMs), hangoverMs: Number(edit.hangoverMs), decisionIntervalMs: Number(edit.decisionIntervalMs) };
    if (Object.values(edit).some((v) => v.trim() === '') || Object.values(want).some((v) => !Number.isFinite(v) || v < 0)) {
      addLog('gate timing: enter numbers >= 0');
      return;
    }
    try {
      const r = await setGateTiming(want, target);
      setTimings(r);
      addLog(`gate timing (${target}) now: wake word ${timingText(r.wake)}; STT ${timingText(r.stt)}`);
    } catch (e) {
      addLog(`gate timing failed: ${String(e)}`);
    }
  }

  async function restoreDefaults() {
    if (!defaults) return;
    try {
      await setGateTiming(defaults.wake, 'wake');
      const r = await setGateTiming(defaults.stt, 'stt');
      setTimings(r);
      setEdit({ preRollMs: String(r[test].preRollMs), hangoverMs: String(r[test].hangoverMs), decisionIntervalMs: String(r[test].decisionIntervalMs) });
      addLog(`library defaults back: wake word ${timingText(r.wake)}; STT ${timingText(r.stt)}`);
    } catch (e) {
      addLog(`restore failed: ${String(e)}`);
    }
  }

  async function run(test: 'wake' | 'stt' | null) {
    try {
      await giveMicTo(test ?? 'none');
      setRunning(test);
      setPartial('');
      addLog(test ? `${test === 'wake' ? 'Wake word loop' : 'STT'} started` : 'stopped');
    } catch (e) {
      addLog(`mic switch failed: ${String(e)}`);
    }
  }

  async function enroll() {
    setEnrolling(true);
    setEnrollStep({ collected: 0, target: SV_ONBOARDING_SAMPLE_COUNT });
    try {
      if (svOn) await toggleSv(false);
      await run(null);
      await giveMicTo('enroll');
      const json = await runSpeakerVerifyEnrollment((m) => setStatus(m), SV_ONBOARDING_SAMPLE_COUNT, {
        onProgress: (collected, target) => setEnrollStep({ collected, target }),
      });
      const path = await writeEnrollmentJsonToFile(json);
      setEnrollmentPath(path);
      setStatus('Voice signature saved. Turn SV on and start a test.');
      addLog(`enrollment saved (${json.length} chars)`);
    } catch (e) {
      setStatus(`Enrollment failed: ${String((e as Error)?.message ?? e)}`);
      addLog(`enrollment failed: ${String(e)}`);
    } finally {
      await giveMicTo('none').catch(() => undefined);
      setEnrolling(false);
      setEnrollStep(null);
    }
  }

  async function shareResults() {
    const rows = Object.values(buckets).sort((a, b) => (a.test + a.config + a.tester).localeCompare(b.test + b.config + b.tester));
    const text = ['DaVoice SV test results', ...rows.map((r) =>
      `${r.test === 'wake' ? 'Wake word' : 'STT'} | ${r.config} | ${r.tester} | passed ${r.passes} of ${r.attempts} attempts${r.attempts ? ` (${Math.round((100 * r.passes) / r.attempts)}%)` : ''}`)].join('\n');
    await Share.share({ message: text });
  }

  const current = buckets[`${keyRef.current.test}|${configLabel}|${tester}`];
  const sentences = enrollmentSentences(WAKE_PHRASE);

  return (
    <SafeAreaView style={s.root}>
      <StatusBar barStyle="light-content" />
      <Text style={s.title}>DaVoice SV Test</Text>
      <Text style={s.status} numberOfLines={3}>{status}</Text>

      {/* shared settings */}
      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.label}>Speaker verification</Text>
          <Switch value={svOn} onValueChange={toggleSv} disabled={!ready || !enrollmentPath || enrolling} />
        </View>
        <Text style={s.small}>{enrollmentPath ? 'Voice signature: saved' : 'Voice signature: none (Onboarding)'}</Text>
        <Text style={[s.label, { marginTop: 8 }]}>Speaker-gate timing (ms)</Text>
        <View style={s.row}>
          {(['preRollMs', 'hangoverMs', 'decisionIntervalMs'] as const).map((k) => (
            <View key={k} style={s.field}>
              <Text style={s.small}>{k === 'preRollMs' ? 'Pre-roll' : k === 'hangoverMs' ? 'Hangover' : 'Check every'}</Text>
              <TextInput
                style={s.input} keyboardType="numeric" value={edit[k]} editable={ready}
                onChangeText={(v) => setEdit((e) => ({ ...e, [k]: v.replace(/[^0-9]/g, '') }))}
              />
              <View style={s.chips}>
                {GRID[k].map((v) => (
                  <TouchableOpacity key={v} style={[s.chip, edit[k] === String(v) && s.chipOn]} onPress={() => setEdit((e) => ({ ...e, [k]: String(v) }))}>
                    <Text style={s.chipText}>{v}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))}
        </View>
        <View style={s.row}>
          <Btn label="Apply to both" onPress={() => applyTiming('both')} disabled={!ready} />
          <Btn label="Wake only" onPress={() => applyTiming('wake')} disabled={!ready} />
          <Btn label="STT only" onPress={() => applyTiming('stt')} disabled={!ready} />
          <Btn label="Library defaults" onPress={restoreDefaults} disabled={!ready || !defaults} />
        </View>
        <Text style={s.small}>In use: wake word {timings ? timingText(timings.wake) : '-'}</Text>
        <Text style={s.small}>In use: STT {timings ? timingText(timings.stt) : '-'}</Text>
        <View style={[s.row, { marginTop: 8 }]}>
          <Text style={s.label}>Who is speaking</Text>
          <View style={s.row}>
            {(['Owner', 'Other'] as const).map((t) => (
              <Btn key={t} label={t} active={tester === t} onPress={() => setTester(t)} />
            ))}
          </View>
        </View>
      </View>

      {/* tabs */}
      <View style={s.tabs}>
        {([['enroll', '1. Onboarding'], ['wake', '2. Wake word loop'], ['stt', '3. STT + SV']] as const).map(([k, l]) => (
          <TouchableOpacity key={k} style={[s.tab, tab === k && s.tabOn]} disabled={!!running || enrolling} onPress={() => setTab(k)}>
            <Text style={[s.tabText, tab === k && s.tabTextOn]}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={s.body} contentContainerStyle={{ paddingBottom: 24 }}>
        {tab === 'enroll' && (
          <View>
            <Text style={s.small}>Read each sentence when asked, in your normal voice, about 20 cm from the phone.</Text>
            {sentences.map((line, i) => (
              <Text key={i} style={[s.sentence, enrollStep && i === enrollStep.collected && s.sentenceOn, enrollStep && i < enrollStep.collected && s.sentenceDone]}>
                {i + 1}. {line}
              </Text>
            ))}
            <Btn label={enrolling ? 'Recording...' : enrollmentPath ? 'Record again' : 'Record voice signature'} onPress={enroll} disabled={!ready || enrolling} big />
          </View>
        )}

        {tab !== 'enroll' && (
          <View>
            <Text style={s.small}>
              {tab === 'wake'
                ? `Say "${WAKE_PHRASE}" and tap "+1 attempt" each time. Owner: every attempt should be detected. Other: none should be.`
                : 'Say a sentence and tap "+1 attempt" each time. Owner: every sentence should be transcribed. Other: nothing should be.'}
            </Text>
            <Btn
              label={running === tab ? 'Stop' : tab === 'wake' ? 'Start wake word loop' : 'Start STT'}
              onPress={() => run(running === tab ? null : tab)} disabled={!ready || enrolling} big
            />
            <View style={s.counter}>
              <Text style={s.counterBig}>{current?.passes ?? 0} / {current?.attempts ?? 0}</Text>
              <Text style={s.small}>{tab === 'wake' ? 'detections' : 'transcripts'} / attempts · {tester} · {configLabel}</Text>
              <View style={s.row}>
                <Btn label="+1 attempt" onPress={() => bump('attempts', 1, tab)} big />
                <Btn label="-1" onPress={() => bump('attempts', -1, tab)} />
                <Btn label="-1 pass" onPress={() => bump('passes', -1, tab)} />
              </View>
            </View>
            {tab === 'stt' && !!partial && <Text style={s.partial}>… {partial}</Text>}
          </View>
        )}

        <View style={[s.row, { marginTop: 12 }]}>
          <Text style={s.label}>Results</Text>
          <Btn label="Share" onPress={shareResults} disabled={Object.keys(buckets).length === 0} />
          <Btn label="Clear" onPress={() => { setBuckets({}); RNFS.unlink(RESULTS_FILE).catch(() => undefined); }} />
        </View>
        {Object.values(buckets).map((b) => (
          <Text key={`${b.test}|${b.config}|${b.tester}`} style={s.result}>
            {b.test === 'wake' ? 'Wake' : 'STT'} · {b.tester} · {b.config}: {b.passes}/{b.attempts}
            {b.attempts ? ` (${Math.round((100 * b.passes) / b.attempts)}%)` : ''}
          </Text>
        ))}
        <Text style={[s.label, { marginTop: 12 }]}>Log</Text>
        {log.map((l, i) => (
          <Text key={i} style={s.log}>{l.t} {l.text}</Text>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function Btn({ label, onPress, disabled, active, big }: { label: string; onPress: () => void; disabled?: boolean; active?: boolean; big?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} style={[s.btn, big && s.btnBig, active && s.btnOn, disabled && s.btnOff]}>
      <Text style={[s.btnText, active && s.btnTextOn]}>{label}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0F1218', paddingHorizontal: 14 },
  title: { color: '#F5F7FA', fontSize: 22, fontWeight: '800', marginTop: 12 },
  status: { color: '#A9B4C8', fontSize: 13, marginVertical: 6 },
  card: { backgroundColor: '#171C26', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#283043' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  label: { color: '#E6EBF2', fontSize: 15, fontWeight: '700' },
  small: { color: '#8C97AD', fontSize: 12, marginTop: 4 },
  field: { flex: 1, minWidth: 90 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  chip: { paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, backgroundColor: '#283043' },
  chipOn: { backgroundColor: '#3E5BC2' },
  chipText: { color: '#E6EBF2', fontSize: 11 },
  input: { color: '#F5F7FA', borderWidth: 1, borderColor: '#3A4560', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6, fontSize: 15 },
  tabs: { flexDirection: 'row', marginTop: 10, gap: 6 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: '#171C26', alignItems: 'center' },
  tabOn: { backgroundColor: '#3E5BC2' },
  tabText: { color: '#A9B4C8', fontSize: 13, fontWeight: '600' },
  tabTextOn: { color: '#FFFFFF' },
  body: { flex: 1, marginTop: 10 },
  sentence: { color: '#8C97AD', fontSize: 15, marginVertical: 5 },
  sentenceOn: { color: '#FFFFFF', fontWeight: '700' },
  sentenceDone: { color: '#5FBF8A' },
  counter: { alignItems: 'center', marginVertical: 12, padding: 12, backgroundColor: '#171C26', borderRadius: 12 },
  counterBig: { color: '#FFFFFF', fontSize: 44, fontWeight: '800', fontVariant: ['tabular-nums'] },
  partial: { color: '#C9D3E6', fontStyle: 'italic', marginTop: 6 },
  result: { color: '#E6EBF2', fontSize: 13, marginTop: 4 },
  log: { color: '#8C97AD', fontSize: 11, marginTop: 2, fontVariant: ['tabular-nums'] },
  btn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: '#283043', marginTop: 6 },
  btnBig: { paddingVertical: 12, paddingHorizontal: 18 },
  btnOn: { backgroundColor: '#3E5BC2' },
  btnOff: { opacity: 0.4 },
  btnText: { color: '#E6EBF2', fontSize: 14, fontWeight: '600', textAlign: 'center' },
  btnTextOn: { color: '#FFFFFF' },
});
