import React from 'react';
import { StatusBar, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { F } from './theme';
import type { AgentLoadingProps } from './AgentLoadingScreen';

// The Purple Blue loading screen, built from the designer's file (Skin Puple Blue/source/Loading.dc.html, screens/07_Loading.png).
// Same props and actions as the green one: the stages, progress and times are the app's; Retry shows after an error.
const W = 390;

export default function AgentLoadingPurpleBlue({ modelName, stages, activeIndex, seconds, error, onBack, onRetry }: AgentLoadingProps) {
  const { width } = useWindowDimensions();
  const d = (v: number) => (v * width) / W;
  const sb = StatusBar.currentHeight ?? 0;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <View style={{ height: Math.max(d(54), sb + d(8)) }} />
      <View style={{ flex: 1, marginHorizontal: d(12) }}>
        <View style={{ paddingTop: d(28), paddingHorizontal: d(24), paddingBottom: d(22), alignItems: 'center', gap: d(8) }}>
          <Text style={[styles.eyebrow, { fontSize: d(11), letterSpacing: d(11) * 0.18 }]}>STEP 5 OF 5 · FIRST START ONLY</Text>
          <Text style={[styles.title, { fontSize: d(24), letterSpacing: d(24) * 0.04, lineHeight: d(24) * 1.2 }]}>STARTING THE CAR AGENT</Text>
          {!!modelName && <Text style={[styles.body, { fontSize: d(14), lineHeight: d(14) * 1.35 }]}>{`${modelName} · on-device`}</Text>}
        </View>

        <View style={[styles.card, { marginHorizontal: d(16), paddingVertical: d(6), paddingHorizontal: d(16), borderRadius: d(14) }]}>
          {stages.map((st, i) => {
            const done = activeIndex > i;
            const active = activeIndex === i;
            const detail = done ? `${st.detail ? `${st.detail} · ` : ''}done` : active ? [st.detail, `${seconds} s`].filter(Boolean).join(' · ') : st.detail;
            return (
              <View key={st.key} style={[styles.row, { gap: d(14), paddingVertical: d(12) }, i < stages.length - 1 && styles.divider]}>
                <View style={[styles.dot, { width: d(28), height: d(28), borderRadius: d(14) }, done ? styles.dotDone : active ? styles.dotActive : styles.dotTodo]}>
                  {done ? (
                    <Svg width={d(16)} height={d(16)} viewBox="0 0 24 24">
                      <Path d="m5 12 5 5 9-10" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    </Svg>
                  ) : (
                    <Text style={[styles.dotText, { fontSize: d(13), color: active ? '#6E8EF5' : '#A3ADC6' }]}>{i + 1}</Text>
                  )}
                </View>
                <View style={{ flex: 1, gap: active ? d(6) : d(2), paddingTop: done || active ? 0 : d(4) }}>
                  <Text style={[styles.label, { fontSize: d(15) }, !done && !active && styles.labelMuted]}>{st.label}</Text>
                  {!!detail && <Text style={[styles.detail, { fontSize: d(13) }, active && { color: '#D1D5DB' }]}>{detail}</Text>}
                  {active && st.progress !== undefined && (
                    <View style={[styles.track, { height: d(6), borderRadius: d(3) }]}>
                      <View style={[styles.fill, { borderRadius: d(3), width: `${Math.max(0, Math.min(100, st.progress))}%` }]} />
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </View>
        {!!error && (
          <Text style={[styles.error, { fontSize: d(13), lineHeight: d(18), marginTop: d(14), marginHorizontal: d(20) }]} numberOfLines={4}>
            {error}
          </Text>
        )}

        <View style={{ marginTop: 'auto', paddingTop: d(16), paddingHorizontal: d(16), paddingBottom: d(24), flexDirection: 'row', gap: d(10) }}>
          <TouchableOpacity accessibilityRole="button" activeOpacity={0.8} onPress={onBack} style={[styles.back, { flex: 1, height: d(58), borderRadius: d(14) }]}>
            <Text style={[styles.backText, { fontSize: d(16) }]}>Back</Text>
          </TouchableOpacity>
          {error ? (
            <TouchableOpacity accessibilityRole="button" activeOpacity={0.85} onPress={onRetry} style={[styles.retry, { flex: 2, height: d(58), borderRadius: d(14) }]}>
              <Text style={[styles.retryText, { fontSize: d(16) }]}>Retry</Text>
            </TouchableOpacity>
          ) : (
            <View accessibilityState={{ disabled: true }} style={[styles.waiting, { flex: 2, height: d(58), borderRadius: d(14) }]}>
              <Text style={[styles.waitingText, { fontSize: d(15) }]}>Opens when ready</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0C0F14',
    experimental_backgroundImage: 'radial-gradient(ellipse 130% 55% at 50% 0%, #1D2550 0%, #0C0F14 70%)',
  },
  eyebrow: { fontFamily: F.bold, color: '#6E8EF5', textAlign: 'center' },
  title: { fontFamily: F.bold, color: '#F9FAFB', textAlign: 'center' },
  body: { fontFamily: F.regular, color: '#A3ADC6', textAlign: 'center' },
  card: { borderWidth: 1, borderColor: '#272E40', backgroundColor: '#141824' },
  row: { flexDirection: 'row' },
  divider: { borderBottomWidth: 1, borderBottomColor: '#1E2433' },
  dot: { alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: '#344FAA' },
  dotActive: { borderWidth: 2, borderColor: '#6E8EF5', boxShadow: '0 0 10px rgba(110, 142, 245, 0.6)' },
  dotTodo: { borderWidth: 2, borderColor: '#3A4460' },
  dotText: { fontFamily: F.bold },
  label: { fontFamily: F.semibold, color: '#F9FAFB' },
  labelMuted: { fontFamily: F.regular, color: '#A3ADC6' },
  detail: { fontFamily: F.regular, color: '#A3ADC6', fontVariant: ['tabular-nums'] },
  track: { backgroundColor: '#1E2433', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#6E8EF5', boxShadow: '0 0 8px #6E8EF5' },
  error: { fontFamily: F.medium, color: '#FBBF24', textAlign: 'center' },
  back: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#3A4460', backgroundColor: '#1A1F2B' },
  backText: { fontFamily: F.semibold, color: '#F9FAFB' },
  retry: {
    alignItems: 'center',
    justifyContent: 'center',
    experimental_backgroundImage: 'linear-gradient(180deg, #3E5BC2 0%, #344FAA 100%)',
    boxShadow: '0 0 18px rgba(76, 111, 224, 0.45)',
  },
  retryText: { fontFamily: F.bold, color: '#FFFFFF' },
  waiting: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#1E2433' },
  waitingText: { fontFamily: F.semibold, color: '#A3ADC6' },
});
