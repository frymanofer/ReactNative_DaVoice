// The wake word + STT engine of the SV test app: the same start-up order as the car agent
// (example_car_agent/src/wakeword/index.ts initializeWakewordBootstrap), without TTS, narration or the agent.
//   1) the shared audio routing policy on the wake word and on STT/TTS
//   2) one wake-word instance ("Hey DaVoice"), its listener, the licenses
//   3) wake word started, paused gently; STT started ALONE (Speech.start: no TTS, no model to load), STT paused; wake word resumed
// Then one test at a time owns the microphone: the wake-word loop (STT paused) or STT (wake word paused gently).
import { PermissionsAndroid, Platform } from 'react-native';
import Speech from 'react-native-davoice/speech';
import type { AudioRoutingConfig as SpeechAudioRoutingConfig, SpeechResultsEvent } from 'react-native-davoice/speech';
import { createKeyWordRNBridgeInstance, setWakewordAudioRoutingConfig } from 'react-native-wakeword';
import type { KeyWordRNBridgeInstance } from 'react-native-wakeword';
import { defaultAudioRoutingConfig } from './audioRouting';
import { LICENSE_KEY } from './license';
import { SV_SPEAKER_ID } from './sv';

export const WAKE_MODEL = 'hey_davoice_model_28_06042026.dm';
export const WAKE_PHRASE = 'Hey DaVoice';
// the car agent's instance settings (instanceConfigs)
export const WAKE_THRESHOLD = 0.999;
const WAKE_BUFFER_CNT = 3;
const WAKE_MS_BETWEEN_CALLBACKS = 1000;
const STT_LOCALE = 'en-US';

export type GateTiming = { preRollMs: number; hangoverMs: number; decisionIntervalMs: number };
export type Owner = 'wake' | 'stt' | 'enroll' | 'none';

let instance: KeyWordRNBridgeInstance | null = null;
let listener: { remove?: () => void } | null = null;
let owner: Owner = 'none';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (...a: unknown[]) => console.log('[SVTEST]', ...a);

export async function ensureMicPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;   // iOS asks when the microphone first starts
  if (await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO)) return true;
  return (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO)) === PermissionsAndroid.RESULTS.GRANTED;
}

/** Starts both engines; the wake word is listening (without speaker verification) when it resolves. */
export async function initEngine(handlers: {
  onWake: (phrase: string) => void;
  onSttResult: (e: SpeechResultsEvent, final: boolean) => void;
  onSttError?: (e: unknown) => void;
}): Promise<void> {
  try {
    await setWakewordAudioRoutingConfig(defaultAudioRoutingConfig as never);
  } catch (e) {
    log('setWakewordAudioRoutingConfig failed (ignored):', e);
  }
  try {
    await Speech.setAudioRoutingConfig(defaultAudioRoutingConfig as SpeechAudioRoutingConfig);
  } catch (e) {
    log('Speech.setAudioRoutingConfig failed (wake word config used):', e);
  }

  const inst = await createKeyWordRNBridgeInstance('sv_test_instance', false);
  try {
    await inst.createInstanceMulti([WAKE_MODEL], [WAKE_THRESHOLD], [WAKE_BUFFER_CNT], [WAKE_MS_BETWEEN_CALLBACKS]);
  } catch (e) {
    // a JS reload (Metro) keeps the native instance of the previous run: close it and start clean (2026-12-08 S20)
    if (!/already exists/i.test(String((e as Error)?.message ?? e))) throw e;
    log('wake word instance left from a reload: destroying it');
    try { await inst.stopKeywordDetection(); } catch {}
    await inst.destroyInstance();
    await inst.createInstanceMulti([WAKE_MODEL], [WAKE_THRESHOLD], [WAKE_BUFFER_CNT], [WAKE_MS_BETWEEN_CALLBACKS]);
  }
  instance = inst;
  listener = inst.onKeywordDetectionEvent((phrase: string) => handlers.onWake(phrase));

  if (!(await inst.setKeywordDetectionLicense(LICENSE_KEY))) throw new Error('Wake word license not valid for this app id');
  if (!(await Speech.setLicense(LICENSE_KEY))) throw new Error('Speech license not valid for this app id');

  await inst.startKeywordDetection(WAKE_THRESHOLD, true);
  await inst.pauseDetection(false);
  await sleep(100);

  Speech.onSpeechResults = (e: SpeechResultsEvent) => handlers.onSttResult(e, true);
  Speech.onSpeechPartialResults = (e: SpeechResultsEvent) => handlers.onSttResult(e, false);
  Speech.onSpeechError = (e: unknown) => handlers.onSttError?.(e);
  try {
    if (Platform.OS === 'android') {
      try { await Speech.pauseSpeechRecognition(); } catch {}
    }
    // STT only: initAll would also load a TTS model, and this app has none (2026-12-08: start-up failed on it). The speaker set, the
    // gate timing and pause / unpause all use the same native STT module.
    await Speech.start(STT_LOCALE);
    try { await Speech.pauseSpeechRecognition(); } catch {}
  } finally {
    await inst.unPauseDetection();
    owner = 'wake';
  }
  log('engine ready; wake word listening');
}

