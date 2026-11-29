import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { C, F, SKIN_NAMES, skinLabel, themedStyles, type SkinName } from './theme';

/** The skin choice in the settings sheets (a draft like the other settings: it applies on Save). */
export default function SkinPicker({ value, onChange }: { value: SkinName; onChange: (s: SkinName) => void }) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Skin">
      {SKIN_NAMES.map((s) => {
        const on = s === value;
        return (
          <TouchableOpacity
            key={s}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            activeOpacity={0.8}
            onPress={() => onChange(s)}
            style={[styles.option, on && styles.on]}>
            <View style={[styles.swatch, { backgroundColor: s === 'green' ? '#34D399' : '#6E8EF5' }]} />
            <Text style={[styles.label, on && styles.labelOn]}>{skinLabel(s)}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = themedStyles(() => ({
  row: { flexDirection: 'row', gap: 8 },
  option: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.controlBorder,
    backgroundColor: C.carbon,
  },
  on: { borderWidth: 2, borderColor: C.selectedBorder, backgroundColor: C.selectedBg },
  swatch: { width: 14, height: 14, borderRadius: 7 },
  label: { fontFamily: F.medium, fontSize: 14, color: C.text2 },
  labelOn: { fontFamily: F.bold, color: C.text },
}));
