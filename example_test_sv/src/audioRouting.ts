// The iOS audio-session routing policy for the wake word, STT and TTS. COPIED VERBATIM from
// example_car_agent/src/wakeword/index.ts (= example/ and the other DaVoice apps): one shared, tested policy;
// never change it here alone.
import type { AudioRoutingConfig } from 'react-native-wakeword';

export type AppPreferredAudioInput = 'bluetoothHighQualityMic' | 'builtInMic' | 'none';
type AppAudioRoutingOption =
  | AudioRoutingConfig['default']['options'][number]
  | 'allowBluetoothHFP'
  | 'bluetoothHighQualityRecording';
type AppRouteConfigEntry = Omit<AudioRoutingConfig['default'], 'options' | 'preferredInput'> & {
  options: AppAudioRoutingOption[];
  preferredInput: AppPreferredAudioInput;
  forceFallback?: AppPreferredAudioInput;
  forceFallback1?: AppPreferredAudioInput;
  forceFallback2?: AppPreferredAudioInput;
  preferredInputFallback?: AppPreferredAudioInput;
  preferredInputFallback1?: AppPreferredAudioInput;
  preferredInputFallback2?: AppPreferredAudioInput;
  notifyOthers?: boolean;
};
export type AppAudioRoutingConfig = {
  default: AppRouteConfigEntry;
  byOutputPort: {
    [Port in keyof AudioRoutingConfig['byOutputPort']]?: AppRouteConfigEntry;
  };
  WhenPlayingAudio?: {
    onPlay?: Pick<AppRouteConfigEntry, 'options'>;
    onFinishPlaying?: Pick<AppRouteConfigEntry, 'notifyOthers'>;
    msBeforeUnduck?: number;
  };
  STTDuckingConfig?: {
    onUnpause?: Pick<AppRouteConfigEntry, 'options'>;
    onPause?: Pick<AppRouteConfigEntry, 'notifyOthers'>;
    msBeforeUnduck?: number;
  };
  wakeWordDuringTTS?: {
    threshold: number;
    buffer_cnt: number;
  };
  // App-wide AEC (STT, wake word and TTS). When present it replaces
  // WakewordAEC. 'always' keeps AEC on whenever STT or wake word listens;
  // 'duringTTS' only while TTS plays.
  AEC?: {
    mode: 'off' | 'duringTTS' | 'always';
  };
  WakewordAEC?: {
    regular: boolean;
    duringTTS: boolean;
  };
};

export const defaultAudioRoutingConfig: AppAudioRoutingConfig = {
  WakewordAEC: {
    regular: false,
    duringTTS: false,
  },
  // Fallback when no special port matches. Native adds A2DP for the primary
  // Apple HD-mic attempt and switches to ordinary HFP if HD verification fails.
  default: {
    category: 'playAndRecord',
    mode: 'default',
    options: [
      'mixWithOthers',
      'bluetoothHighQualityRecording',
      'allowAirPlay',
      'defaultToSpeaker',
    ],
    preferredInput: 'bluetoothHighQualityMic',
    forceFallback: 'none',
  },
  byOutputPort: {
    // 1. CarPlay: run in CarPlay
    carAudio: {
      category: 'playAndRecord',
      mode: 'default',
      options: [
        'mixWithOthers',
        'allowBluetooth',
        'allowBluetoothA2DP',
        'allowAirPlay',
        'overrideMutedMicrophoneInterruption',
      ],
      preferredInput: 'none', // use CarPlay mic
    },

    // 2. Built-in receiver (earpiece): force speaker so user hears responses
    builtInReceiver: {
      category: 'playAndRecord',
      mode: 'default',
      options: [
        'mixWithOthers',
        'allowBluetoothA2DP',
        'allowAirPlay',
        'defaultToSpeaker',
      ],
      preferredInput: 'builtInMic',
    },

    // ✅ NEW: when we’re already on built-in speaker, keep SAME config
    builtInSpeaker: {
      category: 'playAndRecord',
      mode: 'default',
      options: [
        'mixWithOthers',
        'allowBluetoothA2DP',
        'allowAirPlay',
        'defaultToSpeaker',
      ],
      preferredInput: 'builtInMic',
    },

    // 3. Bluetooth A2DP: try the HD headset mic; fall back to ordinary HFP.
    bluetoothA2DP: {
      category: 'playAndRecord',
      mode: 'default',
      options: [
        'mixWithOthers',
        'bluetoothHighQualityRecording',
        'allowAirPlay',
      ],
      preferredInput: 'bluetoothHighQualityMic',
      forceFallback: 'none',
    },

    // 4. Try to upgrade HFP to HD recording; if unavailable, use ordinary HFP.
    bluetoothHFP: {
      category: 'playAndRecord',
      mode: 'default',
      options: [
        'mixWithOthers',
        'bluetoothHighQualityRecording',
        'allowAirPlay',
      ],
      preferredInput: 'bluetoothHighQualityMic',
      forceFallback: 'none',
    },

    // 5. Wired headphones – play in ears, mic from phone
    headphones: {
      category: 'playAndRecord',
      mode: 'default',
      options: [
        'mixWithOthers',
        'allowBluetoothA2DP',
        'allowAirPlay',
      ],
      preferredInput: 'builtInMic',
    },
  },
  WhenPlayingAudio: {
    // Native clones the current hardware route and adds only duckOthers.
    onPlay: {
      options: ['duckOthers'],
    },

    // Native code notifies other audio and then restores the regular route.
    onFinishPlaying: {
      notifyOthers: true,
    },
  },
  STTDuckingConfig: {
    // Native clones the current hardware route and adds only duckOthers.
    onUnpause: {
      options: ['duckOthers'],
    },

    // When STT pauses and playback is also idle, notify and restore the route.
    onPause: {
      notifyOthers: true,
    },
  },
  wakeWordDuringTTS: {
    threshold: 0.9,
    buffer_cnt: 1,
  },
};
