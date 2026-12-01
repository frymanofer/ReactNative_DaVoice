import React, { useEffect, useRef, useState } from 'react';
import { Clipboard, Linking, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { F } from './theme';

// 2026-12-01: the language screens offer English and Brazilian Portuguese only (the car agent is tuned for them). Any other language:
// contact DaVoice. The last tile of the list opens this sheet: send an email (the phone's mail app) or copy the address to send it
// from another app.

export const DAVOICE_CONTACT_EMAIL = 'info@davoice.io';
const SUBJECT = 'DaVoice car agent in another language';
const BODY = 'Hi DaVoice,\n\nI would like to try the car agent in this language: \n';
const MAILTO = `mailto:${DAVOICE_CONTACT_EMAIL}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(BODY)}`;

/** The skin's colors for the sheet. */
export type ContactPalette = { accent: string; accentText: string; surface: string; border: string; text: string; muted: string };

/** The "Other languages" tile's two lines. */
export const OTHER_LANGUAGES_TITLE = 'Other languages';
export const OTHER_LANGUAGES_SUBTITLE = 'Contact DaVoice';

/** Envelope line icon (Views, like icons.tsx). */
export function MailIcon({ size = 16, color, stroke = 2 }: { size?: number; color: string; stroke?: number }) {
  const u = size / 24;
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ position: 'absolute', left: 3 * u, top: 6 * u, width: 18 * u, height: 13 * u, borderWidth: stroke, borderColor: color, borderRadius: 2 * u }} />
      <View
        style={{
          position: 'absolute',
          left: 12 * u - 6.4 * u,
          top: 6 * u - 4.6 * u,
          width: 12.8 * u,
          height: 12.8 * u,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          transform: [{ scaleY: 0.62 }, { rotate: '45deg' }],
        }}
      />
    </View>
  );
}

export function OtherLanguagesSheet({ visible, onClose, palette }: { visible: boolean; onClose: () => void; palette: ContactPalette }) {
  const [note, setNote] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => { if (!visible) setNote(''); }, [visible]);
  const say = (text: string) => {
    setNote(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(''), 2500);
  };

  const sendEmail = () => {
    Linking.openURL(MAILTO).catch(() => say(`No email app found. Copy the address and send it from any app.`));
  };
  const copyAddress = () => {
    try {
      Clipboard.setString(DAVOICE_CONTACT_EMAIL);
      say('Address copied');
    } catch {
      say(`Copy failed. The address is ${DAVOICE_CONTACT_EMAIL}`);
    }
  };

  const p = palette;
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" style={styles.backdrop} onPress={onClose}>
        {/* the card itself does not close the sheet */}
        <Pressable style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]} onPress={() => undefined}>
          <Text style={[styles.title, { color: p.text }]}>Other languages</Text>
          <Text style={[styles.body, { color: p.muted }]}>
            This demo speaks English and Brazilian Portuguese. For another language, contact DaVoice:
          </Text>
          <Text selectable style={[styles.email, { color: p.accentText }]}>{DAVOICE_CONTACT_EMAIL}</Text>

          <TouchableOpacity accessibilityRole="button" activeOpacity={0.85} onPress={sendEmail} style={[styles.primary, { backgroundColor: p.accent }]}>
            <MailIcon size={18} color="#FFFFFF" />
            <Text style={styles.primaryText}>Send email</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" activeOpacity={0.85} onPress={copyAddress} style={[styles.secondary, { borderColor: p.accent }]}>
            <Text style={[styles.secondaryText, { color: p.accentText }]}>Copy address</Text>
          </TouchableOpacity>
          <Text accessibilityLiveRegion="polite" style={[styles.note, { color: p.muted }]}>{note}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={onClose} style={styles.close}>
            <Text style={[styles.closeText, { color: p.muted }]}>Close</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 380, borderRadius: 18, borderWidth: 1, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 10 },
  title: { fontFamily: F.bold, fontSize: 20, marginBottom: 8 },
  body: { fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  email: { fontFamily: F.bold, fontSize: 17, marginTop: 10, marginBottom: 18 },
  primary: { height: 50, borderRadius: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  primaryText: { fontFamily: F.bold, fontSize: 16, color: '#FFFFFF' },
  secondary: { height: 50, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  secondaryText: { fontFamily: F.bold, fontSize: 16 },
  note: { fontFamily: F.regular, fontSize: 13, textAlign: 'center', minHeight: 18, marginTop: 10 },
  close: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 24 },
  closeText: { fontFamily: F.bold, fontSize: 15 },
});