/** Speaker verification on (this enrollment, in the wake word AND STT) or off (null). Live: no restart. */
export async function setSpeaker(enrollmentJsonOrPath: string | null): Promise<{ wake: string[]; stt: string[] }> {
  if (!instance) throw new Error('engine not started');
  if (enrollmentJsonOrPath) {
    const wake = await instance.addSpeaker(SV_SPEAKER_ID, enrollmentJsonOrPath);
    const stt = await Speech.addSpeaker(SV_SPEAKER_ID, enrollmentJsonOrPath);
    log('speaker on', { wake, stt });
    return { wake, stt };
  }
  await instance.setSpeakers([]);
  await Speech.setSpeakers([]);
  log('speaker off');
  return { wake: [], stt: [] };
}

/**
 * The new gate timing (react-native-wakeword 1.1.177 / react-native-davoice 1.0.145), applied live (no restart) to the wake word, STT or
 * both; resolves the timing now in use in each. Missing or negative = keep; native clamps: pre-roll <= 10000, hangover <= 60000,
 * interval <= 10000; the wake word's pre-roll is rounded up to whole 80 ms frames. Defaults differ per engine AND platform
 * (iOS STT 500/400/0, wake word 640/1000/0; Android STT 1000/1000/500, wake word 640/400/500).
 */
export async function setGateTiming(t: Partial<GateTiming>, target: 'both' | 'wake' | 'stt' = 'both'): Promise<{ wake: GateTiming; stt: GateTiming }> {
  if (!instance) throw new Error('engine not started');
  const wake = target === 'stt' ? await instance.getSpeakerGateTiming() : await instance.setSpeakerGateTiming(t);
  const stt = (target === 'wake' ? await Speech.getSpeakerGateTiming() : await Speech.setSpeakerGateTiming(t)) as GateTiming;
  log('gate timing', JSON.stringify(t), '-> wake', JSON.stringify(wake), 'stt', JSON.stringify(stt));
  return { wake, stt };
}

export async function getGateTiming(): Promise<{ wake: GateTiming; stt: GateTiming }> {
  if (!instance) throw new Error('engine not started');
  return { wake: await instance.getSpeakerGateTiming(), stt: (await Speech.getSpeakerGateTiming()) as GateTiming };
}

/** Gives the microphone to one test. 'none' pauses both (the microphone stays open). */
export async function giveMicTo(next: Owner): Promise<void> {
  if (!instance || next === owner) return;
  log('mic', owner, '->', next);
  // release
  if (owner === 'stt') {
    try { await Speech.pauseSpeechRecognition(); } catch {}
  } else if (owner === 'wake') {
    // Android: the wake word gives the microphone up for the enrollment recorder (car agent, 2026-11-22 S20)
    await instance.pauseDetection(next === 'enroll' && Platform.OS === 'android');
  } else if (owner === 'enroll' && next !== 'wake') {
    await instance.pauseDetection(false);
  }
  // take
  if (next === 'wake') {
    await instance.unPauseDetection();
  } else if (next === 'stt') {
    if (owner === 'enroll') await instance.unPauseDetection().then(() => instance!.pauseDetection(false));
    await Speech.unPauseSpeechRecognition(-1, 0);
  }
  owner = next;
}

export function micOwner(): Owner {
  return owner;
}

export async function stopEngine(): Promise<void> {
  try { listener?.remove?.(); } catch {}
  try { await instance?.stopKeywordDetection(); } catch {}
  try { await Speech.pauseSpeechRecognition(); } catch {}
  instance = null;
  owner = 'none';
}
