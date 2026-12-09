import React from 'react';
import { StatusBar, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { F } from './theme';
import type { SpeakerScreenProps } from './SpeakerScreen';

// The Purple Blue speaker screen, built from the designer's file (Skin Puple Blue/source/Speaker.dc.html, screens/04_Speaker.png).
// Same props and actions as the green one.
const W = 390;

/** The arrow at the end of a call-to-action button. */
function Chevron({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="m9 6 6 6-6 6" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export default function SpeakerPurpleBlue({ hasSaved, onUseSaved, onCreate, onSkip, notice }: SpeakerScreenProps) {
  const { width } = useWindowDimensions();
  const d = (v: number) => (v * width) / W;
  const sb = StatusBar.currentHeight ?? 0;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <View style={{ height: Math.max(d(54), sb + d(8)) }} />
      <View style={{ flex: 1, marginHorizontal: d(12) }}>
        <Svg width={d(90)} height={d(70)} viewBox="0 0 90 70" style={{ position: 'absolute', right: d(8), top: d(10) }}>
          <G fill="none" stroke="#3A4460" strokeWidth={1.2}>
            <Path d="M2 6H58L72 20V66" />
            <Path d="M24 14H52L62 24V50" />
          </G>
          <G fill="#111520" stroke="#3A4460" strokeWidth={1.2}>
            <Circle cx={2} cy={6} r={2.5} />
            <Circle cx={24} cy={14} r={2.5} />
            <Circle cx={72} cy={66} r={2.5} />
            <Circle cx={62} cy={50} r={2.5} />
          </G>
        </Svg>
        <Svg width={d(70)} height={d(70)} viewBox="0 0 70 70" style={{ position: 'absolute', left: d(8), top: d(10) }}>
          <Path d="M68 6H22L8 20V60" fill="none" stroke="#3A4460" strokeWidth={1.2} />
          <G fill="#111520" stroke="#3A4460" strokeWidth={1.2}>
            <Circle cx={68} cy={6} r={2.5} />
            <Circle cx={8} cy={60} r={2.5} />
          </G>
        </Svg>

        <View style={{ paddingTop: d(28), paddingHorizontal: d(24), paddingBottom: d(24), alignItems: 'center', gap: d(8) }}>
          <Text style={[styles.eyebrow, { fontSize: d(11), letterSpacing: d(11) * 0.18 }]}>STEP 3 OF 5</Text>
          <Text style={[styles.title, { fontSize: d(24), letterSpacing: d(24) * 0.04, lineHeight: d(24) * 1.2 }]}>ISOLATE YOUR VOICE?</Text>
          <Text style={[styles.subtitle, { fontSize: d(13), lineHeight: d(13) * 1.35 }]}>(No interruption from other speakers)</Text>
          <Text style={[styles.body, { fontSize: d(14), lineHeight: d(14) * 1.35, marginTop: d(6) }]}>
            A voice signature lets the agent ignore passengers and the radio. It never leaves this phone.
          </Text>
          {!!notice && <Text style={[styles.notice, { fontSize: d(13), marginTop: d(4) }]}>{notice}</Text>}
        </View>

        {/* The choice is a call to action: a filled, glowing button with an arrow; "Record it again" is an outlined button. */}
        <View style={{ paddingHorizontal: d(16), gap: d(14) }}>
          {hasSaved ? (
            <>
              <TouchableOpacity accessibilityRole="button" activeOpacity={0.8} onPress={onUseSaved} style={[styles.cta, { minHeight: d(72), paddingVertical: d(12), paddingLeft: d(18), paddingRight: d(14), gap: d(14), borderRadius: d(16) }]}>
                <Svg width={d(26)} height={d(26)} viewBox="0 0 24 24">
                  <Path d="M12 3 5 6v5c0 4.5 3 8.2 7 10 4-1.8 7-5.5 7-10V6zM9 12l2 2 4-4" stroke="#FFFFFF" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </Svg>
                <View style={{ flex: 1, gap: d(3) }}>
                  <Text style={[styles.ctaText, { fontSize: d(17) }]}>Use my saved signature</Text>
                  <Text style={[styles.ctaSub, { fontSize: d(13) }]}>Recorded on this phone</Text>
                </View>
                <Chevron size={d(22)} />
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" activeOpacity={0.7} onPress={onCreate} style={[styles.outline, { minHeight: d(56), paddingHorizontal: d(16), gap: d(10), borderRadius: d(16) }]}>
                <Svg width={d(20)} height={d(20)} viewBox="0 0 24 24">
                  <Path d="M3 12a9 9 0 1 0 3-6.7M3 4v4h4" stroke="#AFC1FF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </Svg>
                <Text style={[styles.outlineText, { fontSize: d(16) }]}>Record it again</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity accessibilityRole="button" activeOpacity={0.8} onPress={onCreate} style={[styles.cta, { minHeight: d(76), paddingVertical: d(12), paddingLeft: d(18), paddingRight: d(14), gap: d(14), borderRadius: d(16) }]}>
              <Svg width={d(26)} height={d(26)} viewBox="0 0 24 24">
                <Path d="M12 3 5 6v5c0 4.5 3 8.2 7 10 4-1.8 7-5.5 7-10V6zM9 11v2M12 9v6M15 10.5v3" stroke="#FFFFFF" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </Svg>
              <View style={{ flex: 1, gap: d(4) }}>
                <Text style={[styles.ctaText, { fontSize: d(17) }]}>Create my voice signature</Text>
                <Text style={[styles.ctaSub, { fontSize: d(13) }]}>5 short samples · about 15 seconds</Text>
                <Text style={[styles.badge, { fontSize: d(11), paddingVertical: d(3), paddingHorizontal: d(8), borderRadius: d(8), marginTop: d(2) }]}>Recommended</Text>
              </View>
              <Chevron size={d(22)} />
            </TouchableOpacity>
          )}
        </View>

        {/* Skipping is the quiet choice: a text button, not a third box. */}
        <View style={{ marginTop: 'auto', paddingTop: d(16), paddingHorizontal: d(16), paddingBottom: d(20) }}>
          <TouchableOpacity accessibilityRole="button" activeOpacity={0.6} onPress={onSkip} style={[styles.skip, { minHeight: d(52), borderRadius: d(14) }]}>
            <Text style={[styles.skipText, { fontSize: d(15) }]}>Skip — answer anyone</Text>
          </TouchableOpacity>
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
  subtitle: { fontFamily: F.medium, color: '#C7D0E6', textAlign: 'center' },
  notice: { fontFamily: F.medium, color: '#FBBF24', textAlign: 'center' },
  // the call to action: the same filled blue as the Continue buttons of the other screens
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(175, 193, 255, 0.55)',
    experimental_backgroundImage: 'linear-gradient(180deg, #4B6AD6 0%, #344FAA 100%)',
    boxShadow: '0 8px 24px rgba(52, 79, 170, 0.55), 0 0 18px rgba(110, 142, 245, 0.35)',
  },
  ctaText: { fontFamily: F.bold, color: '#FFFFFF' },
  ctaSub: { fontFamily: F.regular, color: 'rgba(255, 255, 255, 0.82)' },
  badge: {
    alignSelf: 'flex-start',
    fontFamily: F.bold,
    color: '#FFFFFF',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    overflow: 'hidden',
  },
  outline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#6E8EF5',
    backgroundColor: 'rgba(110, 142, 245, 0.08)',
  },
  outlineText: { fontFamily: F.semibold, color: '#AFC1FF' },
  skip: { alignItems: 'center', justifyContent: 'center' },
  skipText: { fontFamily: F.semibold, color: '#A3ADC6', textDecorationLine: 'underline' },
});
