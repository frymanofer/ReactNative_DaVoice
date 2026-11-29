import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';
import { EMBLEM_BLUE } from './chrome';
import { F } from './theme';

// The Purple Blue startup screen (Skin Puple Blue/screens/00_Startup.png, source/Splash.dc.html): 45° carbon lines, the emblem
// with a pulsing glow, "CAR AGENT" and a sliding loading bar. Display only: the app starts underneath while it shows.
const DESIGN_W = 390;

/** onReady: the emblem is drawn (the app keeps this screen up until then). */
export default function StartupScreen({ onReady }: { onReady?: () => void }) {
  const { width } = useWindowDimensions();
  const d = (v: number) => (v * width) / DESIGN_W;
  const pulse = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const glow = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const slide = Animated.loop(Animated.timing(bar, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }));
    glow.start();
    slide.start();
    return () => {
      glow.stop();
      slide.stop();
    };
  }, [pulse, bar]);

  const logo = d(270);
  const barW = width - 2 * d(95);

  return (
    <View style={styles.root} accessibilityLabel="Car Agent is starting">
      {/* carbon: 45° stripes #181C26 / #0B0D12 (3 px / 4 px) */}
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <Pattern id="startupCarbon" patternUnits="userSpaceOnUse" width={7} height={7} patternTransform="rotate(45)">
            <Rect x={0} y={0} width={3} height={7} fill="#181C26" />
            <Rect x={3} y={0} width={4} height={7} fill="#0B0D12" />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill="url(#startupCarbon)" />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.light]} pointerEvents="none" />

      {/* the line that sweeps across behind the emblem */}
      <Animated.View
        pointerEvents="none"
        style={[styles.sweep, { top: d(318), opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.05, 0.55] }) }]}
      />

      <View style={{ marginTop: d(168), width: logo, height: logo, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.glow,
            { width: logo * 0.92, height: logo * 0.92, borderRadius: logo, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) },
          ]}
        />
        <Image source={EMBLEM_BLUE} style={{ width: logo, height: logo }} onLoadEnd={onReady} accessibilityIgnoresInvertColors />
      </View>

      <Text style={[styles.title, { marginTop: d(44) }]}>CAR AGENT</Text>
      <Text style={styles.sub}>On-device voice AI · Powered by DaVoice</Text>

      <View style={[styles.loader, { left: d(95), right: d(95), bottom: d(96) }]}>
        <View style={styles.track} accessibilityRole="progressbar" accessibilityLabel="Starting">
          <Animated.View
            style={[
              styles.runner,
              { width: barW * 0.4, transform: [{ translateX: bar.interpolate({ inputRange: [0, 1], outputRange: [-barW * 0.4, barW] }) }] },
            ]}
          />
        </View>
        <Text style={styles.status}>STARTING THE ENGINE</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, alignItems: 'center', backgroundColor: '#0A0C11', zIndex: 100, elevation: 100 },
  light: {
    experimental_backgroundImage:
      'radial-gradient(ellipse 80% 45% at 50% 42%, rgba(76, 111, 224, 0.28) 0%, rgba(10, 12, 17, 0) 70%), radial-gradient(ellipse 120% 80% at 50% 50%, rgba(0, 0, 0, 0) 40%, rgba(0, 0, 0, 0.75) 100%)',
  },
  sweep: {
    position: 'absolute',
    left: -40,
    right: -40,
    height: 2,
    experimental_backgroundImage: 'linear-gradient(90deg, rgba(110, 142, 245, 0) 0%, rgba(110, 142, 245, 0.9) 50%, rgba(110, 142, 245, 0) 100%)',
  },
  glow: { position: 'absolute', backgroundColor: 'rgba(76, 111, 224, 0.08)', boxShadow: '0 0 40px 6px rgba(110, 142, 245, 0.8)' },
  title: {
    fontFamily: F.extrabold,
    fontSize: 34,
    letterSpacing: 7.5,
    color: '#F9FAFB',
    textShadowColor: 'rgba(110, 142, 245, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  sub: { marginTop: 10, fontFamily: F.regular, fontSize: 13, letterSpacing: 1, color: '#A3ADC6' },
  loader: { position: 'absolute', alignItems: 'center', gap: 12 },
  track: { alignSelf: 'stretch', height: 3, borderRadius: 2, backgroundColor: '#1E2433', overflow: 'hidden' },
  runner: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: 3,
    borderRadius: 2,
    experimental_backgroundImage: 'linear-gradient(90deg, rgba(110, 142, 245, 0), #6E8EF5, rgba(110, 142, 245, 0))',
  },
  status: { fontFamily: F.medium, fontSize: 12, letterSpacing: 2, color: '#7D879F' },
});
