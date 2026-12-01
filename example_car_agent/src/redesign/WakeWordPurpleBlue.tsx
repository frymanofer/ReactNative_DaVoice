import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StatusBar, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { EMBLEM_BLUE } from './chrome';
import { F } from './theme';
import type { WakeWordScreenProps } from './WakeWordScreen';

// The Purple Blue wake word screen, built from the designer's file (Skin Puple Blue/source/WakeWord.dc.html,
// screens/06_WakeWord.png): the emblem with pulsing rings. Same props and actions as the green one: the status line, the session
// card (while the intro speaks), Skip narration and the menu (share recordings, test wake word) are the app's. "Simulate wake
// word" is the design's button; it shows where the app offers it (development builds). The design's Back has no action here.
const W = 390;
const BARS = [4, 12, 6, 20, 8, 28, 14, 34, 20, 38, 26, 38, 20, 34, 14, 28, 8, 20, 6, 12, 4];

function Ring({ delay, on, size }: { delay: number; on: boolean; size: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) {
      v.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: 2400, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(Math.max(0, 1600 - delay)),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay, on]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.ring,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [on ? 0.9 : 0, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1.45] }) }],
        },
      ]}
    />
  );
}

export default function WakeWordPurpleBlue(p: WakeWordScreenProps) {
  const { width } = useWindowDimensions();
  const d = (v: number) => (v * width) / W;
  const sb = StatusBar.currentHeight ?? 0;
  const [menuOpen, setMenuOpen] = useState(false);
  const bars = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bars, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(bars, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    if (p.listening) loop.start();
    return () => loop.stop();
  }, [bars, p.listening]);

  const box = d(340);
  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      {/* faint 45° lines */}
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <Pattern id="wakeLines" patternUnits="userSpaceOnUse" width={7} height={7} patternTransform="rotate(45)">
            <Rect x={0} y={0} width={3} height={7} fill="rgba(255, 255, 255, 0.018)" />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill="url(#wakeLines)" />
      </Svg>

      <View style={[styles.topRow, { marginTop: sb + d(16), paddingHorizontal: d(16) }]}>
        <View style={{ width: 44 }} />
        <Text style={[styles.eyebrow, { fontSize: d(11), letterSpacing: d(11) * 0.18 }]}>STEP 4 OF 5</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Menu" onPress={() => setMenuOpen((o) => !o)} style={styles.menuButton}>
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Path d="M5 12h.01M12 12h.01M19 12h.01" stroke="#A3ADC6" strokeWidth={3} strokeLinecap="round" />
          </Svg>
        </TouchableOpacity>
      </View>
      {menuOpen && (
        <View style={[styles.menu, { top: sb + d(64) }]}>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => {
              setMenuOpen(false);
              p.onShareRecordings();
            }}
            style={styles.menuItem}>
            <Text style={styles.menuText}>Share recordings</Text>
          </TouchableOpacity>
        </View>
      )}

      {p.session ? (
        <View style={[styles.sessionCard, { marginTop: d(40), marginHorizontal: d(16), padding: d(18), gap: d(14), borderRadius: d(16) }]}>
          <Text style={[styles.sessionTitle, { fontSize: d(22) }]}>{p.session.title}</Text>
          {p.session.rows.map((r) => (
            <View key={r.label} style={{ gap: 4 }}>
              <Text style={[styles.sessionLabel, { fontSize: d(11) }]}>{r.label.toUpperCase()}</Text>
              <Text style={[styles.sessionValue, { fontSize: d(15), lineHeight: d(21) }]}>{r.value}</Text>
            </View>
          ))}
        </View>
      ) : (
        <>
          <View style={{ marginTop: d(24), width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
            <Ring delay={0} on={p.listening} size={box - d(80)} />
            <Ring delay={800} on={p.listening} size={box - d(80)} />
            <Ring delay={1600} on={p.listening} size={box - d(80)} />
            <View style={[styles.staticRing, { width: box - d(40), height: box - d(40), borderRadius: (box - d(40)) / 2 }]} />
            <View style={[{ width: d(250), height: d(250), borderRadius: d(125) }, p.heard ? styles.glowHeard : styles.glow]}>
              <Image source={EMBLEM_BLUE} style={{ width: d(250), height: d(250) }} />
            </View>
          </View>

          <Animated.View style={{ marginTop: d(6), opacity: p.listening ? bars.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) : 0.25 }}>
            <Svg width={d(260)} height={d(44)} viewBox="0 0 260 44">
              <G stroke="#6E8EF5" strokeWidth={3} strokeLinecap="round" opacity={0.9}>
                <Path d={BARS.map((h, i) => `M${10 + i * 12} ${22 - h / 2}v${h}`).join('')} />
              </G>
            </Svg>
          </Animated.View>

          <View style={{ marginTop: d(22), paddingHorizontal: d(28), alignItems: 'center', gap: d(8) }} accessibilityLiveRegion="polite">
            {p.listening ? (
              <>
                <Text style={[styles.lead, { fontSize: d(15) }]}>Listening for the wake word</Text>
                <Text style={[styles.phrase, { fontSize: d(34), lineHeight: d(38) }]} numberOfLines={1} adjustsFontSizeToFit>{`“${p.wakePhrase}”`}</Text>
                <Text style={[styles.lead, { fontSize: d(14) }]}>then say what you want the car to do</Text>
              </>
            ) : (
              <Text style={[styles.status, { fontSize: d(22), lineHeight: d(28) }]}>{p.message}</Text>
            )}
          </View>

          <View style={{ marginTop: d(24), flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: d(8), paddingHorizontal: d(12) }}>
            {!!p.voice && <Text style={[styles.chip, { height: d(32), lineHeight: d(30), fontSize: d(12), borderRadius: d(16), paddingHorizontal: d(12) }]}>{`Voice · ${p.voice}`}</Text>}
            {!!p.language && <Text style={[styles.chip, { height: d(32), lineHeight: d(30), fontSize: d(12), borderRadius: d(16), paddingHorizontal: d(12) }]}>{p.language}</Text>}
            <Text style={[styles.chip, p.driverOnly && styles.chipOn, { height: d(32), lineHeight: d(30), fontSize: d(12), borderRadius: d(16), paddingHorizontal: d(12) }]}>
              {p.driverOnly ? 'Driver only' : 'Anyone'}
            </Text>
          </View>
        </>
      )}

      <View style={[styles.footer, { left: d(16), right: d(16), bottom: d(24), gap: d(10) }]}>
        {p.session?.onBack && <Button label="Back" flex={1} onPress={p.session.onBack} d={d} />}
        {p.session?.onContinue && <Button label="Continue" flex={2} onPress={p.session.onContinue} d={d} />}
        {!p.session && p.onSkipNarration && <Button label="Skip narration" flex={1} onPress={p.onSkipNarration} d={d} />}
        {!p.session && !p.onSkipNarration && p.listening && p.onSimulateWakeWord && (
          <Button label="Start without the wake word" flex={1} onPress={p.onSimulateWakeWord} d={d} />
        )}
      </View>
    </View>
  );
}

