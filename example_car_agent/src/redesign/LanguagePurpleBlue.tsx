import React, { useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { F } from './theme';
import type { LanguageScreenProps } from './LanguageHoodScreen';

// The Purple Blue language screen: the designer's picture itself (Skin Puple Blue/assets/lang_bg.jpg) is the screen. Its title,
// caption, rack frame and button are used as painted; only what changes is drawn on top, exactly over the painted parts: the
// selected language in the circle and the scrolling language list. The painted button is the button (a touch area over it).
//
// Positions below are in the picture's own units (it is shown 1116 x 2000 = 1438 x 2576 px), measured on lang_bg.jpg.
const BG = require('../../assets/images/redesign/lang_bg_blue.jpg');
const PW = 1116, PH = 2000;

export default function LanguagePurpleBlue({ languages, defaultId, onInstall }: LanguageScreenProps) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [picked, setPicked] = useState(languages.some((l) => l.id === defaultId) ? defaultId : languages[0]?.id);
  const current = languages.find((l) => l.id === picked) ?? languages[0];

  const [scroll, setScroll] = useState({ y: 0, content: 1, visible: 1 });
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    setScroll({ y: contentOffset.y, content: contentSize.height, visible: layoutMeasurement.height });
  };
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: width, h: height });
  };

  // the picture fills the width; a taller phone gets even dark bands above and below it
  const k = box ? box.w / PW : 0;
  const top = box ? Math.max(0, (box.h - PH * k) / 2) : 0;
  const x = (v: number) => v * k;
  const y = (v: number) => top + v * k;

  const thumb = Math.min(1, scroll.visible / Math.max(scroll.content, 1));
  const thumbPos = scroll.content > scroll.visible ? scroll.y / (scroll.content - scroll.visible) : 0;
  const size = (l: NonNullable<typeof current>) => (l.installed ? 'Installed' : `${l.sizeMB} MB`);

  return (
    <View style={styles.root} onLayout={onLayout}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      {box && current && (
        <>
          <Image source={BG} style={{ position: 'absolute', left: 0, top, width: box.w, height: PH * k }} />
          {/* the phone status bar painted at the top of the picture */}
          <View pointerEvents="none" style={[styles.hideStatus, { top, height: x(95) }]} />

          {/* the selected language, over the painted circle */}
          <View
            accessibilityLiveRegion="polite"
            style={[styles.circle, { left: x(566 - 162), top: y(795 - 162), width: x(324), height: x(324), borderRadius: x(162), borderWidth: x(4) }]}>
            <Text style={[styles.selected, { fontSize: x(25), letterSpacing: x(25) * 0.12 }]}>SELECTED</Text>
            <Text style={[styles.code, { fontSize: x(62), lineHeight: x(72) }]}>{current.code}</Text>
            <Text style={[styles.native, { fontSize: x(31) }]}>{current.shortName}</Text>
            <Text style={[styles.size, { fontSize: x(29), marginTop: x(4) }]}>{size(current)}</Text>
          </View>

          {/* the language list, inside the painted rack frame */}
          <View style={[styles.rack, { left: x(523), top: y(998), width: x(544), height: x(794), borderRadius: x(26) }]}>
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingTop: x(22), paddingBottom: x(30), paddingLeft: x(25), paddingRight: x(42), gap: x(22) }}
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
                    style={[
                      styles.tile,
                      { height: x(128), borderRadius: x(22), paddingLeft: x(28), paddingRight: x(70), borderWidth: x(2.5) },
                      on ? styles.tileOn : styles.tileOff,
                    ]}>
                    <Text style={[styles.tileName, { fontSize: x(38) }]} numberOfLines={1}>
                      {l.code}
                      <Text style={styles.dot}>•</Text>
                      {l.shortName}
                    </Text>
                    <Text style={[styles.tileSize, { fontSize: x(33), marginTop: x(4) }]}>{size(l)}</Text>
                    <View style={{ position: 'absolute', right: x(28), top: '50%', marginTop: -x(22) }}>
                      <Svg width={x(44)} height={x(44)} viewBox="0 0 24 24">
                        {on ? (
                          <Path d="m5 12 5 5 9-10" stroke="#8EA6E6" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                        ) : (
                          <Path d="M12 4v10M8 10l4 4 4-4M5 16v4h14v-4" stroke="#6E7690" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                        )}
                      </Svg>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            {/* scroll bar, where the painted one is */}
            <View pointerEvents="none" style={{ position: 'absolute', right: x(16), top: x(30), bottom: x(30), width: x(7) }}>
              <View style={[styles.thumb, { width: x(7), borderRadius: x(4), top: `${thumbPos * (1 - thumb) * 100}%`, height: `${thumb * 100}%` }]} />
            </View>
          </View>

          {/* the painted "Initialize Voice Engine" button */}
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Initialize Voice Engine"
            activeOpacity={0.7}
            onPress={() => onInstall(current.id)}
            style={{ position: 'absolute', left: x(57), top: y(1832), width: x(1003), height: x(133), borderRadius: x(40) }}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0D1015', overflow: 'hidden' },
  hideStatus: { position: 'absolute', left: 0, right: 0, backgroundColor: '#0D1015' },
  circle: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: '#4166D8',
    experimental_backgroundImage: 'radial-gradient(circle, #4A4E5E 0%, #3A3E4E 45%, #262A3A 100%)',
    boxShadow: '0 0 16px rgba(76, 111, 224, 0.55), inset 0 0 18px rgba(20, 24, 40, 0.6)',
  },
  selected: { fontFamily: F.bold, color: '#4166D8' },
  code: { fontFamily: F.extrabold, color: '#F4F5F8' },
  native: { fontFamily: F.regular, color: '#E5E7EE' },
  size: { fontFamily: F.regular, color: '#9BA2B4' },
  rack: { position: 'absolute', overflow: 'hidden', backgroundColor: '#161A23' },
  tile: { justifyContent: 'center' },
  tileOn: { borderColor: '#8EA6E6', backgroundColor: '#283150' },
  tileOff: { borderColor: '#3A4050', backgroundColor: '#1B1F2A' },
  tileName: { fontFamily: F.semibold, color: '#F4F5F8' },
  dot: { color: '#8C9FD8' },
  tileSize: { fontFamily: F.regular, color: '#7E869A' },
  thumb: { position: 'absolute', left: 0, backgroundColor: '#5D78C8' },
});
