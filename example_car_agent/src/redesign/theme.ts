// Design tokens for the car demo's two skins: "Purple Blue" (the default) and "VW Emerald" (green, redesign/HANDOFF.md).
//
// Every screen reads its colors from `C` (and the gradient / shadow exports below). `applySkin` swaps all of them in place;
// styles made with `themedStyles` are rebuilt per skin, and the app root re-renders (useSkin), so a switch shows at once.
import { useSyncExternalStore } from 'react';
import { StyleSheet } from 'react-native';

export type SkinName = 'purpleBlue' | 'green';
export const DEFAULT_SKIN: SkinName = 'purpleBlue';

type Skin = {
  label: string;
  colors: {
    bg: string; panel: string; carbon: string; carbon2: string; tile: string; tileBorder: string; controlBorder: string;
    panelTop: string; panelMid: string; panelBottom: string; titanium: string; olive: string;
    /** emerald = the solid primary (buttons, selected segments); mint = the accent (borders, icons, highlights). */
    emerald: string; mint: string; mintLight: string; mintPale: string;
    text: string; text2: string; tag: string; onPrimary: string; warning: string; warning2: string; vent: string;
    /** Borders: quiet (cards) and the selected item's; the selected item's fill. */
    border: string; selectedBorder: string; selectedBg: string;
    /** The accent and the primary as "r, g, b", for see-through tints (see tint / primaryTint). */
    accentRgb: string; primaryRgb: string;
    /** Light text on dark accent tints (a reply, a hint). */
    accentText: string;
    /** Dark surfaces and lines that were hand-picked per screen (s1 darkest .. s3; l1..l3 dividers / control borders). */
    s1: string; s2: string; s3: string; l1: string; l2: string; l3: string;
  };
  primaryGradient: string; glow: string; panelGradient: string; headerScrim: string; primaryGlow: string;
  messageCard: string; lift: string;
  /** Titles in capitals (Purple Blue) or as written (green). */
  upperTitles: boolean;
};

const SKINS: Record<SkinName, Skin> = {
  green: {
    label: 'Green',
    colors: {
      bg: '#060908',
      panel: '#080B0A',
      // Controls (secondary buttons, segments, chips): clearly lighter than the panel behind them.
      carbon: '#26342F',
      carbon2: '#101513',
      // Selectable tiles (voices, options): the brightest dark surface, so choices stand out from the background.
      tile: '#2B3D36',
      tileBorder: 'rgba(52, 211, 153, 0.75)',
      controlBorder: '#8C9995',
      // The panel behind the controls fades from a soft green-grey at the top to near black.
      panelTop: '#0D1411',
      panelMid: '#060908',
      panelBottom: '#020303',
      titanium: '#4B5552',
      olive: '#3A4D3F',
      emerald: '#10B981',
      mint: '#34D399',
      mintLight: '#6EE7B7',
      mintPale: '#D1FAE5',
      text: '#F9FAFB',
      text2: '#AAB2BA',
      tag: '#D1D5DB',
      onPrimary: '#04140D',
      warning: '#F59E0B',
      warning2: '#FBBF24',
      vent: '#60A5FA',
      border: '#1F2B27',
      selectedBorder: '#34D399',
      selectedBg: '#1C4636',
      accentRgb: '52, 211, 153',
      primaryRgb: '16, 185, 129',
      accentText: '#A7F3D0',
      s1: '#121A17', s2: '#1A2421', s3: '#26322E', l1: '#2C3432', l2: '#2C3331', l3: '#2A3632',
    },
    primaryGradient: 'linear-gradient(180deg, #34D399 0%, #10B981 100%)',
    glow: '0 0 12px rgba(16, 185, 129, 0.35)',
    panelGradient: 'linear-gradient(180deg, #0D1411 0%, #060908 38%, #020303 100%)',
    headerScrim: 'linear-gradient(180deg, rgba(3, 5, 4, 0.72) 0%, rgba(3, 5, 4, 0.5) 100%)',
    primaryGlow: '0 0 26px rgba(16, 185, 129, 0.65)',
    messageCard: '#1E2B26',
    lift: '0 6px 16px rgba(0, 0, 0, 0.6)',
    upperTitles: false,
  },
  // "Purple Blue" (Marketing/Car Demo app/Skin Puple Blue: screens/ and source/*.dc.html).
  purpleBlue: {
    label: 'Purple Blue',
    colors: {
      bg: '#0C0F14',
      panel: '#121622',
      carbon: '#1C2130',
      carbon2: '#121622',
      tile: '#1C2130',
      tileBorder: '#3A4460',
      controlBorder: '#3A4460',
      panelTop: '#1D2550',
      panelMid: '#0C0F14',
      panelBottom: '#0A0C10',
      titanium: '#2E3548',
      olive: '#2E3548',
      emerald: '#344FAA',
      mint: '#6E8EF5',
      mintLight: '#A1B9E9',
      mintPale: '#DCE5FB',
      text: '#F9FAFB',
      text2: '#A3ADC6',
      tag: '#C9D1E6',
      onPrimary: '#FFFFFF',
      warning: '#F59E0B',
      warning2: '#FBBF24',
      vent: '#60A5FA',
      border: '#2E3548',
      selectedBorder: '#A1B9E9',
      selectedBg: '#26346A',
      accentRgb: '110, 142, 245',
      primaryRgb: '52, 79, 170',
      accentText: '#C3D2F7',
      s1: '#121622', s2: '#161B28', s3: '#1C2130', l1: '#2E3548', l2: '#2E3548', l3: '#2E3548',
    },
    primaryGradient: 'linear-gradient(180deg, #3E5BC2 0%, #344FAA 100%)',
    glow: '0 0 12px rgba(110, 142, 245, 0.35)',
    panelGradient: 'linear-gradient(180deg, #1D2550 0%, #0C0F14 38%, #0A0C10 100%)',
    headerScrim: 'linear-gradient(180deg, rgba(8, 10, 16, 0.72) 0%, rgba(8, 10, 16, 0.5) 100%)',
    primaryGlow: '0 0 26px rgba(62, 91, 194, 0.6)',
    messageCard: '#1C2130',
    lift: '0 6px 16px rgba(0, 0, 0, 0.6)',
    upperTitles: true,
  },
};