function Button({ label, flex, onPress, d }: { label: string; flex: number; onPress: () => void; d: (v: number) => number }) {
  return (
    <TouchableOpacity accessibilityRole="button" activeOpacity={0.8} onPress={onPress} style={[styles.button, { flex, height: d(58), borderRadius: d(14) }]}>
      <Text style={[styles.buttonText, { fontSize: d(15) }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: '#0C0F14',
    experimental_backgroundImage: 'radial-gradient(circle at 50% 40%, #161D33 0%, #0C0F14 60%)',
  },
  topRow: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontFamily: F.bold, color: '#6E8EF5' },
  menuButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  menu: {
    position: 'absolute',
    right: 16,
    zIndex: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#3A4460',
    backgroundColor: '#121622',
    paddingVertical: 4,
  },
  menuItem: { height: 44, paddingHorizontal: 16, justifyContent: 'center' },
  menuText: { fontFamily: F.medium, fontSize: 14, color: '#F9FAFB' },
  ring: { position: 'absolute', borderWidth: 2, borderColor: 'rgba(110, 142, 245, 0.7)' },
  staticRing: { position: 'absolute', borderWidth: 1, borderColor: '#3A4460' },
  glow: { boxShadow: '0 0 30px rgba(110, 142, 245, 0.55)' },
  glowHeard: { boxShadow: '0 0 60px rgba(110, 142, 245, 1)' },
  lead: { fontFamily: F.regular, color: '#A3ADC6', textAlign: 'center' },
  phrase: {
    fontFamily: F.extrabold,
    letterSpacing: -0.5,
    color: '#F9FAFB',
    textAlign: 'center',
    textShadowColor: 'rgba(110, 142, 245, 0.45)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  status: { fontFamily: F.bold, color: '#FFFFFF', textAlign: 'center' },
  chip: { borderWidth: 1, borderColor: '#2E3548', backgroundColor: '#171C29', fontFamily: F.regular, color: '#D1D5DB', overflow: 'hidden' },
  chipOn: { borderColor: 'rgba(110, 142, 245, 0.5)', backgroundColor: 'rgba(76, 111, 224, 0.12)', color: '#6E8EF5' },
  sessionCard: { alignSelf: 'stretch', borderWidth: 1.5, borderColor: '#3A4460', backgroundColor: '#1C2130', boxShadow: '0 6px 16px rgba(0, 0, 0, 0.6)' },
  sessionTitle: { fontFamily: F.bold, color: '#F9FAFB', textAlign: 'center' },
  sessionLabel: { fontFamily: F.semibold, letterSpacing: 1, color: '#A3ADC6' },
  sessionValue: { fontFamily: F.medium, color: '#F9FAFB' },
  footer: { position: 'absolute', flexDirection: 'row' },
  button: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#3A4460', backgroundColor: '#1A1F2B' },
  buttonText: { fontFamily: F.semibold, color: '#D1D5DB' },
});
