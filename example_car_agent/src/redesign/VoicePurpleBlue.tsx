import React from 'react';
import { Image, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { F } from './theme';
import type { VoiceScreenProps } from './VoiceScreen';

// The Purple Blue voice screen, built from the designer's file (Skin Puple Blue/source/Voice.dc.html, screens/03_Voice.png),
// with the designer's avatars (Marketing/Car Demo app/avatars). Same props and actions as the green one: the voices are the
// app's; a voice without an avatar shows its initial. The design's Back button has no action in this step, so it is left out.
const W = 390;
const AVATARS: Record<string, number> = {
  Ariana: require('../../assets/images/avatars/Ariana.png'),
  Gloria: require('../../assets/images/avatars/Gloria.png'),
  Hanna: require('../../assets/images/avatars/Hanna.png'),
  Jenny: require('../../assets/images/avatars/Jenny.png'),
  Kate: require('../../assets/images/avatars/Kate.png'),
  Matthew: require('../../assets/images/avatars/Matthew.png'),
  Rich: require('../../assets/images/avatars/Rich.png'),
};

function Avatar({ name, on, size }: { name: string; on: boolean; size: number }) {
  const src = AVATARS[name];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', borderWidth: 2, borderColor: on ? '#6E8EF5' : '#2E3548' }}>
      {src ? (
        <Image source={src} style={{ width: '100%', height: '100%' }} />
      ) : (
        <View style={styles.initial}>
          <Text style={[styles.initialText, { fontSize: size * 0.4 }]}>{name.charAt(0).toUpperCase()}</Text>
        </View>
      )}
    </View>
  );
}

