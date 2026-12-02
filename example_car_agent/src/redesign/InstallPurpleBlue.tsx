import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StatusBar, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { F } from './theme';
import type { InstallScreenProps } from './InstallSpeedometerScreen';

// The Purple Blue install screen, built from the designer's file (Skin Puple Blue/source/Download.dc.html,
// screens/02_Install.png). Same props and actions as the green one; Retry (on an error) is the app's, not in the design.
const W = 390;
const CX = 170, CY = 170, R = 128, START = 135, SWEEP = 270;
const ang = (v: number) => START + (SWEEP * v) / 100;
const pt = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)] as const;
};
const arc = (from: number, to: number) => {
  if (to - from < 0.5) to = from + 0.5;
  const [x1, y1] = pt(ang(from), R), [x2, y2] = pt(ang(to), R);
  const large = ((to - from) * SWEEP) / 100 > 180 ? 1 : 0;
  return `M${x1} ${y1} A${R} ${R} 0 ${large} 1 ${x2} ${y2}`;
};
type StageState = 'todo' | 'active' | 'done' | 'failed';

export default function InstallPurpleBlue(props: InstallScreenProps) {
  const { name, code, sizeMB, pct, mbDone, mbTotal, stage, installed, error } = props;
  const { width } = useWindowDimensions();
  const s = width / W;
  const d = (v: number) => v * s;
  const v = Math.max(0, Math.min(100, Math.round(pct)));

  const needle = useRef(new Animated.Value(v)).current;
  useEffect(() => {
    Animated.timing(needle, { toValue: v, duration: 350, easing: Easing.bezier(0.3, 1.25, 0.5, 1), useNativeDriver: false }).start();
  }, [needle, v]);

  const done = installed;
  const downloadState: StageState = installed || stage === 'verify' ? 'done' : error ? 'failed' : 'active';
  const verifyState: StageState = installed ? 'done' : stage === 'verify' ? (error ? 'failed' : 'active') : 'todo';
  const stages: { label: string; detail: string; state: StageState }[] = [
    { label: 'Downloading', detail: stage ? `${mbDone} / ${mbTotal} MB` : error ? '' : 'starting…', state: downloadState },
    { label: 'Checking the download', detail: verifyState === 'active' ? 'verifying…' : '', state: verifyState },
    { label: 'Installed on the engine', detail: installed ? 'ready' : '', state: installed ? 'done' : 'todo' },
  ];

  const ticks = [];
  for (let i = 0; i <= 100; i += 5) {
    const major = i % 10 === 0;
    const [x1, y1] = pt(ang(i), major ? 104 : 110), [x2, y2] = pt(ang(i), 116);
    ticks.push(<Line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={i <= v ? '#A1B9E9' : '#3A4460'} strokeWidth={major ? 3 : 1.5} strokeLinecap="round" />);
  }
  const labels = [];
  for (let i = 0; i <= 100; i += 10) {
    const [x, y] = pt(ang(i), 88);
    labels.push(
      <SvgText key={i} x={x} y={y + 4.5} fill={i <= v ? '#F9FAFB' : '#5F6A85'} fontFamily={F.bold} fontSize={13} textAnchor="middle">
        {String(i)}
      </SvgText>,
    );
  }

  const top = (StatusBar.currentHeight ?? 0) + d(34);
  const dialW = d(340), dialH = d(320);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <View style={[styles.header, { paddingTop: top, paddingHorizontal: d(24), gap: d(6) }]}>
        <Text style={[styles.eyebrow, { fontSize: d(11), letterSpacing: d(11) * 0.22 }]}>{done ? 'INSTALLED' : 'INSTALLING LANGUAGE PACK'}</Text>
        <Text style={[styles.title, { fontSize: d(24), letterSpacing: d(24) * 0.02 }]}>{name}</Text>
        <Text style={[styles.sub, { fontSize: d(13) }]}>{`${code} voice pack · ${sizeMB} MB`}</Text>
      </View>

      <View style={{ marginTop: d(26), width: dialW, height: dialH }} accessibilityLabel={`${v} percent installed`}>
        <Svg width={dialW} height={dialH} viewBox="0 0 340 320">
          <Circle cx={CX} cy={CY} r={152} fill="rgba(10, 14, 28, 0.85)" stroke="#3A4460" strokeWidth={3} />
          <Circle cx={CX} cy={CY} r={146} fill="none" stroke="#2A3142" strokeWidth={1} />
          <Path d={arc(0, 100)} fill="none" stroke="#1B2131" strokeWidth={12} strokeLinecap="round" />
          <Path d={arc(0, Math.max(v, 0.5))} fill="none" stroke="rgba(110, 142, 245, 0.35)" strokeWidth={20} strokeLinecap="round" />
          <Path d={arc(0, Math.max(v, 0.5))} fill="none" stroke="#6E8EF5" strokeWidth={12} strokeLinecap="round" />
          {ticks}
          {labels}
        </Svg>
        {/* Needle: rotated by an RN transform, not by animating the SVG `rotation` prop. react-native-svg's
            G.setNativeProps rebuilds the transform from the changed prop only (no originX/originY), so an
            animated rotation turns around the SVG's top-left corner and the needle leaves the dial.
            The overlay is a 340x340 square whose center is the hub (CX, CY), the default transform origin. */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: dialW,
            height: dialW,
            transform: [{ rotate: needle.interpolate({ inputRange: [0, 100], outputRange: [`${START}deg`, `${START + SWEEP}deg`] }) }],
          }}>
          <Svg width={dialW} height={dialW} viewBox="0 0 340 340">
            <Path d="M170 164 L284 168.5 L284 171.5 L170 176 Z" fill="rgba(110, 142, 245, 0.45)" />
            <Path d="M170 166 L284 169 L284 171 L170 174 Z" fill="#F9FAFB" />
            <Path d="M170 167 L146 169 L146 171 L170 173 Z" fill="#4A5470" />
          </Svg>
        </Animated.View>
        <Svg pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }} width={dialW} height={dialH} viewBox="0 0 340 320">
          <Circle cx={CX} cy={CY} r={16} fill="#1E2433" stroke="#4A5470" strokeWidth={2} />
          <Circle cx={CX} cy={CY} r={8} fill="rgba(110, 142, 245, 0.35)" />
          <Circle cx={CX} cy={CY} r={5} fill="#6E8EF5" />
        </Svg>
        <View pointerEvents="none" style={[styles.readout, { top: d(216) }]}>
          <Text style={[styles.pct, { fontSize: d(46), lineHeight: d(50), letterSpacing: -d(46) * 0.02 }]}>{v}</Text>
          <Text style={[styles.unit, { fontSize: d(12), letterSpacing: d(12) * 0.2 }]}>KM/H</Text>
        </View>
      </View>

      <View style={[styles.stages, { marginTop: d(18), width: d(358), paddingVertical: d(4), paddingHorizontal: d(16), borderRadius: d(14) }]}>
        {stages.map((st, i) => (
          <View key={st.label} style={[styles.stageRow, { height: d(46), gap: d(12) }, i < stages.length - 1 && styles.divider]}>
            <View style={[styles.dot, { width: d(22), height: d(22), borderRadius: d(11) }, dot(st.state)]}>
              {st.state === 'done' && (
                <Svg width={d(12)} height={d(12)} viewBox="0 0 24 24">
                  <Path d="m5 12 5 5 9-10" stroke="#FFFFFF" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </Svg>
              )}
            </View>
            <Text style={[styles.stageLabel, { fontSize: d(14), color: st.state === 'todo' ? '#A3ADC6' : '#F9FAFB' }]}>{st.label}</Text>
            <Text style={[styles.detail, { fontSize: d(12) }]}>{st.detail}</Text>
          </View>
        ))}
      </View>
      {!!error && (
        <Text style={[styles.error, { fontSize: d(13), marginTop: d(10), marginHorizontal: d(20) }]} numberOfLines={3}>
          {error}
        </Text>
      )}

      <View style={[styles.buttons, { left: d(16), right: d(16), bottom: d(24) }]}>
        {done ? (
          <TouchableOpacity accessibilityRole="button" activeOpacity={0.85} onPress={props.onContinue} style={[styles.primary, { height: d(58), borderRadius: d(14), gap: d(10) }]}>
            <Text style={[styles.primaryText, { fontSize: d(16), letterSpacing: d(16) * 0.02 }]}>Ready to drive — choose a voice</Text>
            <Svg width={d(20)} height={d(20)} viewBox="0 0 24 24">
              <Path d="M5 12h14M13 6l6 6-6 6" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </TouchableOpacity>
        ) : error ? (
          <View style={{ flexDirection: 'row', gap: d(12) }}>
            <TouchableOpacity accessibilityRole="button" activeOpacity={0.8} onPress={props.onCancel} style={[styles.secondary, { flex: 1, height: d(58), borderRadius: d(14) }]}>
              <Text style={[styles.secondaryText, { fontSize: d(16) }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" activeOpacity={0.85} onPress={props.onRetry} style={[styles.primary, { flex: 1, height: d(58), borderRadius: d(14) }]}>
              <Text style={[styles.primaryText, { fontSize: d(16) }]}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity accessibilityRole="button" activeOpacity={0.8} onPress={props.onCancel} style={[styles.secondary, { height: d(58), borderRadius: d(14) }]}>
            <Text style={[styles.secondaryText, { fontSize: d(16) }]}>Cancel installation</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function dot(state: StageState) {
  switch (state) {
    case 'done':
      return { borderColor: '#6E8EF5', backgroundColor: '#6E8EF5' };
    case 'active':
      return { borderColor: '#6E8EF5', boxShadow: '0 0 8px rgba(110, 142, 245, 0.8)' };
    case 'failed':
      return { borderColor: '#F59E0B', boxShadow: '0 0 8px rgba(245, 158, 11, 0.7)' };
    default:
      return { borderColor: '#3A4460' };
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: '#0C0F14',
    experimental_backgroundImage: 'radial-gradient(ellipse 130% 55% at 50% 0%, #1D2550 0%, #0C0F14 70%)',
  },
  header: { alignItems: 'center' },
  eyebrow: { fontFamily: F.bold, color: '#A1B9E9', textAlign: 'center' },
  title: { fontFamily: F.extrabold, color: '#F9FAFB', textAlign: 'center' },
  sub: { fontFamily: F.regular, color: '#A3ADC6', textAlign: 'center' },
  readout: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pct: {
    fontFamily: F.extrabold,
    color: '#F9FAFB',
    fontVariant: ['tabular-nums'],
    textShadowColor: 'rgba(110, 142, 245, 0.7)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 16,
  },
  unit: { fontFamily: F.bold, color: '#A1B9E9' },
  stages: { borderWidth: 1, borderColor: 'rgba(76, 111, 224, 0.35)', backgroundColor: 'rgba(10, 13, 22, 0.9)' },
  stageRow: { flexDirection: 'row', alignItems: 'center' },
  divider: { borderBottomWidth: 1, borderBottomColor: '#1E2433' },
  dot: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  stageLabel: { flex: 1, fontFamily: F.medium },
  detail: { fontFamily: F.regular, color: '#A3ADC6', fontVariant: ['tabular-nums'] },
  error: { fontFamily: F.medium, color: '#FBBF24', textAlign: 'center' },
  buttons: { position: 'absolute' },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    experimental_backgroundImage: 'linear-gradient(180deg, #3E5BC2 0%, #344FAA 100%)',
    boxShadow: '0 0 22px rgba(76, 111, 224, 0.6)',
  },
  primaryText: { fontFamily: F.extrabold, color: '#FFFFFF' },
  secondary: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#3A4460', backgroundColor: 'rgba(20, 26, 24, 0.92)' },
  secondaryText: { fontFamily: F.semibold, color: '#F9FAFB' },
});
