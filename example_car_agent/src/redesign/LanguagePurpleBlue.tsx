import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { F } from './theme';
import type { LanguageScreenProps } from './LanguageHoodScreen';
import { MailIcon, OTHER_LANGUAGES_SUBTITLE, OTHER_LANGUAGES_TITLE, OtherLanguagesSheet } from './OtherLanguages';

const CONTACT_PALETTE = { accent: '#3E5BC2', accentText: '#A1B9E9', surface: '#161B2A', border: '#3A4460', text: '#F9FAFB', muted: '#A3ADC6' };

// The Purple Blue language screen, from the designer's files (Skin Puple Blue/source/Main.dc.html, screens/01_Language.png).
// The picture (assets/lang_bg2.jpg -> lang_bg_blue.jpg) fills the width, top-aligned; its title and grille logo are part of it (its
// painted "11 languages" caption was removed on 2026-12-01; the caption is live text). Its drawn status bar (top 26 pt) and drawn button (faded out from 560 pt) are hidden. On top, live: the
// selected circle, the scrolling list and the "Initialize Voice Engine" button. Values in pt on the 390 x 844 design.
const BG = require('../../assets/images/redesign/lang_bg_blue.jpg');
const BG_W = 768, BG_H = 1376;
const W = 390, H = 844;