export default function VoicePurpleBlue(p: VoiceScreenProps) {
  const { width } = useWindowDimensions();
  const d = (v: number) => (v * width) / W;
  const builtIn = p.originalVoice ? [p.originalVoice, ...p.builtIn] : p.builtIn;
  const maxStyles = Math.max(0, ...p.expressive.map((v) => v.styles));
  const clonedSelected = p.cloned.includes(p.selected);
  const sb = StatusBar.currentHeight ?? 0;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <View style={{ height: Math.max(d(54), sb + d(8)) }} />
      <View style={[styles.panel, { marginHorizontal: d(12) }]}>
        {/* circuit line, top right */}
        <Svg width={d(90)} height={d(70)} viewBox="0 0 90 70" style={{ position: 'absolute', right: d(8), top: d(10) }}>
          <Path d="M2 6H58L72 20V66" fill="none" stroke="#3A4460" strokeWidth={1.2} />
          <G fill="#111520" stroke="#3A4460" strokeWidth={1.2}>
            <Circle cx={2} cy={6} r={2.5} />
            <Circle cx={72} cy={66} r={2.5} />
          </G>
        </Svg>

        <View style={{ paddingTop: d(22), paddingHorizontal: d(24), paddingBottom: d(14), alignItems: 'center', gap: d(6) }}>
          <Text style={[styles.eyebrow, { fontSize: d(11), letterSpacing: d(11) * 0.18 }]}>STEP 2 OF 5</Text>
          <Text style={[styles.title, { fontSize: d(24), letterSpacing: d(24) * 0.04, lineHeight: d(24) * 1.2 }]}>CHOOSE YOUR VOICE</Text>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: d(16), gap: d(16), paddingBottom: d(8) }} showsVerticalScrollIndicator={false}>
          <TouchableOpacity accessibilityRole="button" activeOpacity={0.8} onPress={p.onClone} style={[styles.clone, { height: d(60), paddingHorizontal: d(14), gap: d(14), borderRadius: d(14) }]}>
            <View style={[styles.cloneIcon, { width: d(36), height: d(36), borderRadius: d(10) }]}>
              <Svg width={d(20)} height={d(20)} viewBox="0 0 24 24">
                <Path d="M12 5v14M5 12h14" stroke="#6E8EF5" strokeWidth={2} strokeLinecap="round" fill="none" />
              </Svg>
            </View>
            <View style={{ flex: 1, gap: d(2) }}>
              <Text style={[styles.cloneTitle, { fontSize: d(15) }]}>Clone a new voice</Text>
              <Text style={[styles.cloneSub, { fontSize: d(12) }]}>Record ~20 s or upload a file</Text>
            </View>
            <Svg width={d(18)} height={d(18)} viewBox="0 0 24 24">
              <Path d="m9 6 6 6-6 6" stroke="#A3ADC6" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </TouchableOpacity>

          {p.expressive.length > 0 && (
            <View style={{ gap: d(8) }}>
              <Text style={[styles.section, { fontSize: d(12), letterSpacing: d(12) * 0.08, paddingLeft: d(4) }]}>{`EXPRESSIVE · ${maxStyles} STYLES`}</Text>
              <View style={{ flexDirection: 'row', gap: d(10) }}>
                {p.expressive.map((v) => {
                  const on = v.name === p.selected;
                  return (
                    <TouchableOpacity
                      key={v.name}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      activeOpacity={0.8}
                      onPress={() => p.onSelect(v.name)}
                      style={[styles.card, { flex: 1, height: d(60), paddingHorizontal: d(12), gap: d(12), borderRadius: d(14) }, on ? styles.on : styles.off]}>
                      <Avatar name={v.name} on={on} size={d(40)} />
                      <View style={{ flex: 1, gap: 1 }}>
                        <Text style={[styles.name, { fontSize: d(15) }]} numberOfLines={1}>{v.name}</Text>
                        <Text style={[styles.kind, { fontSize: d(12) }]} numberOfLines={1}>{`${v.styles} styles`}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {p.examples.length > 0 && (
                <View style={{ flexDirection: 'row', gap: d(8) }}>
                  {p.examples.slice(0, 3).map((e) => {
                    const playing = p.playingExample === e.text;
                    return (
                      <TouchableOpacity
                        key={e.ability}
                        accessibilityRole="button"
                        accessibilityLabel={`Play example: ${e.label}`}
                        activeOpacity={0.8}
                        onPress={() => p.onPlayExample(e.text)}
                        style={[styles.style, { height: d(44), borderRadius: d(22), gap: d(6) }, playing && styles.stylePlaying]}>
                        <Svg width={d(11)} height={d(11)} viewBox="0 0 24 24">
                          <Path d="M7 4v16l13-8z" fill="#6E8EF5" />
                        </Svg>
                        <Text style={[styles.styleText, { fontSize: d(13) }]} numberOfLines={1}>{e.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          )}

          <View style={{ gap: d(8) }}>
            <Text style={[styles.section, { fontSize: d(12), letterSpacing: d(12) * 0.08, paddingLeft: d(4) }]}>BUILT-IN</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: d(6) }}>
              {builtIn.map((name) => {
                const on = name === p.selected;
                return (
                  <TouchableOpacity
                    key={name}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    activeOpacity={0.8}
                    onPress={() => p.onSelect(name)}
                    style={[styles.cell, { width: (width - d(24) - d(32) - d(24)) / 5, height: d(76), borderRadius: d(12), gap: d(6), paddingVertical: d(8) }, on ? styles.on : styles.off]}>
                    <Avatar name={name} on={on} size={d(34)} />
                    <Text style={[styles.cellName, { fontSize: d(12) }]} numberOfLines={1} adjustsFontSizeToFit>{name}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={{ gap: d(8) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={[styles.section, { fontSize: d(12), letterSpacing: d(12) * 0.08, paddingLeft: d(4) }]}>YOUR CLONED VOICES</Text>
              {clonedSelected && (
                <TouchableOpacity accessibilityRole="button" hitSlop={12} onPress={() => p.onDeleteCloned(p.selected)}>
                  <Text style={[styles.delete, { fontSize: d(12) }]}>{`Delete "${p.selected}"`}</Text>
                </TouchableOpacity>
              )}
            </View>
            {p.cloned.length === 0 ? (
              <View style={[styles.empty, { height: d(44), paddingHorizontal: d(14), borderRadius: d(12) }]}>
                <Text style={[styles.emptyText, { fontSize: d(13) }]}>None yet — clone one above</Text>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: d(8) }}>
                {p.cloned.map((name) => {
                  const on = name === p.selected;
                  return (
                    <TouchableOpacity
                      key={name}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      activeOpacity={0.8}
                      onPress={() => p.onSelect(name)}
                      style={[styles.clonedChip, { height: d(44), paddingHorizontal: d(14), borderRadius: d(12) }, on ? styles.on : styles.off]}>
                      <Text style={[styles.name, { fontSize: d(13) }]} numberOfLines={1}>{name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>

        <View style={{ paddingTop: d(16), paddingHorizontal: d(16), paddingBottom: d(24) }}>
          <TouchableOpacity accessibilityRole="button" activeOpacity={0.85} onPress={p.onContinue} style={[styles.primary, { height: d(58), borderRadius: d(14) }]}>
            <Text style={[styles.primaryText, { fontSize: d(16) }]} numberOfLines={1}>{`Continue with ${p.selected}`}</Text>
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
  panel: { flex: 1, minHeight: 0, overflow: 'hidden' },
  eyebrow: { fontFamily: F.bold, color: '#6E8EF5', textAlign: 'center' },
  title: { fontFamily: F.bold, color: '#F9FAFB', textAlign: 'center' },
  clone: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(110, 142, 245, 0.6)' },
  cloneIcon: { backgroundColor: 'rgba(110, 142, 245, 0.14)', alignItems: 'center', justifyContent: 'center' },
  cloneTitle: { fontFamily: F.semibold, color: '#F9FAFB' },
  cloneSub: { fontFamily: F.regular, color: '#A3ADC6' },
  section: { fontFamily: F.semibold, color: '#A3ADC6' },
  card: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, backgroundColor: 'rgba(30, 35, 50, 0.85)' },
  on: { borderColor: '#6E8EF5', boxShadow: '0 0 12px rgba(76, 111, 224, 0.35)' },
  off: { borderColor: 'rgba(76, 111, 224, 0.35)' },
  name: { fontFamily: F.semibold, color: '#F9FAFB' },
  kind: { fontFamily: F.regular, color: '#A3ADC6' },
  style: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#2E3548', backgroundColor: '#1A1F2B' },
  stylePlaying: { borderColor: '#6E8EF5', backgroundColor: 'rgba(52, 79, 170, 0.25)' },
  styleText: { fontFamily: F.medium, color: '#F9FAFB', flexShrink: 1 },
  cell: { alignItems: 'center', borderWidth: 1, backgroundColor: 'rgba(30, 35, 50, 0.85)' },
  cellName: { fontFamily: F.semibold, color: '#F9FAFB' },
  initial: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#26346A' },
  initialText: { fontFamily: F.bold, color: '#F9FAFB' },
  empty: { justifyContent: 'center', borderWidth: 1, borderColor: '#272E40' },
  emptyText: { fontFamily: F.regular, color: '#A3ADC6' },
  clonedChip: { minWidth: 64, justifyContent: 'center', borderWidth: 1, backgroundColor: 'rgba(30, 35, 50, 0.85)' },
  delete: { fontFamily: F.semibold, color: '#FBBF24' },
  primary: {
    alignItems: 'center',
    justifyContent: 'center',
    experimental_backgroundImage: 'linear-gradient(180deg, #3E5BC2 0%, #344FAA 100%)',
    boxShadow: '0 0 18px rgba(76, 111, 224, 0.45)',
  },
  primaryText: { fontFamily: F.bold, color: '#FFFFFF' },
});