export const SKIN_NAMES: SkinName[] = ['purpleBlue', 'green'];
export const skinLabel = (s: SkinName) => SKINS[s].label;

/** The current skin's colors (changed in place by applySkin). */
export const C = { ...SKINS[DEFAULT_SKIN].colors };
export let PRIMARY_GRADIENT = SKINS[DEFAULT_SKIN].primaryGradient;
export let GLOW = SKINS[DEFAULT_SKIN].glow;
export let PANEL_GRADIENT = SKINS[DEFAULT_SKIN].panelGradient;
/** Dims the decorative header (carbon weave, bar) so it stays behind the content. */
export let HEADER_SCRIM = SKINS[DEFAULT_SKIN].headerScrim;
/** The glow of a primary action. */
export let PRIMARY_GLOW = SKINS[DEFAULT_SKIN].primaryGlow;
/** The card that carries the screen's main message. */
export let MESSAGE_CARD = SKINS[DEFAULT_SKIN].messageCard;
/** Lifts a control off the background. */
export let LIFT = SKINS[DEFAULT_SKIN].lift;

let current: SkinName = DEFAULT_SKIN;
export const currentSkin = () => current;
/** The accent at an opacity: tint(0.3) = the accent, 30 % opaque. */
export const tint = (a: number) => `rgba(${C.accentRgb}, ${a})`;
/** The solid primary at an opacity. */
export const primaryTint = (a: number) => `rgba(${C.primaryRgb}, ${a})`;
/** A screen title in the skin's case. */
export const title = (t: string) => (SKINS[current].upperTitles ? t.toUpperCase() : t);

export function applySkin(name: SkinName) {
  current = SKINS[name] ? name : DEFAULT_SKIN;
  const s = SKINS[current];
  Object.assign(C, s.colors);
  PRIMARY_GRADIENT = s.primaryGradient;
  GLOW = s.glow;
  PANEL_GRADIENT = s.panelGradient;
  HEADER_SCRIM = s.headerScrim;
  PRIMARY_GLOW = s.primaryGlow;
  MESSAGE_CARD = s.messageCard;
  LIFT = s.lift;
}

/**
 * StyleSheet.create for both skins: the factory runs once per skin (reading `C` then), and `styles.x` always gives the
 * current skin's style. Use it in place of StyleSheet.create in every screen.
 */
export function themedStyles<T extends StyleSheet.NamedStyles<T>>(factory: () => T): T {
  const cache: Partial<Record<SkinName, T>> = {};
  const get = () => (cache[current] ??= StyleSheet.create(factory()) as T);
  return new Proxy({} as T, { get: (_t, key) => (get() as any)[key] });
}

// Who re-renders on a switch: the app root (useSkin) subscribes; skinStore.setSkin applies, saves and notifies.
const listeners = new Set<() => void>();
export function onSkinChange(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
export function notifySkinChange() {
  listeners.forEach((l) => l());
}
/** The current skin; the calling component re-renders when it changes. */
export const useSkin = () => useSyncExternalStore(onSkinChange, currentSkin);

// Android loads each weight as its own family (assets/fonts/Inter-*.ttf); never combine with fontWeight.
export const F = {
  regular: 'Inter-Regular',
  medium: 'Inter-Medium',
  semibold: 'Inter-SemiBold',
  bold: 'Inter-Bold',
  extrabold: 'Inter-ExtraBold',
};

/** The designs are drawn on a 390 pt wide phone. */
export const DESIGN_WIDTH = 390;