export default function LanguagePurpleBlue({ languages, defaultId, onInstall }: LanguageScreenProps) {
  const { width, height } = useWindowDimensions();
  const s = width / W;
  const d = (v: number) => v * s;
  const [picked, setPicked] = useState(languages.some((l) => l.id === defaultId) ? defaultId : languages[0]?.id);
  const current = languages.find((l) => l.id === picked) ?? languages[0];
  const [contactOpen, setContactOpen] = useState(false);

  // the selected ring breathes (dvRing, 2.8 s)
  const ring = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(ring, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(ring, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [ring]);

  const [scroll, setScroll] = useState({ y: 0, content: 1, visible: 1 });
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    setScroll({ y: contentOffset.y, content: contentSize.height, visible: layoutMeasurement.height });
  };
  const thumb = Math.min(1, scroll.visible / Math.max(scroll.content, 1));
  const thumbPos = scroll.content > scroll.visible ? scroll.y / (scroll.content - scroll.visible) : 0;

  if (!current) return <View style={styles.root} />;
  const size = (l: typeof current) => (l.installed ? 'Installed' : `${l.sizeMB} MB`);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <Image source={BG} style={{ position: 'absolute', left: 0, top: 0, width, height: (width * BG_H) / BG_W }} />
      {/* hide the drawn status bar: solid to 26 pt, fading out by 42 pt */}
      <View pointerEvents="none" style={[styles.topFade, { height: d(42) }]} />
      {/* fade the picture out from 560 pt (its drawn button below), then the background */}
      <View pointerEvents="none" style={[styles.lowFade, { top: d(560), height: d(80) }]} />
      <View pointerEvents="none" style={[styles.fill, { top: d(640) - 1 }]} />

      {/* the caption (2026-12-01: English and Brazilian Portuguese only; the picture's painted "11 LANGUAGES" text was removed from it) */}
      <View pointerEvents="none" style={{ position: 'absolute', left: d(20), top: d(364), width: d(146) }}>
        <Text style={[styles.captionEyebrow, { fontSize: d(10), letterSpacing: d(10) * 0.18 }]}>{`${languages.length} LANGUAGES`}</Text>
        <Text style={[styles.caption, { fontSize: d(12), lineHeight: d(12) * 1.35, marginTop: d(4) }]}>
          Tuned for the car agent. Other languages: contact DaVoice.
        </Text>
      </View>

      {/* the selected language, over the drawn circle */}
      <View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: d(133), top: d(214), width: d(128), height: d(128) }}>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: d(64),
              boxShadow: '0 0 28px rgba(110, 142, 245, 0.85), 0 0 60px rgba(76, 111, 224, 0.5)',
              opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }),
            },
          ]}
        />
        <View style={[StyleSheet.absoluteFill, styles.circle, { borderRadius: d(64), gap: d(2) }]}>
          <Text style={[styles.selected, { fontSize: d(10), letterSpacing: d(10) * 0.18 }]}>SELECTED</Text>
          <Text style={[styles.code, { fontSize: d(24), letterSpacing: d(24) * 0.02 }]}>{current.code}</Text>
          <Text style={[styles.native, { fontSize: d(13) }]}>{current.shortName}</Text>
          <Text style={[styles.size, { fontSize: d(12) }]}>{size(current)}</Text>
        </View>
      </View>

      {/* the language list: the only part that scrolls */}
      <View style={[styles.rack, { left: d(180), right: d(14), top: d(346), bottom: d(90), borderRadius: d(16) }]}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: d(10), paddingRight: d(6), paddingBottom: d(14), paddingLeft: d(10), gap: d(9) }}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          onLayout={(e) => {
            const visible = e.nativeEvent.layout.height;
            setScroll((v) => ({ ...v, visible }));
          }}
          onContentSizeChange={(_w, h) => setScroll((v) => ({ ...v, content: h }))}
          scrollEventThrottle={16}
          accessibilityRole="radiogroup"
          accessibilityLabel="Language">
          {languages.map((l) => {
            const on = l.id === picked;
            return (
              <TouchableOpacity
                key={l.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                activeOpacity={0.85}
                onPress={() => setPicked(l.id)}
                style={[styles.tile, { height: d(56), paddingLeft: d(12), paddingRight: d(32), borderRadius: d(12), gap: d(2) }, on ? styles.tileOn : styles.tileOff]}>
                <Text style={[styles.tileName, { fontSize: d(14) }]} numberOfLines={1}>
                  {l.code}<Text style={{ color: '#6E8EF5' }}>•</Text>{l.shortName}
                </Text>
                <Text style={[styles.tileSize, { fontSize: d(12) }]}>{size(l)}</Text>
                <View style={{ position: 'absolute', right: d(10), top: '50%', marginTop: -d(8.5) }}>
                  <Svg width={d(17)} height={d(17)} viewBox="0 0 24 24">
                    {on ? (
                      <Path d="m5 12 5 5 9-10" stroke="#A1B9E9" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    ) : (
                      <Path d="M12 3v12M7 10l5 5 5-5M4 17v3h16v-3" stroke="#7D879F" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    )}
                  </Svg>
                </View>
              </TouchableOpacity>
            );
          })}
          {/* any other language: contact DaVoice (email or copy the address) */}
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Other languages: contact DaVoice"
            activeOpacity={0.85}
            onPress={() => setContactOpen(true)}
            style={[styles.tile, { height: d(56), paddingLeft: d(12), paddingRight: d(32), borderRadius: d(12), gap: d(2) }, styles.tileContact]}>
            <Text style={[styles.tileName, { fontSize: d(14) }]} numberOfLines={1}>{OTHER_LANGUAGES_TITLE}</Text>
            <Text style={[styles.tileSize, { fontSize: d(12), color: '#A1B9E9' }]} numberOfLines={1}>{OTHER_LANGUAGES_SUBTITLE}</Text>
            <View style={{ position: 'absolute', right: d(10), top: '50%', marginTop: -d(8.5) }}>
              <MailIcon size={d(17)} color="#A1B9E9" />
            </View>
          </TouchableOpacity>
        </ScrollView>
        <View pointerEvents="none" style={[styles.rackFade, { height: d(36) }]} />
        <View pointerEvents="none" style={{ width: d(10), paddingTop: d(12), paddingBottom: d(12), paddingRight: d(4) }}>
          <View style={[styles.track, { width: 3, marginLeft: 2 }]}>
            <View style={[styles.thumb, { top: `${thumbPos * (1 - thumb) * 100}%`, height: `${thumb * 100}%` }]} />
          </View>
        </View>
      </View>

      {/* the button, over the background band at the bottom */}
      <TouchableOpacity
        accessibilityRole="button"
        activeOpacity={0.85}
        onPress={() => onInstall(current.id)}
        style={[styles.button, { left: d(16), right: d(16), bottom: d(20), height: d(56), borderRadius: d(14), gap: d(10) }]}>
        <Svg width={d(20)} height={d(20)} viewBox="0 0 24 24">
          <Rect x={9} y={3} width={6} height={11} rx={3} stroke="#FFFFFF" strokeWidth={2.2} fill="none" />
          <Path d="M5 11a7 7 0 0 0 14 0M12 18v3" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" fill="none" />
        </Svg>
        <Text style={[styles.buttonText, { fontSize: d(16) }]}>Initialize Voice Engine</Text>
      </TouchableOpacity>
      <OtherLanguagesSheet visible={contactOpen} onClose={() => setContactOpen(false)} palette={CONTACT_PALETTE} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0C0F14', overflow: 'hidden' },
  topFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    experimental_backgroundImage: 'linear-gradient(180deg, #0C0F14 0%, #0C0F14 62%, rgba(12, 15, 20, 0) 100%)',
  },
  lowFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    experimental_backgroundImage: 'linear-gradient(180deg, rgba(12, 15, 20, 0) 0%, #0C0F14 100%)',
  },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#0C0F14' },
  circle: {
    borderWidth: 2.5,
    borderColor: '#4C6FE0',
    // solid underneath, so the circle drawn in the picture never shows through the live text
    backgroundColor: '#161B30',
    alignItems: 'center',
    justifyContent: 'center',
    experimental_backgroundImage: 'radial-gradient(circle, rgba(40, 48, 80, 0.97) 0%, rgba(18, 22, 40, 0.97) 75%)',
    boxShadow: '0 0 18px rgba(76, 111, 224, 0.6), 0 0 44px rgba(76, 111, 224, 0.35), inset 0 0 22px rgba(76, 111, 224, 0.3)',
  },
  selected: { fontFamily: F.bold, color: '#6E8EF5' },
  code: { fontFamily: F.extrabold, color: '#F9FAFB' },
  native: { fontFamily: F.regular, color: '#DCE6FF' },
  size: { fontFamily: F.regular, color: '#A3ADC6' },
  rack: {
    position: 'absolute',
    flexDirection: 'row',
    overflow: 'hidden',
    zIndex: 2,
    borderWidth: 1,
    borderColor: '#3A4460',
    backgroundColor: '#121622',
    boxShadow: '0 12px 30px rgba(0, 0, 0, 0.55)',
  },
  rackFade: {
    position: 'absolute',
    left: 0,
    right: 10,
    bottom: 0,
    experimental_backgroundImage: 'linear-gradient(180deg, rgba(18, 22, 34, 0) 0%, #121622 100%)',
  },
  tile: { justifyContent: 'center', borderWidth: 1 },
  tileOn: {
    borderColor: '#A1B9E9',
    backgroundColor: '#1A2030',
    experimental_backgroundImage: 'linear-gradient(rgba(52, 79, 170, 0.28), rgba(52, 79, 170, 0.28))',
    boxShadow: '0 0 14px rgba(110, 142, 245, 0.35)',
  },
  tileOff: { borderColor: '#2E3548', backgroundColor: '#1C2130' },
  tileContact: { borderColor: '#3A4460', borderStyle: 'dashed', backgroundColor: '#141927' },
  captionEyebrow: { fontFamily: F.bold, color: '#A1B9E9' },
  caption: { fontFamily: F.regular, color: '#DCE6FF' },
  tileName: { fontFamily: F.bold, color: '#F9FAFB' },
  tileSize: { fontFamily: F.regular, color: '#A3ADC6' },
  track: { flex: 1, borderRadius: 2, backgroundColor: '#1E2433' },
  thumb: { position: 'absolute', left: 0, width: 3, borderRadius: 2, backgroundColor: '#77A1DD' },
  button: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    experimental_backgroundImage: 'linear-gradient(180deg, #3E5BC2 0%, #344FAA 100%)',
    boxShadow: '0 8px 24px rgba(52, 79, 170, 0.45)',
  },
  buttonText: { fontFamily: F.bold, color: '#FFFFFF' },
});
