import { AppRegistry, AppState, NativeModules, Platform } from 'react-native';

// Background listening (1.0.3, Android): React Native pauses JavaScript timers while the app is not on screen, so a request heard
// in the background was never sent (the end-of-speech timer never fired). While a headless JS task runs, the timers keep going
// (android/.../KeepAlive.kt; its service also holds a CPU wake lock). The task starts when the app leaves the screen and ends
// when it comes back. Only after background listening started (the microphone foreground service keeps the process alive).

const TASK = 'DaVoiceKeepAlive';
let endTask: (() => void) | null = null;
let armed = false;

/** Registered at start-up (index.js): the task just waits until the app is back on screen. */
export function registerKeepAliveTask() {
  if (Platform.OS !== 'android') return;
  AppRegistry.registerHeadlessTask(TASK, () => () =>
    new Promise<void>((resolve) => {
      if (AppState.currentState === 'active') return resolve();
      endTask = resolve;
    }),
  );
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      endTask?.();
      endTask = null;
    } else if (state === 'background' && armed && !endTask) {
      NativeModules.DaVoiceKeepAlive?.start().catch((e: unknown) => console.log('[KeepAlive] could not start:', e));
    }
  });
}

/** Called once background listening runs (the wake word library's foreground service started). */
export function armKeepAlive() {
  armed = true;
}
