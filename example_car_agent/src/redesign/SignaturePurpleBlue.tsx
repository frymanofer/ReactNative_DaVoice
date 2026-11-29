import React from 'react';
import { StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { F } from './theme';
import type { SignatureScreenProps } from './SignatureScreen';

// The Purple Blue voice signature screen, built from the designer's file (Skin Puple Blue/source/Enroll.dc.html,
// screens/05_Signature.png). Same props as the green one: the sentence and the count are the app's. The design's Cancel button has
// no action in this step (the green screen has none either), so it is left out.
const W = 390;
const RING = 2 * Math.PI * 92; // 578

export default function SignaturePurpleBlue({ collected, target, sentences }: SignatureScreenProps) {
  const { width } = useWindowDimensions();
  const d = (v: number) => (v * width) / W;
  const sb = StatusBar.currentHeight ?? 0;
  const total = Math.max(1, target);
  const count = Math.max(0, Math.min(total, collected));
  const next = Math.min(total, count + 1);
  const sentence = sentences[Math.min(count, sentences.length - 1)] ?? '';

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <View style={{ height: Math.max(d(54), sb + d(8)) }} />
      <View style={{ flex: 1, marginHorizontal: d(12) }}>
        <View style={{ paddingTop: d(22), paddingHorizontal: d(24), paddingBottom: d(8), alignItems: 'center', gap: d(6) }}>
          <Text style={[styles.eyebrow, { fontSize: d(11), letterSpacing: d(11) * 0.18 }]}>STEP 3 OF 5 · VOICE SIGNATURE</Text>
          <Text style={[styles.title, { fontSize: d(24), letterSpacing: d(24) * 0.04, lineHeight: d(24) * 1.2 }]}>CAPTURE YOUR VOICE</Text>
          <Text style={[styles.body, { fontSize: d(14), lineHeight: d(14) * 1.35 }]}>Speak naturally for a couple of seconds each time.</Text>
        </View>

        <View style={{ alignItems: 'center', paddingTop: d(18), paddingBottom: d(10) }}>
          <View style={{ width: d(210), height: d(210), alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={`${count} of ${total} samples captured`}>
            <Svg width={d(210)} height={d(210)} viewBox="0 0 210 210" style={StyleSheet.absoluteFill}>
              <G rotation={-90} originX={105} originY={105}>
                <Circle cx={105} cy={105} r={92} fill="none" stroke="#1E2433" strokeWidth={10} />
                <Circle cx={105} cy={105} r={92} fill="none" stroke="rgba(110, 142, 245, 0.3)" strokeWidth={16} strokeLinecap="round" strokeDasharray={`${RING}`} strokeDashoffset={RING * (1 - count / total)} />
                <Circle cx={105} cy={105} r={92} fill="none" stroke="#6E8EF5" strokeWidth={10} strokeLinecap="round" strokeDasharray={`${RING}`} strokeDashoffset={RING * (1 - count / total)} />
              </G>
            </Svg>
            <View style={[styles.inner, { width: d(150), height: d(150), borderRadius: d(75), gap: d(8) }]}>
              <Svg width={d(96)} height={d(40)} viewBox="0 0 96 40">
                <G stroke="#6E8EF5" strokeWidth={4} strokeLinecap="round">
                  <Path d="M6 17v6M16 12v16M26 6v28M36 14v12M46 3v34M56 10v20M66 5v30M76 13v14M86 17v6" />
                </G>
              </Svg>
              <Text style={[styles.listening, { fontSize: d(13) }]}>Listening</Text>
            </View>
          </View>
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: d(10), paddingBottom: d(18) }}>
          {Array.from({ length: total }, (_, i) => (
            <View key={i} style={[{ width: d(34), height: d(6), borderRadius: d(3) }, i < count ? styles.dotOn : styles.dotOff]} />
          ))}
        </View>

        <View style={[styles.card, { marginHorizontal: d(16), paddingVertical: d(14), paddingHorizontal: d(16), borderRadius: d(14), gap: d(6) }]}>
          <Text style={[styles.cardLabel, { fontSize: d(12), letterSpacing: d(12) * 0.08 }]}>{`SAMPLE ${next} OF ${total} · SAY ANYTHING, FOR EXAMPLE`}</Text>
          <Text style={[styles.sentence, { fontSize: d(17), lineHeight: d(17) * 1.35 }]}>{`“${sentence}”`}</Text>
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
  inner: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#3A4460',
    experimental_backgroundImage: 'radial-gradient(circle, rgba(76, 111, 224, 0.16) 0%, rgba(13, 18, 16, 0) 70%)',
  },
  listening: { fontFamily: F.semibold, color: '#6E8EF5' },
  dotOn: { backgroundColor: '#6E8EF5', boxShadow: '0 0 6px rgba(110, 142, 245, 0.7)' },
  dotOff: { backgroundColor: '#262D40' },
  card: { borderWidth: 1, borderColor: 'rgba(76, 111, 224, 0.45)', backgroundColor: 'rgba(30, 35, 50, 0.85)' },
  cardLabel: { fontFamily: F.semibold, color: '#A3ADC6' },
  sentence: { fontFamily: F.semibold, color: '#F9FAFB' },
});
