// The card before Android's notification prompt (2026-12-09 user: the system Alert was unclear and plain). The wake word code asks
// for it (src/wakeword/index.ts: explainNotifications) and waits until Continue; the host is mounted once over every screen (App.tsx).
// Same text and look in the Flutter car agent (lib/redesign/notification_explainer.dart).
import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { C, F, PRIMARY_GRADIENT, PRIMARY_GLOW } from './theme';

export const NOTIFICATION_TITLE = 'Allow Notifications';
export const NOTIFICATION_REASON =
  'Please allow notifications on the following screen. This allows the app to listen for the wake word and commands, and to talk back, while the app is in the background.';

let show: ((done: () => void) => void) | null = null;

/** Shows the card; resolves when the user taps Continue (at once when no host is mounted). */
export function explainNotificationPermission(): Promise<void> {
  return new Promise((resolve) => (show ? show(resolve) : resolve()));
}

function BellIcon() {
  return (
    <Svg width={30} height={30} viewBox="0 0 24 24">
      <Path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" stroke="#FFFFFF" strokeWidth={1.8} strokeLinejoin="round" fill="none" />
      <Path d="M10 20.5a2 2 0 0 0 4 0" stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

export default function NotificationExplainerHost() {
  const [done, setDone] = useState<(() => void) | null>(null);
  useEffect(() => {
    show = (d) => setDone(() => d);
    return () => {
      show = null;
    };
  }, []);
  const close = () => {
    const d = done;
    setDone(null);
    d?.();
  };
  return (
    <Modal visible={!!done} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.badge}>
            <BellIcon />
          </View>
          <Text style={styles.title} accessibilityRole="header">{NOTIFICATION_TITLE}</Text>
          <Text style={styles.body}>{NOTIFICATION_REASON}</Text>
          <TouchableOpacity accessibilityRole="button" activeOpacity={0.85} onPress={close} style={styles.button}>
            <Text style={styles.buttonText}>Continue</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(4, 6, 12, 0.72)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    paddingTop: 28,
    paddingHorizontal: 22,
    paddingBottom: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#3A4460',
    backgroundColor: '#121622',
    experimental_backgroundImage: 'radial-gradient(ellipse 120% 60% at 50% 0%, #1D2550 0%, #121622 70%)',
    boxShadow: '0 16px 40px rgba(0, 0, 0, 0.6)',
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#6E8EF5',
    backgroundColor: 'rgba(52, 79, 170, 0.35)',
    boxShadow: '0 0 22px rgba(110, 142, 245, 0.55)',
    marginBottom: 18,
  },
  title: { fontFamily: F.bold, fontSize: 21, color: C.text, textAlign: 'center', marginBottom: 10 },
  body: { fontFamily: F.regular, fontSize: 15, lineHeight: 22, color: '#C9D1E6', textAlign: 'center', marginBottom: 24 },
  button: {
    alignSelf: 'stretch',
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(175, 193, 255, 0.55)',
    experimental_backgroundImage: PRIMARY_GRADIENT,
    boxShadow: PRIMARY_GLOW,
  },
  buttonText: { fontFamily: F.bold, fontSize: 17, color: '#FFFFFF' },
});
