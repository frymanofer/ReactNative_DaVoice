/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import RNFS from 'react-native-fs';
import React, { useCallback, useEffect, useState, useRef } from 'react';

import { Platform } from 'react-native';
//import { check, request, openSettings, PERMISSIONS, RESULTS } from 'react-native-permissions';

import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
  AppState,
  Alert,
  InputAccessoryView,
  Keyboard,
  Image,
} from 'react-native';
import Speech from 'react-native-davoice/speech';
import { KeyWordRNBridgeInstance } from 'react-native-wakeword';
import {
  hasIOSMicPermissions,
  requestIOSMicPermissions,
  hasIOSSpeechRecognitionPermissions,
  requestIOSSpeechRecognitionPermissions,
} from 'react-native-wakeword';
import {
  AI_CHAT_MIN_REQUEST_GAP_MS,
  AI_CHAT_RATE_LIMIT_BACKOFF_MS,
  AI_CHAT_STRIP_WAKE_WORD_PREFIX,
  AIChatHistoryMessage,
  enqueueAIChatSpeechFromDelta as enqueueAIChatSpeechFromDeltaBase,
  finishAIChatSpeechFlow as finishAIChatSpeechFlowBase,
  GEMINI_ENABLE_STREAMING,
  GeminiChatMessage,
  generateGeminiReply,
  generateGeminiReplyStream,
  normalizeTextForSpeech,
  resetAIChatSession as resetAIChatSessionBase,
  speakNextAIChatSentence as speakNextAIChatSentenceBase,
  splitCompletedSentences,
} from './src/aichat';
import { setWakewordAudioRoutingConfig } from 'react-native-wakeword';
import { ConversationController, type ConversationDeps, type ConversationPhase } from './src/conversation/controller';
import {
  DEFAULT_CONVERSATION_SETTINGS,
  endOfSpeechMs,
  routingConfigForConversation,
  type ConversationSettings,
} from './src/conversation/settings';
import { loadConversationSettings, saveConversationSettings } from './src/conversation/store';
import { dropWakePhrase } from './src/conversation/wakePhrase';
import NotificationExplainerHost from './src/redesign/NotificationExplainer';
import {
  APP_LANGUAGES,
  AppLanguage,
  ORIGINAL_TTS_VOICES,
  AppModeChoice,
  SV_ONBOARDING_SAMPLE_COUNT,
  SVPromptChoice,
  TTSVoiceChoice,
} from './src/appflow';
import { cloneGreeting } from './src/cloneGreeting';
import { LocalLLMProvider } from './src/aichat/provider';
import {
  clonedVoicesPath,
  DEFAULT_VOICE_VOLUME_PERCENT,
  MAX_RECORDING_SECONDS,
  MAX_VOICE_VOLUME_PERCENT,
  MIN_VOICE_VOLUME_PERCENT,
  VOICE_VOLUME_STEP,
  RECOMMENDED_RECORDING_SECONDS,
  voiceCloneReadingText,
  cancelVoiceRecording,
  createClonedVoice,
  deleteClonedVoice,
  getVoiceRecordingStatus,
  loadClonedVoices,
  pickVoiceAudioFile,
  startVoiceRecording,
  stopVoiceRecording,
  voiceNameProblem,
} from './src/tts/voiceClone';
import type { VoiceCloneResult } from 'react-native-davoice/speech';
import ModelPicker from './src/local_llm/ModelPicker';
import { getLocalConfidence, getSelectedModel, listModels, setLocalConfidence, setLocalDemo } from './src/local_llm/ModelRegistry';
import { currentLocalDemo } from './src/local_llm/demo';
import type { LocalDemo } from './src/local_llm/demo';
import { resetLocalAgent } from './src/agent/LocalAgent';
import { DID_NOT_CATCH, fixMisheardCommand, isBareDone, isNoiseFragment } from './src/aichat/fragments';
import { setAIChatSentenceRewriter } from './src/aichat';
import { deleteUnusedModelFiles } from './src/local_llm/ModelManager';
import { LOCAL_LLM_CAR_TOOLS, LOCAL_LLM_LAYER2, LOCAL_LLM_LAYER2_MODEL } from './src/local_llm/constants';
import { DEFAULT_CONFIDENCE, type ConfidenceSettings, type TurnConfidence, type TurnOutcome } from './src/local_llm/confidence';
import ConfidenceControls from './src/redesign/ConfidenceControls';
import { beginCarTurn, carAck, carTurnActions, composeCarSpeech, pendingOfferCalls, spokenModelQuestion } from './src/car/speechComposer';
import { carTurnInput, noteCarReply, noteCarSpoken } from './src/car/followUp';
import { answerWeather, detectWeatherQuestion, weatherFiller, type WeatherAsk } from './src/car/weather';

/** How long a car request may take before the car says a short filler ("Checking this.", "Let me check.") (Otto's "Entendido."). */
const CAR_ACK_AFTER_MS = 1200;
/** The same words this soon after the microphone came back are dropped as the recognizer's repeat (ms). */
const SAME_WORDS_ECHO_MS = 1500;
import { basicMessage, basicReplyFix, isBasicLanguage, normalizeYesNo } from './src/car/basicLanguage';
import { REMOTE_ANSWERS_ONLINE } from './src/aichat/remote';
import { getActiveModelId, isModelReady } from './src/local_llm/LocalLLMLoader';
import { connectMcpServer } from 'react-native-davoice-llm';
import type { ToolDefinition } from 'react-native-davoice-llm';
import CarCard from './src/car/CarCard';
import LanguageHoodScreen from './src/redesign/LanguageHoodScreen';
// The languages the first screen offers (the car agent is tuned for both); any other: contact DaVoice (src/redesign/OtherLanguages.tsx).
const OFFERED_LANGUAGES: string[] = ['en', 'pt-BR'];
import InstallSpeedometerScreen from './src/redesign/InstallSpeedometerScreen';
import VoiceScreen from './src/redesign/VoiceScreen';
import VoiceCloneScreen from './src/redesign/VoiceCloneScreen';
import SpeakerScreen from './src/redesign/SpeakerScreen';
import SignatureScreen from './src/redesign/SignatureScreen';
import VoiceTestScreen from './src/redesign/VoiceTestScreen';
import { enrollmentSentences } from './src/speaker_verification/enrollmentSentences';
import WakeWordScreen from './src/redesign/WakeWordScreen';
import AgentLoadingScreen from './src/redesign/AgentLoadingScreen';
import CarAgentScreen from './src/redesign/CarAgentScreen';
import { WithSettingsGear } from './src/redesign/SettingsGear';
import { useSkin } from './src/redesign/theme';
import { loadSavedSkin } from './src/redesign/skinStore';
import StartupScreen from './src/redesign/StartupScreen';

/** How long the Purple Blue startup screen shows at least (ms). */
const STARTUP_SCREEN_MS = 2600;
/** ...and at most (ms), even if the emblem is slow to draw. */
const STARTUP_SCREEN_MAX_MS = 6000;
import { setSpeakerGate } from './src/speaker_verification/currentSpeaker';
import { CAR_TOOL_NAMES, carTools, carUserText, noteCarUserText } from './src/car/carTools';
import { getCarState } from './src/car/CarState';

/** Music or the radio is playing (not muted): "stop" means the music (src/car/followUp.ts). */
const carMusicOn = () => { const s = getCarState(); return (s.media !== null || s.radio !== null) && !s.muted; };
// MCP_SERVER_URL / MCP_SERVER_TOKEN for Local AI Chat, from the git-ignored
// local.config.ts (web search and USDA keys are read in src/agent/LocalAgent.ts).
import * as LocalConfig from './local.config';
import {
  initializeSpeechLibrary as initializeSpeechLibraryBase,
  promptForTTSModelChoice as promptForTTSModelChoiceBase,
  waitForIdle,
  withTimeout,
} from './src/initialization';
import { getAdjustedSpeed, mergeSmartKeepPunct, registerSpeechHandlers } from './src/stt';
import {
  runSpeakerVerificationStartupFlow,
} from './src/speaker_verification/onboarding';
import { getTTSVoiceConfig, playWakewordIntroSpeech, setTTSLanguage, SPEAKER } from './src/tts';
import { loadVoiceAbilities, STYLE_TAG_HINT, voiceStyleExamples } from './src/tts/voiceStyles';
import {
  cancelLanguagePackDownload,
  downloadLanguagePack,
  isDownloadableLanguage,
  isLanguagePackReady,
  languagePackSizeBytes,
  markLanguagePackWorking,
  refreshLanguagePackManifest,
  rollbackLanguagePack,
  updateLanguagePackInBackground,
  type LanguagePackProgress,
} from './src/tts/languagePacks';
import {
  attachKeywordListenerOnce,
  AudioPermissionComponent,
  captureWakewordDetection,
  cleanDetectedWakeWord,
  defaultAudioRoutingConfig,
  detachKeywordListener,
  formatWakeWord,
  initializeWakewordBootstrap,
  instanceConfigs,
  modelName,
  prepareWakewordSpeechSession,
  resumeWakewordDetection,
  shareWakewordRecordings,
} from './src/wakeword';

const DEFAULT_ENGLISH_TTS_VOICE: TTSVoiceChoice = 'Rich';
// Hanna, Viki, Elaine. Matthew
//const DEFAULT_ENGLISH_TTS_VOICE: TTSVoiceChoice = 'Elaine';
const DEFAULT_BRAZILIAN_TTS_VOICE: TTSVoiceChoice = 'Rich';
// Built-in voices are discovered from the loaded .dm through Speech.getAllVoices().

function defaultTTSVoiceForLanguage(language: AppLanguage): TTSVoiceChoice {
  // Danish / Swedish / Greek: the v1 model's own voice (no voice conversion: much faster).
  const originalVoice = ORIGINAL_TTS_VOICES[language];
  if (originalVoice) return originalVoice;
  return language === 'pt-BR' || language === 'pt-PT' ? DEFAULT_BRAZILIAN_TTS_VOICE : DEFAULT_ENGLISH_TTS_VOICE;
}

const SPEECH_INIT_TIMEOUT_MS = 120000;
// The speech recognizer's speaker-verification gate (react-native-davoice setSpeakerGateTiming; the wake word keeps its own).
// hangoverMs 400: the gate closes 0.4 s after the owner's last matching check (Android's default 1000 let a loud TV's words in right
// after the request, 2026-12-08 S20: "Can you open the doors The way to fight?"). decisionIntervalMs 0: check every frame (Android's
// default 500 opens the gate later, so a short "Hi" could be lost). Both are iOS's own defaults; pre-roll stays the library's.
const STT_SPEAKER_GATE_TIMING = { hangoverMs: 400, decisionIntervalMs: 0 };
// Id of the app's single enrolled speaker (live speaker-verification API).
const SV_SPEAKER_ID = 'user';
const TTS_INPUT_ACCESSORY_ID = 'ttsInputAccessory';
const FULL_AI_CHAT_STT_OPTIONS = {
  EXTRA_LANGUAGE_MODEL: 'LANGUAGE_MODEL_FREE_FORM',
  EXTRA_MAX_RESULTS: 5,
  EXTRA_PARTIAL_RESULTS: true,
  EXTRA_PREFER_OFFLINE: false,
  REQUEST_PERMISSIONS_AUTO: true,
};
// Same demo license used for keyword/speech elsewhere in this file — the
// LicenseManager secret/algorithm is identical across every DaVoice native
// library, so one license key validates for all of them (see the
// local-llm-scaffold memory notes).
const LOCAL_LLM_DEMO_LICENSE =
  'DV2.eyJ2IjoyLCJraWQiOiJrMSIsImlkIjoiNGFlZDhkOGIxMzQ4IiwiY3VzdCI6IkRhVm9pY2UgZGVtbyBhcHAgUmVhY3ROYXRpdmVfRGFWb2ljZS9leGFtcGxlX2Nhcl9hZ2VudCAoZXhhY3QgYXBwIGlkcyBvbmx5KSIsImlhdCI6MTc5NjE0NDQ4OTAwOSwiZXhwIjoxODMwMjk3NjAwMDAwLCJwcm9kIjpbIioiXSwicGxhdCI6WyJhbmRyb2lkIiwiaW9zIl0sImFwcHMiOnsiYW5kcm9pZCI6WyJpby5kYXZvaWNlLnZvaWNlMnZvaWNlLmNhcmFnZW50Il0sImlvcyI6WyJpby5kYXZvaWNlLnZvaWNlMnZvaWNlLmNhcmFnZW50IiwiaW8uZGF2b2ljZS52b2ljZTJ2b2ljZS5jYXJhZ2VudC5yZWxlYXNlIiwiaW8uZnJ5bWFub2Zlci5jb20iXX0sIm1vZGVscyI6WyJ0dHMvKiIsInd3LyoiXX0.Kf7Msc8s1x7QeNQZARP-CnuZmXQZl_O77levg3MbqtjV5Bebe7hVSiUz6nzXPydaSuqN1RmNc2RMXNQTYFbZpw';
let calledOnce = false;

function App(): React.JSX.Element {
  // The skin (src/redesign/theme.ts): every screen redraws when it changes; the saved one is read once at startup.
  const skin = useSkin();
  // Purple Blue opens with its startup screen (StartupScreen.tsx) over the app while it starts: until the saved skin is known
  // and for at least STARTUP_SCREEN_MS. Display only: the app starts underneath as before.
  const [startupShown, setStartupShown] = useState(true);
  const startupEmblemShown = useRef<() => void>(() => {});
  useEffect(() => {
    // the saved skin is known, the emblem is drawn and the minimum time is over (at most STARTUP_SCREEN_MAX_MS)
    const emblem = new Promise<void>((r) => (startupEmblemShown.current = r));
    const shown = Promise.all([loadSavedSkin(), emblem, new Promise((r) => setTimeout(r, STARTUP_SCREEN_MS))]);
    Promise.race([shown, new Promise((r) => setTimeout(r, STARTUP_SCREEN_MAX_MS))]).then(() => setStartupShown(false));
  }, []);
  // true: shared TTS2 model; false: per-speaker models, reloaded on voice changes.
  const useTTS2Only = useRef(false);
  const [isFlashing, setIsFlashing] = useState(false);
  const wakeWords = instanceConfigs.map((config) => formatWakeWord(config.modelName)).join(', ');

  // --- FIX: persist across renders ---
  const myInstanceRef = useRef<KeyWordRNBridgeInstance | null>(null);
  const listenerRef = useRef<any>(null);
  const svStopRef = useRef<null | (() => Promise<void>)>(null);
  const [showSVPrompt, setShowSVPrompt] = useState(false);
  const [svPromptHasSavedEnrollment, setSvPromptHasSavedEnrollment] = useState(false);
  // why the speaker screen is shown again (a voice signature that could not be recorded)
  const [svPromptNotice, setSvPromptNotice] = useState('');
  const [showSVStatusScreen, setShowSVStatusScreen] = useState(false);
  const [svStatusCanContinue, setSvStatusCanContinue] = useState(false);
  const [svStatusPhase, setSvStatusPhase] = useState<'idle' | 'onboarding' | 'verifying'>('idle');
  const [svOnboardingCollected, setSvOnboardingCollected] = useState(0);
  const [svOnboardingTarget, setSvOnboardingTarget] = useState(SV_ONBOARDING_SAMPLE_COUNT);
  const [showTTSModelPrompt, setShowTTSModelPrompt] = useState(false);
  const [showAppModePrompt, setShowAppModePrompt] = useState(false);
  const [svRunning, setSvRunning] = useState(false);
  const svChoiceResolverRef = useRef<null | ((choice: SVPromptChoice) => void)>(null);
  const svContinueResolverRef = useRef<null | (() => void)>(null);
  const ttsModelChoiceResolverRef = useRef<
    null | ((choice: { voice: TTSVoiceChoice }) => void)
  >(null);
  const appModeChoiceResolverRef = useRef<null | ((choice: AppModeChoice) => void)>(null);
  const [ttsVoiceChoice, setTtsVoiceChoice] = useState<TTSVoiceChoice>(DEFAULT_ENGLISH_TTS_VOICE);
  const [ttsVoiceOptions, setTtsVoiceOptions] = useState<TTSVoiceChoice[]>([]);
  // Emotion / style variants of each built-in voice (src/tts/voiceStyles.ts);
  // voices without any are not listed.
  const [voiceAbilities, setVoiceAbilities] = useState<Record<string, string[]>>({});
  const [showStyleExamples, setShowStyleExamples] = useState(false);
  const [playingStyleExample, setPlayingStyleExample] = useState<string | null>(null);
  // Voice cloning (src/tts/voiceClone.ts): the cloned voices found in
  // clonedVoicesPath(), and the "Clone a new Voice" screen.
  const [clonedVoices, setClonedVoices] = useState<string[]>([]);
  const clonedVoicesRef = useRef<string[]>([]);
  const [showVoiceCloneScreen, setShowVoiceCloneScreen] = useState(false);
  const [cloneName, setCloneName] = useState('');
  const [cloneSource, setCloneSource] = useState<'mic' | 'file'>('mic');
  // Voice volume in percent (100 = the recording's loudness), sent as volume = percent / 100.
  const [cloneVolumePercent, setCloneVolumePercent] = useState(DEFAULT_VOICE_VOLUME_PERCENT);
  const [cloneRecording, setCloneRecording] = useState(false);
  const [cloneRecordSeconds, setCloneRecordSeconds] = useState(0);
  const [cloneRecordPeak, setCloneRecordPeak] = useState(0);
  const [cloneAudio, setCloneAudio] = useState<{ path: string; label: string } | null>(null);
  const [cloneBusy, setCloneBusy] = useState(false);
  const [cloneError, setCloneError] = useState<string | null>(null);
  const [cloneResult, setCloneResult] = useState<VoiceCloneResult | null>(null);
  const cloneStatusTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [appModeChoice, setAppModeChoice] = useState<AppModeChoice>('local_ai_chat');
  const selectedTTSVoiceRef = useRef<TTSVoiceChoice>(DEFAULT_ENGLISH_TTS_VOICE);
  const selectedTTSModelRef = useRef(getTTSVoiceConfig(DEFAULT_ENGLISH_TTS_VOICE, useTTS2Only.current).model);
  const selectedAppModeRef = useRef<AppModeChoice>('local_ai_chat');
  const enrollmentJsonRef = useRef<string | null>(null);
  const enrollmentJsonPathRef = useRef<string | null>(null);
  const [lastSVScore, setLastSVScore] = useState<{ score: number; isMatch: boolean } | null>(null);
  const lastSVScoreTimeRef = useRef<number | null>(null);
  const [svElapsed, setSvElapsed] = useState<string>('N/A');
  const svElapsedIntervalRef = useRef<any>(null);
  const initStartedRef = useRef(false);
  const speechLibraryInitializedRef = useRef(false);
  const suppressAndroidPartialResultsRef = useRef(false);

  const sidRef = useRef<any>(null);
  const [didInitSID, setDidInitSID] = useState(false);

  const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

  const applyTTSTextPolicy = (text: string): string => {
    let ttsText = text.replace(/\bDaVoice's\b/g, 'the voice').replace(/\bDaVoice\b/g, 'The Voice');
    return ttsText;
  };

  const speakText = (text: string, speaker: number = SPEAKER, speed?: number) => {
    // [E2E] marker for latency measurement (wake word -> transcript -> reply -> speech): logcat ReactNativeJS timestamps.
    console.log(`[E2E] speak ${text.length} chars: ${text.slice(0, 60)}`);
    // interrupt mode: speech heard under the reply that only repeats these words is echo (src/conversation/bargeIn.ts)
    if (aiChatInFlightRef.current) spokenThisTurnRef.current += ` ${text}`;
    return Speech.speak(applyTTSTextPolicy(text), speaker, speed);
  };
  // Both Portuguese models (brv1 and Portugal) read "Rich" badly; say "Ritchie".
  const isPortuguese = () => appLanguageRef.current === 'pt-BR' || appLanguageRef.current === 'pt-PT';
  const spokenVoiceName = (voice: TTSVoiceChoice): string =>
    isPortuguese() && voice === 'Rich' ? 'Ritchie'
      : appLanguageRef.current === 'el' && voice === 'Eleni' ? 'Ελένη' : voice;

  // --- listener helpers (single-owner) ---
  const detachListener = async () => detachKeywordListener(listenerRef);

  const attachListenerOnce = async (
    instance: KeyWordRNBridgeInstance,
    callback: (phrase: string) => void
  ) => {
    return attachKeywordListenerOnce(listenerRef, instance, formatWakeWord, callback);
  };

  // // --- Speaker-ID flows (kept) ---
  // const initSpeakerIdWWD = async () => {
  //   try {
  //     const sidIdWWD = 'sidWWD';
  //     const sid = await createSpeakerIdInstance(sidIdWWD);
  //     await sid.createInstanceWWD();
  //     sidRef.current = sid;

  //     const hasDefault = await sid.initVerificationUsingCurrentConfig();
  //     if (!hasDefault) {
  //       setMessage('🎙️ Speaker setup: Please speak for ~3–5 seconds…');
  //       const ob = await sid.onboardFromMicrophoneWWD(3, 12000);
  //       setMessage(`✅ Enrolled (${ob.clusterSize} slices). Verifying…`);
  //       if (Platform.OS === 'android') await sleep(200);
  //     } else {
  //       setMessage('🔐 Found existing speaker profile. Verifying…');
  //     }

  //     const res = await sid.verifyFromMicrophoneWWD(6000);
  //     const ok = (res?.bestScore ?? 0) >= sidScoreAccept;
  //     console.log(`${ok ? '✅' : '❓'} Speaker score: ${res?.bestScore?.toFixed?.(3) ?? 'n/a'} (${res?.bestTargetLabel ?? 'n/a'})`);
  //     setMessage(`${ok ? '✅' : '❓'} Speaker score: ${res?.bestScore?.toFixed?.(3) ?? 'n/a'} (${res?.bestTargetLabel ?? 'n/a'})`);
  //   } catch (err) {
  //     console.error('[SpeakerId] init failed:', err);
  //     setMessage('⚠️ Speaker verification failed (see logs).');
  //   }
  // };

  // const initSpeakerId = async () => {
  //   try {
  //     const sid = await createSpeakerIdInstance(sidId);
  //     await sid.createInstance();
  //     sidRef.current = sid;

  //     const hasDefault = await sid.initVerificationUsingDefaults();

  //     if (!hasDefault) {
  //       setMessage('🎙️ Speaker setup: Please speak for ~3–5 seconds…');
  //       const ob = await sid.onboardFromMicrophone(12000);
  //       setMessage(`✅ Enrolled (${ob.clusterSize} slices). Verifying…`);
  //       if (Platform.OS === 'android') await sleep(200);
  //     } else {
  //       setMessage('🔐 Found existing speaker profile. Verifying…');
  //     }

  //     const res = await sid.verifyFromMicrophone(8000);
  //     const ok = (res?.bestScore ?? 0) >= sidScoreAccept;
  //     console.log(`${ok ? '✅' : '❓'} Speaker score: ${res?.bestScore?.toFixed?.(3) ?? 'n/a'} (${res?.bestTargetLabel ?? 'n/a'})`);
  //     setMessage(`${ok ? '✅' : '❓'} Speaker score: ${res?.bestScore?.toFixed?.(3) ?? 'n/a'} (${res?.bestTargetLabel ?? 'n/a'})`);
  //   } catch (err) {
  //     console.error('[SpeakerId] init failed:', err);
  //     setMessage('⚠️ Speaker verification failed (see logs).');
  //   }
  // };

  // The language, chosen first (null: the language screen is showing). It
  // picks the TTS model, the voice-cloning encoder and the STT locale, so the
  // permission request and the startup wait for it.
  const [appLanguage, setAppLanguage] = useState<AppLanguage | null>(null);
  const appLanguageRef = useRef<AppLanguage>('en');
  function chooseAppLanguage(language: AppLanguage) {
    appLanguageRef.current = language;
    setTTSLanguage(language);
    const defaultVoice = defaultTTSVoiceForLanguage(language);
    selectedTTSVoiceRef.current = defaultVoice;
    setTtsVoiceChoice(defaultVoice);
    selectedTTSModelRef.current = getTTSVoiceConfig(defaultVoice, useTTS2Only.current).model;
    setAppLanguage(language);
  }

  // Language packs (2026-11-12): only English and Brazilian Portuguese are bundled. Choosing another
  // language shows the download screen until its pack (TTS model + voice embedder) is on the device;
  // only then is the language selected and the app starts (src/tts/languagePacks.ts).
  const [languagePackDownload, setLanguagePackDownload] = useState<{
    language: AppLanguage;
    progress: LanguagePackProgress | null;
    error: string | null;
    installed?: boolean;
  } | null>(null);
  const languagePackDownloadRef = useRef<AppLanguage | null>(null);
  const [downloadedLanguagePacks, setDownloadedLanguagePacks] = useState<Partial<Record<AppLanguage, boolean>>>({});
  useEffect(() => {
    let alive = true;
    (async () => {
      // Remote voice manifest (signed; never code or the LLM): new voice files for downloaded languages without an app update.
      console.log('[languagePacks]', await refreshLanguagePackManifest());
      const ready: Partial<Record<AppLanguage, boolean>> = {};
      for (const { id } of APP_LANGUAGES) {
        if (isDownloadableLanguage(id)) ready[id] = await isLanguagePackReady(id).catch(() => false);
      }
      if (alive) setDownloadedLanguagePacks(ready);
    })();
    return () => {
      alive = false;
    };
  }, []);
  async function selectAppLanguage(language: AppLanguage) {
    if (!isDownloadableLanguage(language) || (await isLanguagePackReady(language).catch(() => false))) {
      chooseAppLanguage(language);
      // a newer voice version (remote manifest) downloads quietly for the next start; this session keeps the one it has
      if (isDownloadableLanguage(language)) updateLanguagePackInBackground(language);
      return;
    }
    startLanguagePackDownload(language);
  }
  function startLanguagePackDownload(language: AppLanguage) {
    languagePackDownloadRef.current = language;
    setLanguagePackDownload({ language, progress: null, error: null });
    const update = (patch: { progress?: LanguagePackProgress; error?: string; installed?: boolean }) =>
      setLanguagePackDownload((current) => (current && current.language === language ? { ...current, ...patch } : current));
    downloadLanguagePack(language, (progress) => update({ progress }))
      .then(() => {
        if (languagePackDownloadRef.current !== language) return; // the user went back meanwhile
        setDownloadedLanguagePacks((ready) => ({ ...ready, [language]: true }));
        const bytesTotal = languagePackSizeBytes(language);
        update({ installed: true, progress: { stage: 'download', bytesDone: bytesTotal, bytesTotal } });
        // The speedometer stays on 100 % "Installed" for a second, then the app moves on to the voices.
        setTimeout(() => finishLanguagePackInstall(language), 1000);
      })
      .catch((e) => update({ error: String(e?.message ?? e) }));
  }
  function finishLanguagePackInstall(language: AppLanguage) {
    if (languagePackDownloadRef.current !== language) return; // already continued, or the user went back
    languagePackDownloadRef.current = null;
    setLanguagePackDownload(null);
    chooseAppLanguage(language);
  }
  function leaveLanguagePackDownload() {
    const language = languagePackDownloadRef.current;
    languagePackDownloadRef.current = null;
    if (language) cancelLanguagePackDownload(language);
    setLanguagePackDownload(null);
  }

  // permissions + appstate
  const [isPermissionGranted, setIsPermissionGranted] = useState(false);
  useEffect(() => {
    if (!appLanguage) return;
    const handleAppStateChange = async (nextAppState: string) => {
      if (nextAppState === 'active') {
        try {
          if (Platform.OS === 'android') {
            const granted = await AudioPermissionComponent();
            setIsPermissionGranted(!!granted);
          } else {
            if (await hasIOSMicPermissions() != true) {
              // 0 = wait for the user's answer: a permission prompt never times out (2026-12-08)
              await requestIOSMicPermissions(0);
            }
            if (await hasIOSSpeechRecognitionPermissions() != true) {
              await requestIOSSpeechRecognitionPermissions(0);   // awaited, no timeout: the prompt waits for the user
            }
            // Keep iOS behavior unchanged by Android-first permission gating.
            setIsPermissionGranted(true);
          }
        } catch (error) {
          console.error('Error requesting permissions:', error);
          setIsPermissionGranted(Platform.OS !== 'android');
        }
      }
    };

    const appStateListener = AppState.addEventListener('change', handleAppStateChange);
    if (AppState.currentState === 'active') {
      handleAppStateChange('active' as any);
    }
    return () => {
      appStateListener.remove();
    };
  }, [appLanguage]);

  useEffect(() => {
    if (isPermissionGranted && !didInitSID) {
      // initSpeakerIdWWD();
      // initSpeakerId();
      setDidInitSID(true);
    }
  }, [isPermissionGranted]);

  // UI message + Speech state (kept)
  const [message, setMessage] = useState('Preparing voice demo...');
  const [isSpeechSessionActive, setIsSpeechSessionActive] = useState(false);
  const [currentSpeechSentence, setCurrentSpeechSentence] = useState('');
  const [isIntroSpeaking, setIsIntroSpeaking] = useState(false);
  const [introSpeakerName, setIntroSpeakerName] = useState<TTSVoiceChoice>(DEFAULT_ENGLISH_TTS_VOICE);
  const [introScript, setIntroScript] = useState('');
  const [isSpeakerIdentificationActive, setIsSpeakerIdentificationActive] = useState(false);
  const [isTTSTestMode, setIsTTSTestMode] = useState(false);
  const [isFullAIChatMode, setIsFullAIChatMode] = useState(false);
  const [ttsInputText, setTtsInputText] = useState('');
  const [isManualTTSSpeaking, setIsManualTTSSpeaking] = useState(false);
  const [isSTTOnlyMode, setIsSTTOnlyMode] = useState(false);
  const [isCombinedMode, setIsCombinedMode] = useState(false);
  const [lastSentSentence, setLastSentSentence] = useState('');
  const startupInProgressRef = useRef(true);
  const narrationActiveRef = useRef(false);
  const suppressNarrationWakewordStopRef = useRef(false);
  const narrationInterruptedRef = useRef(false);
  const creatingSpeakerSignatureRef = useRef(false);
  const narrationSpeechPendingRef = useRef(false);
  const narrationStopPromiseRef = useRef<Promise<void> | null>(null);
  // Car-agent example: no spoken narration; the app goes language -> voice -> speaker verification -> wake word -> car demo.
  const skipNarrationRef = useRef(true);
  const [skipNarration, setSkipNarration] = useState(true);
  const [aiChatLiveTranscript, setAiChatLiveTranscript] = useState('');
  const [aiChatTranscript, setAiChatTranscript] = useState('');
  const [aiChatResponse, setAiChatResponse] = useState('');
  const [aiChatStatus, setAiChatStatus] = useState('Waiting for your voice...');
  const [aiChatMessages, setAiChatMessages] = useState<AIChatHistoryMessage[]>([]);
  // The last request was speech not meant for the assistant (command scope IGNORE): no reply box for it.
  const [aiChatIgnored, setAiChatIgnored] = useState(false);
  const [isAIChatHistoryVisible, setIsAIChatHistoryVisible] = useState(false);
  const [isAIChatLoading, setIsAIChatLoading] = useState(false);
  const [isAIChatHelpVisible, setIsAIChatHelpVisible] = useState(false);
  const [isModelPickerVisible, setIsModelPickerVisible] = useState(false);
  // The car demo's "Local confidence" (core 2026-11-19; src/local_llm/confidence.ts): on / off, threshold 0..1 in 0.05 steps, fallback
  // clarify / remote / decline. Persisted; sent to the agent before the next turn (no model reload, no new session).
  const [localConfidence, setLocalConfidenceState] = useState<ConfidenceSettings>({ ...DEFAULT_CONFIDENCE });
  useEffect(() => {
    getLocalConfidence().then(setLocalConfidenceState).catch(() => undefined);
  }, []);
  const changeLocalConfidence = useCallback((next: ConfidenceSettings) => {
    setLocalConfidenceState(next);
    setLocalConfidence(next).catch(() => undefined);
  }, []);
  // The last request's outcome and the model's score for its action (core 2026-11-19), shown on the car screen.
  const [lastTurnInfo, setLastTurnInfo] = useState<{ outcome?: TurnOutcome; confidence?: TurnConfidence }>({});
  // Local AI Chat demo (2026-11-10): calories (Personal Agent) or car (Automotive Agent); each has its own pack, tools, card and model.
  const [localDemo, setLocalDemoState] = useState<LocalDemo>(currentLocalDemo());
  // The sentences the app composed for this request (src/car/speechComposer.ts): said as they are. Its "Done!" / "Pronto!" opener is a
  // sentence of its own and must not be taken for the model's bare "Done." (2026-11-21: it became "Sorry, I didn't catch that.").
  const appComposedSentencesRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    // Car-agent example: always the car demo (the Automotive Agent, its pack, tools and card).
    setLocalDemo('car').then(() => setLocalDemoState('car')).catch(() => undefined);
    // Car demo: the model's bare "Done." is never a confirmation (the app says what it did) -> "didn't catch that".
    setAIChatSentenceRewriter((sentence) =>
      appComposedSentencesRef.current.has(sentence.trim())
        ? sentence
        : selectedAppModeRef.current === 'local_ai_chat' && currentLocalDemo() === 'car' && isBareDone(sentence)
        ? DID_NOT_CATCH[appLanguageRef.current] ?? basicMessage(appLanguageRef.current ?? 'en', 'didNotCatch') ?? DID_NOT_CATCH.en
        // Basic language: a sentence the model said in Portuguese becomes "say it again?" in the user's language
        : (selectedAppModeRef.current === 'local_ai_chat' && currentLocalDemo() === 'car' && basicReplyFix(sentence, appLanguageRef.current ?? 'en'))
        // the model's "How many levels?" said as the real question (speech only; the history keeps the model's text)
        || (selectedAppModeRef.current === 'local_ai_chat' && currentLocalDemo() === 'car' && spokenModelQuestion(sentence, carUserText(), appLanguageRef.current ?? 'en'))
        || sentence,
    );
    return () => setAIChatSentenceRewriter(null);
  }, []);
  const [localModelName, setLocalModelName] = useState('');
  const [localModelStatus, setLocalModelStatus] = useState('');
  // Seconds in the current loading stage (download / load / warm-up), for the loading screen.
  const [loadingStageStartedAt, setLoadingStageStartedAt] = useState(0);
  const [loadingNow, setLoadingNow] = useState(0);
  const loadingStage = localModelStatus.startsWith('Downloading') ? 'download' : localModelStatus.startsWith('Warming') ? 'warmup'
    : localModelStatus.startsWith('Failed') ? 'failed' : localModelStatus === 'Ready' ? 'ready' : 'load';
  useEffect(() => {
    setLoadingStageStartedAt(Date.now());
  }, [loadingStage]);
  useEffect(() => {
    if (loadingStage === 'ready' || loadingStage === 'failed') return;
    const timer = setInterval(() => setLoadingNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [loadingStage]);
  // Latest status for async chat turns (the state value can be stale inside them).
  const localModelStatusRef = useRef('');
  localModelStatusRef.current = localModelStatus;
  const localModelWarmUpSeqRef = useRef(0);

  useEffect(() => {
    getSelectedModel()
      .then((model) => setLocalModelName(model.displayName))
      .catch(() => undefined);
  }, []);
  const [isTTSTestHelpVisible, setIsTTSTestHelpVisible] = useState(false);
  const [isAndroidKeyboardVisible, setIsAndroidKeyboardVisible] = useState(false);
  const [androidKeyboardHeight, setAndroidKeyboardHeight] = useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [latestWakewordRecordingPaths, setLatestWakewordRecordingPaths] = useState<string[]>([]);
  const lastPartialTimeRef = useRef(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechSessionUIAllowedRef = useRef(false);
  const isGoingBackRef = useRef(false);
  const modeAlreadyEnteredRef = useRef(false);
  let vadCBintervalID: any = null;
  const silenceThresholdMsRef = useRef(endOfSpeechMs(DEFAULT_CONVERSATION_SETTINGS));
  const lastTranscriptRef = useRef('');
  const lastProcessedRef = useRef('');
  const speechUiEpochRef = useRef(0);
  const aiChatInFlightRef = useRef(false);
  const aiChatAwaitingSpeechFinishRef = useRef(false);
  const aiChatRequestIdRef = useRef(0);
  const geminiConversationRef = useRef<GeminiChatMessage[]>([]);
  const localLLMProviderRef = useRef<LocalLLMProvider | null>(null);
  // The streamed reply's full text, shown once it has all been spoken.
  const aiChatFullReplyRef = useRef('');
  // Sentences handed to the speech library and not yet finished (it queues them).
  const aiChatSpeechChainRef = useRef<Promise<void>>(Promise.resolve());
  const aiChatSpeechPendingRef = useRef(0);
  const processAIChatTurnRef = useRef<((text: string) => Promise<void>) | null>(null);
  // --- Conversation mode (src/conversation; the settings sheet on the car screen): take turns or interrupt, wake word
  // or just talk, and each mode's timeouts. The controller owns the microphone between requests.
  const [conversationSettings, setConversationSettings] = useState<ConversationSettings>(DEFAULT_CONVERSATION_SETTINGS);
  const conversationSettingsRef = useRef<ConversationSettings>(DEFAULT_CONVERSATION_SETTINGS);
  const conversationSettingsLoadRef = useRef<Promise<ConversationSettings> | null>(null);
  if (!conversationSettingsLoadRef.current) conversationSettingsLoadRef.current = loadConversationSettings();
  const [conversationPhase, setConversationPhase] = useState<ConversationPhase>('off');
  // What the agent has said in the current request (speakText), for the interrupt mode's echo check.
  const spokenThisTurnRef = useRef('');
  // The controller is created once; its audio commands go to this render's functions.
  const conversationDepsRef = useRef<Omit<ConversationDeps, 'setTimer' | 'clearTimer' | 'log'> | null>(null);
  const conversationRef = useRef<ConversationController | null>(null);
  if (!conversationRef.current) {
    conversationRef.current = new ConversationController(
      {
        openMic: (ms, why) => conversationDepsRef.current?.openMic(ms, why),
        closeMic: (why) => conversationDepsRef.current?.closeMic(why),
        armWakeWord: (why) => conversationDepsRef.current?.armWakeWord(why),
        disarmWakeWord: (why) => conversationDepsRef.current?.disarmWakeWord(why),
        stopReply: (why) => conversationDepsRef.current?.stopReply(why),
        onPhase: (phase) => conversationDepsRef.current?.onPhase?.(phase),
        log: (message) => console.log(message),
      },
      DEFAULT_CONVERSATION_SETTINGS,
    );
  }
  const conversation = conversationRef.current;
  // DEV ONLY (2026-11-12, S20 tests without someone saying the wake word): the wake-word callback, run by a __DEV__ button.
  const devWakeWordRef = useRef<(() => Promise<void>) | null>(null);   // DEV in-app script (runDevInAppScript)
  const getLocalLLMProvider = (): LocalLLMProvider => {
    if (!localLLMProviderRef.current) {
      // The agent (web search, fillers, the calorie tracker's tools) is set
      // up in src/agent/LocalAgent.ts.
      localLLMProviderRef.current = new LocalLLMProvider('demo_user', LOCAL_LLM_DEMO_LICENSE);
    }
    return localLLMProviderRef.current;
  };

  // While the user is still talking, feed each partial transcript to the
  // local model's prefill, so when the silence timeout sends the turn only
  // the last few words remain to be processed. Runs in parallel with speech
  // recognition; the native side keeps only the newest request.
  useEffect(() => {
    if (!isFullAIChatMode || selectedAppModeRef.current !== 'local_ai_chat') return;
    if (aiChatInFlightRef.current) return;
    // the wake phrase pre-fetched in front of the request never reaches the model (src/conversation/wakePhrase.ts)
    const wakePrefix = pendingWakeWordPrefixRef.current;
    const partial = (wakePrefix ? dropWakePhrase(aiChatLiveTranscript, wakePrefix) : aiChatLiveTranscript).trim();
    if (!partial) return;
    void getLocalLLMProvider().prefillForTurn(aiChatMessages, partial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiChatLiveTranscript]);
  const lastAIChatSubmitAtRef = useRef(0);
  /** When the microphone came back after the last reply (the same words right after it are the recognizer repeating itself). */
  const micReopenedAtRef = useRef(0);
  const aiChatBlockedUntilRef = useRef(0);
  const lastAIChatSubmittedTextRef = useRef('');
  const geminiNetworkRequestCountRef = useRef(0);
  const pendingWakeWordPrefixRef = useRef<string | null>(null);
  const aiChatStreamingSupportedRef = useRef(true);
  const aiChatSpeechQueueRef = useRef<string[]>([]);
  const aiChatPendingSentenceBufferRef = useRef('');
  const aiChatStreamingActiveRef = useRef(false);
  const aiChatStreamGenerationDoneRef = useRef(false);
  const aiChatStreamSpeakingRef = useRef(false);
  const voiceDemoBootstrapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const SILENCE_TIMEOUT = 2000;
  function beginSpeechUiEpoch(): number {
    speechUiEpochRef.current += 1;
    return speechUiEpochRef.current;
  }

  function isSpeechUiEpochCurrent(epoch: number): boolean {
    return speechUiEpochRef.current === epoch;
  }

  function setCurrentSpeechSentenceGuarded(epoch: number, value: string) {
    if (!isSpeechUiEpochCurrent(epoch)) return;
    setCurrentSpeechSentence(value);
  }

  function setMessageGuarded(epoch: number, value: string) {
    if (!isSpeechUiEpochCurrent(epoch)) return;
    setMessage(value);
  }

  function setIntroSpeakingGuarded(epoch: number, value: boolean) {
    if (!isSpeechUiEpochCurrent(epoch)) return;
    setIsIntroSpeaking(value);
  }

  function resetSpeechTranscriptState() {
    lastTranscriptRef.current = '';
    lastProcessedRef.current = '';
  }

  function clearSpeechSentenceUI(epoch?: number) {
    if (epoch != null && !isSpeechUiEpochCurrent(epoch)) return;
    setCurrentSpeechSentence('');
  }

  function setSpeechSessionUIActive(active: boolean) {
    speechSessionUIAllowedRef.current = active;
    setIsSpeechSessionActive(active);
  }

  async function stopFullAIChatMicrophone() {
    if (Platform.OS === 'android') {
      try {
        await Speech.stop();
      } catch (error) {
        console.log('[AIChat] stop before chat turn failed (ignored):', error);
      }
      try {
        await Speech.cancel();
      } catch (error) {
        console.log('[AIChat] cancel before chat turn failed (ignored):', error);
      }
      return;
    }

    try {
      await Speech.pauseSpeechRecognition();
    } catch (error) {
      console.log('[AIChat] pauseSpeechRecognition before chat turn failed (ignored):', error);
    }
  }

  // preFetchMs: keep that much audio from before the recognizer opened (after a wake word). quiet: the agent is still
  // talking (interrupt mode), so the status line is left alone.
  async function restartFullAIChatMicrophone(reason: string, preFetchMs = 0, quiet = false) {
    if (Platform.OS !== 'android') {
      console.log(`[STT_UNPAUSE_TRACE] before Speech.unPauseSpeechRecognition(-1, ${preFetchMs}) in ${reason}`);
      await Speech.unPauseSpeechRecognition(-1, preFetchMs);
      console.log(`[STT_UNPAUSE_TRACE] after Speech.unPauseSpeechRecognition(-1) in ${reason}`);
      return;
    }

    setSpeechSessionUIActive(true);
    if (!quiet) {
      setAiChatStatus('Starting microphone...');
      setCurrentSpeechSentence('Starting microphone...');
    }
    suppressAndroidPartialResultsRef.current = true;
    resetSpeechTranscriptState();

    try {
      console.log(`[STT_UNPAUSE_TRACE] before Speech.unPauseSpeechRecognition(-1, ${preFetchMs}) in ${reason}`);
      await Speech.unPauseSpeechRecognition(-1, preFetchMs);
      console.log(`[STT_UNPAUSE_TRACE] after Speech.unPauseSpeechRecognition(-1) in ${reason}`);

      await sleep(300);
      const recognizing = await Speech.isRecognizing();
      console.log('[AIChat] microphone restart result', { reason, recognizing });
      if (!quiet) {
        setAiChatStatus('Listening...');
        setCurrentSpeechSentence('Listening...');
      }
    } catch (error) {
      console.log('[AIChat] failed to restart speech recognition:', { reason, error });
      setAiChatStatus('Microphone did not reopen. Please tap Back and try again.');
    } finally {
      setTimeout(() => {
        suppressAndroidPartialResultsRef.current = false;
      }, 400);
    }
  }

  // Interrupt mode, the stop word or a tap: the reply ends now. Its later sentences, its finish and its microphone
  // reopen are dropped (a new request id); the screen keeps what was said.
  function endReplyNow(why: string) {
    if (!aiChatInFlightRef.current && !aiChatAwaitingSpeechFinishRef.current) return;
    console.log(`[Conversation] reply stopped: ${why}`);
    aiChatRequestIdRef.current += 1;
    aiChatStreamingActiveRef.current = false;
    aiChatStreamGenerationDoneRef.current = false;
    aiChatStreamSpeakingRef.current = false;
    aiChatPendingSentenceBufferRef.current = '';
    aiChatSpeechQueueRef.current = [];
    aiChatSpeechPendingRef.current = 0;
    aiChatAwaitingSpeechFinishRef.current = false;
    aiChatInFlightRef.current = false;
    lastProcessedRef.current = '';
    setIsAIChatLoading(false);
    if (aiChatFullReplyRef.current) {
      setAiChatResponse(aiChatFullReplyRef.current);
      aiChatFullReplyRef.current = '';
    }
    setAiChatStatus('Stopped. Listening...');
  }

  conversationDepsRef.current = {
    openMic: async (preFetchMs, why) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      resetSpeechTranscriptState();
      await restartFullAIChatMicrophone(`conversation: ${why}`, preFetchMs, aiChatInFlightRef.current);
    },
    closeMic: async () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      resetSpeechTranscriptState();
      // A real pause (2026-11-22 phone: Speech.stop/cancel only ended the Android session, and the recognizer's own
      // restart reopened it 0.4 s later, so it heard "can you lock the car" while waiting for the wake word).
      try {
        await Speech.pauseSpeechRecognition();
      } catch (error) {
        console.log('[Conversation] pauseSpeechRecognition failed (ignored):', error);
      }
    },
    armWakeWord: async () => {
      await myInstanceRef.current?.unPauseDetection();
    },
    disarmWakeWord: async () => {
      await myInstanceRef.current?.pauseDetection(false);
    },
    stopReply: async (why) => {
      endReplyNow(why);
      try {
        await Speech.stopSpeaking();
      } catch (error) {
        console.log('[Conversation] stopSpeaking failed (ignored):', error);
      }
    },
    onPhase: (phase) => {
      setConversationPhase(phase);
      if (phase === 'asleep') {
        setAiChatStatus(conversationSettingsRef.current.wakeWord ? `Say “${wakeWords}” before each request.` : `Say “${wakeWords}” to continue.`);
        setAiChatLiveTranscript('');
      }
    },
  };

  // A request ended: the conversation mode decides what's next (listen again, or back to the wake word).
  const reopenAfterReply = async () => {
    micReopenedAtRef.current = Date.now();
    const c = conversationRef.current!;
    if (c.phase === 'off') {
      await restartFullAIChatMicrophone('reply finished (outside the conversation)');
      return;
    }
    c.replyFinished(spokenThisTurnRef.current);
    await c.idle();
  };

  // New conversation settings: the end-of-speech silence, the controller's timeouts and, when interrupting is turned
  // on or off, echo cancellation (the iOS routing JSON for STT, TTS and the wake word; Android's AEC switch).
  const applyConversationAudio = async (settings: ConversationSettings) => {
    const routing = routingConfigForConversation(defaultAudioRoutingConfig, settings);
    try {
      await setWakewordAudioRoutingConfig(routing as any);
    } catch (error) {
      console.log('[Conversation] setWakewordAudioRoutingConfig failed (ignored):', error);
    }
    try {
      await Speech.setAudioRoutingConfig(routing as any);
    } catch (error) {
      console.log('[Conversation] Speech.setAudioRoutingConfig failed (ignored):', error);
    }
    if (Platform.OS === 'android') {
      try {
        await Speech.setAECEnabled(settings.interrupt);
      } catch (error) {
        console.log('[Conversation] setAECEnabled failed (ignored):', error);
      }
    }
  };
  const applyConversationSettings = (next: ConversationSettings, opts: { save: boolean; audio: boolean }) => {
    const previous = conversationSettingsRef.current;
    conversationSettingsRef.current = next;
    setConversationSettings(next);
    silenceThresholdMsRef.current = endOfSpeechMs(next);
    conversationRef.current?.update(next);
    console.log('[Conversation] settings', JSON.stringify(next));
    if (opts.audio && previous.interrupt !== next.interrupt) void applyConversationAudio(next);
    if (opts.save) void saveConversationSettings(next);
  };
  useEffect(() => {
    // the saved settings; the audio routing is set from them at start-up (initializeWakewordBootstrap)
    void conversationSettingsLoadRef.current?.then((saved) => applyConversationSettings(saved, { save: false, audio: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finishAIChatSpeechFlow = async () => {
    // Everything was spoken: show the reply with its original formatting.
    if (aiChatFullReplyRef.current) {
      setAiChatResponse(aiChatFullReplyRef.current);
      aiChatFullReplyRef.current = '';
    }
    if (Platform.OS === 'android') {
      aiChatStreamingActiveRef.current = false;
      aiChatStreamGenerationDoneRef.current = false;
      aiChatStreamSpeakingRef.current = false;
      aiChatPendingSentenceBufferRef.current = '';
      aiChatSpeechQueueRef.current = [];
      aiChatAwaitingSpeechFinishRef.current = false;
      lastProcessedRef.current = '';
      aiChatInFlightRef.current = false;
      setIsAIChatLoading(false);
      resetSpeechTranscriptState();
      await reopenAfterReply();
    } else {
      return finishAIChatSpeechFlowBase({
        Speech,
        aiChatStreamingActiveRef,
        aiChatStreamGenerationDoneRef,
        aiChatStreamSpeakingRef,
        aiChatPendingSentenceBufferRef,
        aiChatSpeechQueueRef,
        aiChatAwaitingSpeechFinishRef,
        lastProcessedRef,
        aiChatInFlightRef,
        setIsAIChatLoading,
        resetSpeechTranscriptState,
        setAiChatStatus,
        reopenMicrophone: reopenAfterReply,
      });
    }
  };

  const speakNextAIChatSentence = async () =>
    speakNextAIChatSentenceBase({
      Speech,
      speakText,
      aiChatStreamSpeakingRef,
      aiChatSpeechQueueRef,
      setCurrentSpeechSentence,
      setAiChatStatus,
      getSelectedSpeakerSpeed,
      aiChatStreamGenerationDoneRef,
      aiChatPendingSentenceBufferRef,
      SPEAKER,
      finishAIChatSpeechFlow,
      // The reply on screen grows a sentence at a time as each one goes to TTS.
      revealSpokenText: (sentence: string) =>
        setAiChatResponse((shown) => (shown ? `${shown} ${sentence}` : sentence)),
      aiChatSpeechChainRef,
      aiChatSpeechPendingRef,
      aiChatRequestIdRef,
      speakerLabel: selectedAppModeRef.current === 'local_ai_chat' ? 'Local AI' : 'Gemini',
    });

  // Says a short phrase while the local AI waits on something online (a food
  // lookup, a remote MCP tool), queued like any reply sentence.
  const sayWhileWaitingOnline = (filler: string) => {
    aiChatSpeechQueueRef.current.push(filler);
    void speakNextAIChatSentence();
  };

  const enqueueAIChatSpeechFromDelta = async (deltaText: string, aggregateText: string) =>
    enqueueAIChatSpeechFromDeltaBase({
      deltaText,
      aggregateText,
      aiChatPendingSentenceBufferRef,
      aiChatSpeechQueueRef,
      speakNextAIChatSentence,
    });

  const resetAIChatSession = () =>
    resetAIChatSessionBase({
      geminiConversationRef,
      aiChatInFlightRef,
      aiChatAwaitingSpeechFinishRef,
      aiChatRequestIdRef,
      geminiNetworkRequestCountRef,
      lastAIChatSubmitAtRef,
      aiChatBlockedUntilRef,
      lastAIChatSubmittedTextRef,
      aiChatSpeechQueueRef,
      aiChatPendingSentenceBufferRef,
      aiChatStreamingActiveRef,
      aiChatStreamGenerationDoneRef,
      aiChatStreamSpeakingRef,
      setAiChatLiveTranscript,
      setAiChatTranscript,
      setAiChatResponse,
      setAiChatStatus,
      setAiChatMessages,
      setIsAIChatHistoryVisible,
      setIsAIChatLoading,
    });

  const buildFriendlyGeminiErrorMessage = (rawMessage: string) => {
    if (/quota|rate limit|429|too many requests/i.test(rawMessage)) {
      return 'This demo uses Google Gemini as its backend LLM. Gemini is currently experiencing rate limits or heavy demand, so it cannot answer right now. Please try again in about 30 seconds.';
    }

    if (/busy|overloaded|unavailable|timeout|temporar/i.test(rawMessage)) {
      return 'This demo uses Google Gemini as its backend LLM. Gemini is temporarily busy right now, so the demo could not get a reply. Please try again in a moment.';
    }

    return 'This demo uses Google Gemini as its backend LLM. Gemini is temporarily unavailable right now, so the demo could not get a reply. Please try again in a moment.';
  };

  async function initializeSpeechLibrary(enrollmentJsonPath?: string | null) {
    const language = appLanguageRef.current;
    const init = () => initializeSpeechLibraryBase(
      Speech,
      selectedTTSModelRef.current,
      enrollmentJsonPath,
      SV_SPEAKER_ID,
      APP_LANGUAGES.find((entry) => entry.id === language)?.sttLocale,
    );
    try {
      await init();
    } catch (error) {
      // A downloaded voice version that doesn't load (remote manifest update): back to the last working version, once.
      if (!isDownloadableLanguage(language) || !(await rollbackLanguagePack(language))) throw error;
      console.log(`[languagePacks] ${language}: the new voice files did not load, back to the last working version`, error);
      selectedTTSModelRef.current = getTTSVoiceConfig(selectedTTSVoiceRef.current, useTTS2Only.current).model;
      await init();
    }
    if (isDownloadableLanguage(language)) markLanguagePackWorking(language).catch(() => undefined);
    console.log('[STT_DIAG] initialized', { withSV: !!enrollmentJsonPath,
      native: await Speech.sttHealthSnapshot(), listeners: Speech.sttListenerDiag() });
    const availableVoices = await Speech.getAllVoices();
    const defaultVoice = defaultTTSVoiceForLanguage(appLanguageRef.current);
    const voices = availableVoices.length > 0 ? availableVoices : [defaultVoice];
    setTtsVoiceOptions(voices);
    const abilities = await loadVoiceAbilities(Speech, availableVoices);
    setVoiceAbilities(abilities);
    console.log('[TTS] voices with emotions / styles:', abilities);
    if (!voices.includes(selectedTTSVoiceRef.current)) {
      const fallbackVoice = voices.includes(defaultVoice) ? defaultVoice : voices[0];
      selectedTTSVoiceRef.current = fallbackVoice;
      setTtsVoiceChoice(fallbackVoice);
    }
    console.log('[TTS] available voices:', voices);
    // Cloned voices: a (re)load forgets the folder, so set it again.
    updateClonedVoices(await loadClonedVoices());
    await applySelectedTTSVoice();
    Speech.onFinishedSpeaking = async () => {
      console.log('onFinishedSpeaking(): ✅ Finished speaking (last WAV done).');
      // Streamed replies finish when every queued sentence has been spoken
      // (speakNextAIChatSentence tracks them).
      if (aiChatStreamingActiveRef.current) return;
      if (aiChatAwaitingSpeechFinishRef.current) {
        aiChatAwaitingSpeechFinishRef.current = false;
        await finishAIChatSpeechFlow();
      }
    };
    await Speech.pauseSpeechRecognition();
  }

  function updateClonedVoices(names: string[]) {
    clonedVoicesRef.current = names;
    setClonedVoices(names);
  }

  async function applySelectedTTSVoice() {
    if (!getTTSVoiceConfig(selectedTTSVoiceRef.current, useTTS2Only.current).usesTTS2) return;
    const voice = selectedTTSVoiceRef.current;
    const result = await Speech.changeVoice(voice);
    if (result !== 0) {
      console.warn(`[TTS] Speech.changeVoice("${voice}") failed or is unsupported on this platform.`);
    }
  }

  // Plays an emotion / style example with its voice (the voice picked with
  // Continue is applied again afterwards).
  async function playStyleExample(voice: TTSVoiceChoice, text: string) {
    if (!speechLibraryInitializedRef.current) return;
    setPlayingStyleExample(text);
    try {
      await Speech.stopSpeaking();
      await Speech.changeVoice(voice);
      await speakText(text, SPEAKER, getTTSVoiceConfig(voice, useTTS2Only.current).speed);
    } catch (error) {
      console.warn('[TTS] style example failed:', error);
    } finally {
      setPlayingStyleExample((current) => (current === text ? null : current));
    }
  }

  // The expandable list of emotion / style examples of `voice`; tapping one
  // calls onPick with its text.
  function renderStyleExamples(voice: TTSVoiceChoice, onPick: (text: string) => void, pickHint: string) {
    const examples = voiceStyleExamples(voiceAbilities[voice] ?? [], appLanguageRef.current);
    if (examples.length === 0) return null;
    return (
      <View style={styles.styleExamplesBox}>
        <TouchableOpacity
          style={styles.styleExamplesHeader}
          activeOpacity={0.7}
          onPress={() => setShowStyleExamples((prev) => !prev)}>
          <Text style={styles.styleExamplesTitle}>
            {showStyleExamples ? '▾' : '▸'} {voice}'s emotions & styles ({examples.length})
          </Text>
          <Text style={styles.styleExamplesSubtitle}>{showStyleExamples ? pickHint : 'Tap to see examples'}</Text>
        </TouchableOpacity>
        {showStyleExamples ? (
          <>
            {examples.map((example) => (
              <TouchableOpacity
                key={example.ability}
                style={[styles.styleExampleButton, playingStyleExample === example.text && styles.ttsOptionButtonSelected]}
                activeOpacity={0.7}
                onPress={() => onPick(example.text)}>
                <Text style={styles.styleExampleLabel}>{example.label}</Text>
                <Text style={styles.styleExampleText}>{example.text}</Text>
              </TouchableOpacity>
            ))}
            <Text style={styles.cloneHint}>{STYLE_TAG_HINT[appLanguageRef.current]}</Text>
          </>
        ) : null}
      </View>
    );
  }

  // ---- Voice cloning screen ----
  const cloneRecordingRef = useRef(false);
  const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

  function openVoiceCloneScreen() {
    setCloneName('');
    setCloneSource('mic');
    setCloneVolumePercent(DEFAULT_VOICE_VOLUME_PERCENT);
    setCloneAudio(null);
    setCloneError(null);
    setCloneResult(null);
    setCloneRecordSeconds(0);
    setCloneRecordPeak(0);
    setShowVoiceCloneScreen(true);
  }

  async function closeVoiceCloneScreen() {
    if (cloneRecordingRef.current) await stopCloneRecording(true);
    setShowVoiceCloneScreen(false);
  }

  async function startCloneRecording() {
    if (cloneRecordingRef.current) return;
    setCloneError(null);
    setCloneResult(null);
    setCloneAudio(null);
    try {
      // The wake word releases the microphone while the sample is recorded
      // (speech recognition is already paused on this screen).
      await myInstanceRef.current?.pauseDetection(true);
      await startVoiceRecording();
      cloneRecordingRef.current = true;
      setCloneRecording(true);
      setCloneRecordSeconds(0);
      setCloneRecordPeak(0);
      cloneStatusTimerRef.current = setInterval(async () => {
        try {
          const status = await getVoiceRecordingStatus();
          setCloneRecordSeconds(status.seconds);
          setCloneRecordPeak(status.peak);
          if (status.seconds >= MAX_RECORDING_SECONDS) void stopCloneRecording(false);
        } catch {
          // the next tick tries again
        }
      }, 200);
    } catch (error) {
      await myInstanceRef.current?.unPauseDetection().catch(() => undefined);
      setCloneError(`Recording could not start: ${errorText(error)}`);
    }
  }

  async function stopCloneRecording(discard: boolean) {
    if (!cloneRecordingRef.current) return;
    cloneRecordingRef.current = false;
    if (cloneStatusTimerRef.current) {
      clearInterval(cloneStatusTimerRef.current);
      cloneStatusTimerRef.current = null;
    }
    setCloneRecording(false);
    try {
      if (discard) {
        await cancelVoiceRecording();
      } else {
        const recording = await stopVoiceRecording();
        setCloneAudio({ path: recording.path, label: `Microphone recording (${recording.seconds.toFixed(1)} s)` });
        if (recording.seconds < 4) {
          setCloneError(`The recording is very short. Record about ${RECOMMENDED_RECORDING_SECONDS} seconds for a good voice.`);
        }
      }
    } catch (error) {
      setCloneError(`Recording failed: ${errorText(error)}`);
    } finally {
      await myInstanceRef.current?.unPauseDetection().catch(() => undefined);
    }
  }

  async function pickCloneFile() {
    setCloneError(null);
    setCloneResult(null);
    try {
      const file = await pickVoiceAudioFile();
      if (file) setCloneAudio({ path: file.path, label: file.name });
    } catch (error) {
      setCloneError(`The file could not be opened: ${errorText(error)}`);
    }
  }

  async function createVoiceFromSample() {
    const problem = voiceNameProblem(cloneName, [...ttsVoiceOptions, ...clonedVoices]);
    if (problem) {
      setCloneError(problem);
      return;
    }
    if (!cloneAudio) {
      setCloneError(cloneSource === 'mic' ? 'Record your voice first.' : 'Choose an audio file first.');
      return;
    }
    setCloneBusy(true);
    setCloneError(null);
    setCloneResult(null);
    try {
      const result = await createClonedVoice(cloneAudio.path, cloneName, cloneVolumePercent / 100);
      setCloneResult(result);
      updateClonedVoices(await loadClonedVoices());
    } catch (error) {
      setCloneError(`The voice could not be created: ${errorText(error)}`);
    } finally {
      setCloneBusy(false);
    }
  }

  // A new volume needs a new voice: clear the result so "Create Voice" shows
  // again (the same name replaces the voice).
  function changeCloneVolume(delta: number) {
    setCloneVolumePercent((percent) =>
      Math.min(MAX_VOICE_VOLUME_PERCENT, Math.max(MIN_VOICE_VOLUME_PERCENT, percent + delta)));
    setCloneResult(null);
  }

  async function listenToClonedVoice() {
    if (!cloneResult) return;
    try {
      await Speech.changeVoice(cloneResult.voice);
      await speakText(
        cloneGreeting(appLanguageRef.current, cloneResult.voice),
        SPEAKER,
        getTTSVoiceConfig(cloneResult.voice, useTTS2Only.current).speed,
      );
    } catch (error) {
      setCloneError(`The voice could not be played: ${errorText(error)}`);
    }
  }

  async function playCloneSample() {
    if (!cloneAudio) return;
    try {
      // The whole sample, as recorded or uploaded.
      await Speech.playWav(cloneAudio.path, false);
    } catch (error) {
      setCloneError(`The recording could not be played: ${errorText(error)}`);
    }
  }

  function confirmDeleteClonedVoice(name: string) {
    Alert.alert('Delete Cloned Voice', `Delete the voice "${name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void removeClonedVoice(name) },
    ]);
  }

  async function removeClonedVoice(name: string) {
    try {
      updateClonedVoices(await deleteClonedVoice(name));
      // The loaded model's default voice (the Brazilian Portuguese model has its own voices).
      const defaultVoice = defaultTTSVoiceForLanguage(appLanguageRef.current);
      const fallbackVoice = ttsVoiceOptions.includes(defaultVoice) ? defaultVoice : ttsVoiceOptions[0] ?? defaultVoice;
      setTtsVoiceChoice((current) => (current === name ? fallbackVoice : current));
      if (selectedTTSVoiceRef.current === name) {
        // The narrator was using it: back to the default voice.
        selectedTTSVoiceRef.current = fallbackVoice;
        await applySelectedTTSVoice();
      }
    } catch (error) {
      Alert.alert('Delete Cloned Voice', `The voice could not be deleted: ${errorText(error)}`);
    }
  }

  function chooseClonedVoice() {
    if (!cloneResult) return;
    setTtsVoiceChoice(cloneResult.voice);
    setShowVoiceCloneScreen(false);
  }

  useEffect(() => () => {
    if (cloneStatusTimerRef.current) clearInterval(cloneStatusTimerRef.current);
    if (cloneRecordingRef.current) void cancelVoiceRecording();
  }, []);

  async function promptForTTSModelChoice() {
    const choice = await promptForTTSModelChoiceBase({
      setShowTTSModelPrompt,
      ttsModelChoiceResolverRef,
      setTtsVoiceChoice,
      waitForIdle,
    });
    const previousModel = selectedTTSModelRef.current;
    selectedTTSVoiceRef.current = choice.voice;
    selectedTTSModelRef.current = getTTSVoiceConfig(choice.voice, useTTS2Only.current).model;
    if (selectedTTSModelRef.current !== previousModel && speechLibraryInitializedRef.current) {
      // Finish replacing the model before the chosen speaker narrates the next step.
      await reloadSpeechLibraryForSelectedVoice(enrollmentJsonPathRef.current);
    } else if (speechLibraryInitializedRef.current) {
      await applySelectedTTSVoice();
    }
    return choice;
  }

  async function speakStartupNarration(
    lines: string[],
    { interruptOnWakeword = true }: { interruptOnWakeword?: boolean } = {},
  ) {
    narrationActiveRef.current = true;
    suppressNarrationWakewordStopRef.current = !interruptOnWakeword;
    narrationInterruptedRef.current = false;
    try {
      try {
        await Speech.pauseSpeechRecognition();
      } catch (e) {
        console.warn('pauseSpeechRecognition before startup narration failed (ignored):', e);
      }
      await applySelectedTTSVoice();
      if (!skipNarrationRef.current) {
        for (const line of lines) {
          if (skipNarrationRef.current || narrationInterruptedRef.current) break;
          setMessage(line);
          narrationSpeechPendingRef.current = true;
          try {
            await speakText(line, SPEAKER, getSelectedSpeakerSpeed());
          } catch (error) {
            if (!skipNarrationRef.current && !narrationInterruptedRef.current) throw error;
          } finally {
            // stopSpeaking releases the JS speak waiter before native stop completes.
            await narrationStopPromiseRef.current;
            narrationSpeechPendingRef.current = false;
          }
        }
      }
    } finally {
      // Consume queued playback-tail detections before allowing screen navigation.
      await sleep(500);
      narrationActiveRef.current = false;
      suppressNarrationWakewordStopRef.current = false;
    }
  }

  async function stopCurrentNarration() {
    if (narrationStopPromiseRef.current) {
      await narrationStopPromiseRef.current;
      return;
    }
    // Early Skip or a wake word while idle must not stop an initializing model.
    if (!narrationSpeechPendingRef.current) return;
    narrationInterruptedRef.current = true;
    const stopPromise = Promise.resolve().then(async () => {
      try {
        await Speech.stopSpeaking();
      } catch (error) {
        console.warn('[Narration] Failed to stop playback:', error);
      }
    });
    narrationStopPromiseRef.current = stopPromise;
    try {
      await stopPromise;
    } finally {
      if (narrationStopPromiseRef.current === stopPromise) {
        narrationStopPromiseRef.current = null;
      }
    }
  }

  async function handleSkipNarration() {
    if (skipNarrationRef.current) return;
    skipNarrationRef.current = true;
    setSkipNarration(true);
    await stopCurrentNarration();
  }

  // Live speaker verification: enroll (or clear) the speaker in the running wake
  // word and STT. No Speech.destroyAll()/initAll() and no stopKeywordDetection()
  // -- both libraries apply the change immediately.
  async function applySpeakerVerificationChoice(svChoice: SVPromptChoice) {
    const jsonPath = enrollmentJsonPathRef.current;
    const enable = svChoice !== 'skip' && typeof jsonPath === 'string' && jsonPath.length > 0;
    const inst = myInstanceRef.current;
    if (enable) {
      console.log('[SV] live addSpeaker', SV_SPEAKER_ID, jsonPath);
      if (inst) {
        const wakewordIds = await inst.addSpeaker(SV_SPEAKER_ID, jsonPath);
        console.log('[SV] wake word speakers:', wakewordIds);
      }
      const sttIds = await Speech.addSpeaker(SV_SPEAKER_ID, jsonPath);
      console.log('[SV] STT speakers:', sttIds);
      setSpeakerGate(true, SV_SPEAKER_ID); // unlock / open door: only this voice
    } else {
      // Skip: make sure no speaker from an earlier run stays enrolled.
      console.log('[SV] skipped; clearing speakers');
      if (inst) await inst.setSpeakers([]);
      await Speech.setSpeakers([]);
      setSpeakerGate(false, null);
    }
  }

  async function reloadSpeechLibraryForSelectedVoice(enrollmentJsonPath?: string | null) {
    const inst = myInstanceRef.current;
    if (inst) await inst.pauseDetection(false);

    try {
      suppressAndroidPartialResultsRef.current = true;
      setMessage('Loading selected preferences...');
      try {
        await Speech.stopSpeaking();
      } catch {}
      await Speech.destroyAll();
      await withTimeout(
        initializeSpeechLibrary(enrollmentJsonPath),
        SPEECH_INIT_TIMEOUT_MS,
        'Speech.initAll selected voice',
      );
    } finally {
      suppressAndroidPartialResultsRef.current = false;
      if (inst) await inst.unPauseDetection();
    }
  }

  const processAIChatTurn = async (rawText: string) => {
    const wakePrefix = pendingWakeWordPrefixRef.current;
    const hasWakePrefix = typeof wakePrefix === 'string' && wakePrefix.length > 0;
    // The wake-word mode (src/conversation): a transcript led by the wake phrase (pre-fetched audio) goes on without it. Also without
    // a wake-word event: an answer in the follow-up window can start with the wake phrase too (2026-12-09 phone: "Hey Dawn, Voice heat
    // the driver's seat to low?" after "Could you say it again?" went to the model whole).
    const dropWake = AI_CHAT_STRIP_WAKE_WORD_PREFIX || conversationSettingsRef.current.wakeWord;
    const sanitizedInput = dropWake ? dropWakePhrase(rawText, hasWakePrefix ? wakePrefix : wakeWords.split(', ')[0]) : rawText;
    if (dropWake && !sanitizedInput) return; // only the wake phrase so far: the next words complete the request
    pendingWakeWordPrefixRef.current = null;
    // "Said the temperature to 23" (speech recognition's "Set"): read as the command it is (src/aichat/fragments.ts)
    const userText = fixMisheardCommand(sanitizedInput.trim(), appLanguageRef.current ?? 'en');
    if (!userText || aiChatInFlightRef.current) return;

    const now = Date.now();
    // Gemini's rate-limit cooldown doesn't apply to the on-device model.
    if (selectedAppModeRef.current !== 'local_ai_chat' && now < aiChatBlockedUntilRef.current) {
      const waitSeconds = Math.ceil((aiChatBlockedUntilRef.current - now) / 1000);
      setAiChatStatus(
        `This demo uses Google Gemini as its backend LLM. Gemini is cooling down after rate limiting. Please try again in ${waitSeconds}s.`,
      );
      return;
    }

    // Gemini's request gap doesn't apply to the on-device model either (a quick "Yes" after a short reply was dropped).
    if (selectedAppModeRef.current !== 'local_ai_chat' && now - lastAIChatSubmitAtRef.current < AI_CHAT_MIN_REQUEST_GAP_MS) {
      const waitSeconds = Math.ceil(
        (AI_CHAT_MIN_REQUEST_GAP_MS - (now - lastAIChatSubmitAtRef.current)) / 1000,
      );
      console.log(`[AIChat] dropped (Gemini request gap, ${waitSeconds}s left): "${userText}"`);
      setAiChatStatus(`Waiting ${waitSeconds}s before the next Gemini request.`);
      return;
    }

    // The same words right after the microphone came back are the recognizer repeating the last request, not the driver: dropped.
    // Said again later, they are a new request (2026-11-25 iPhone: "Can you lock the sunroof?" said twice; the second was dropped
    // without a word because the old rule dropped the same words for 15 s).
    // (the words are sent after the end-of-speech silence, so that silence is part of the window)
    if (userText === lastAIChatSubmittedTextRef.current && now - micReopenedAtRef.current < silenceThresholdMsRef.current + SAME_WORDS_ECHO_MS) {
      console.log(`[AIChat] dropped (the same words ${now - micReopenedAtRef.current} ms after the reply): "${userText}"`);
      setAiChatStatus('Same transcript received again. Waiting for a new phrase.');
      return;
    }

    console.log('[AIChat] user transcript:', userText);
    aiChatInFlightRef.current = true;
    spokenThisTurnRef.current = '';
    conversation.turnStarted();
    lastAIChatSubmitAtRef.current = now;
    lastAIChatSubmittedTextRef.current = userText;
    lastProcessedRef.current = userText;
    const requestId = aiChatRequestIdRef.current + 1;
    aiChatRequestIdRef.current = requestId;
    setAiChatTranscript(userText);
    setAiChatLiveTranscript(userText);
    setAiChatStatus(
      selectedAppModeRef.current === 'local_ai_chat' ? 'Sending transcript to the local AI...' : 'Sending transcript to Gemini...',
    );
    setAiChatResponse('');
    setAiChatIgnored(false);
    aiChatFullReplyRef.current = '';
    aiChatSpeechChainRef.current = Promise.resolve();
    aiChatSpeechPendingRef.current = 0;
    setAiChatMessages((prev) => [
      ...prev,
      {
        id: `user-${requestId}`,
        role: 'user',
        text: userText,
      },
      {
        id: `model-${requestId}`,
        role: 'model',
        text: '',
      },
    ]);
    setIsAIChatLoading(true);

    try {
      await Speech.pauseSpeechRecognition();

      const useLocalLLM = selectedAppModeRef.current === 'local_ai_chat';

      let aiReply = '';
      // What the driver HEARS (and the car screen shows) when it differs from aiReply: several car actions in one request are said as one
      // natural sentence (src/car/speechComposer.ts). aiReply, the history the model sees, keeps the tools' own sentences.
      let spokenReply = '';
      // nextHistory only applies to the Gemini path below (the local LLM
      // keeps its own history via aiChatMessages).
      let shouldUseStreaming = false;
      let nextHistory: GeminiChatMessage[] | null = null;

      const localModel = useLocalLLM ? await getSelectedModel() : null;
      // The car demo: what goes to the agent for these words (src/car/followUp.ts: an answer to the agent's own question goes with the
      // request it answers, a yes to a pending offer), or the app's own short reply ("never mind" -> "Okay.").
      let carInput: { text: string } | { reply: string } | null = null;
      let weatherAsk: WeatherAsk | null = null;
      // "ja ja" / "sí sí" answering a Basic-language question is a yes, not noise
      if (useLocalLLM && isNoiseFragment(userText) && !(currentLocalDemo() === 'car' && normalizeYesNo(userText, appLanguageRef.current ?? 'en'))) {
        // STT noise ("The.", "But.", "Alma Alma."): not sent to the model (2026-11-10 phone).
        console.log(`[AIChat] noise fragment, asking to repeat: ${userText}`);
        aiReply = DID_NOT_CATCH[appLanguageRef.current] ?? basicMessage(appLanguageRef.current ?? 'en', 'didNotCatch') ?? DID_NOT_CATCH.en;
      } else if (
        useLocalLLM && currentLocalDemo() === 'car' &&
        'reply' in (carInput = carTurnInput(userText, appLanguageRef.current ?? 'en', pendingOfferCalls(), { musicOn: carMusicOn(), state: getCarState(), lastActed: carTurnActions().length > 0 }))
      ) {
        console.log(`[AIChat][CAR] the app's own reply: "${userText}" -> ${carInput.reply}`);
        aiReply = carInput.reply;
      } else if (
        useLocalLLM && currentLocalDemo() === 'car' &&
        (weatherAsk = detectWeatherQuestion(userText, appLanguageRef.current ?? 'en'))
      ) {
        // The weather (src/car/weather.ts): MET Norway, answered by the app; the model never sees it. A filler while it is fetched,
        // then the answer, through the same sentence queue as the model's replies.
        const language = appLanguageRef.current ?? 'en';
        console.log(`[AIChat][WEATHER] "${userText}" -> ${JSON.stringify(weatherAsk)}`);
        shouldUseStreaming = true;
        aiChatStreamingActiveRef.current = true;
        aiChatStreamGenerationDoneRef.current = false;
        aiChatStreamSpeakingRef.current = false;
        aiChatPendingSentenceBufferRef.current = '';
        aiChatSpeechQueueRef.current = [];
        sayWhileWaitingOnline(weatherFiller(language));
        aiReply = await answerWeather(weatherAsk, language, { destination: getCarState().destination });
        for (const sentence of aiReply.match(/[^.!?]+[.!?]+/g) ?? [aiReply]) aiChatSpeechQueueRef.current.push(sentence.trim());
      } else if (localModel && !isModelReady(localModel.id)) {
        // The model is still downloading or loading. Say so right away
        // instead of holding the turn (and the mic) until it is ready.
        const status = localModelStatusRef.current;
        const progress = /^Downloading (\d+)%/.exec(status);
        if (status.startsWith('Failed')) {
          warmUpLocalModel(aiChatMessages); // retry the download/load
          aiReply = `The on-device model, ${localModel.displayName}, failed to load, so I am trying again. Please ask me again in a moment.`;
        } else if (progress) {
          aiReply = `The on-device model, ${localModel.displayName}, is still downloading. It is ${progress[1]} percent done. Please ask me again when it is ready.`;
        } else {
          // No load running for it (2026-11-24 S20: a reload of the app's code cleared the loader's state while the screen still said
          // "Ready", and every request answered "still loading"): load it again.
          if (getActiveModelId() !== localModel.id) {
            console.log('[AIChat] model not loaded and no load running: loading it again');
            warmUpLocalModel(aiChatMessages);
          }
          aiReply = `The on-device model, ${localModel.displayName}, is still loading. Please ask me again in a moment.`;
        }
      } else if (useLocalLLM) {
        setAiChatStatus('Generating local AI reply...');
        // Downloads (if needed) + licenses + loads the on-device model, then
        // generates a reply. Any failure here — model not yet downloaded/
        // hosted, license rejected, engine not vendored — is caught below and
        // spoken aloud via TTS instead of silently failing.
        //
        // Streams tokens into the same sentence queue the Gemini streaming
        // path uses, so TTS starts on the first complete sentence instead of
        // waiting for the whole reply to be generated.
        shouldUseStreaming = true;
        aiChatStreamingActiveRef.current = true;
        aiChatStreamGenerationDoneRef.current = false;
        aiChatStreamSpeakingRef.current = false;
        aiChatPendingSentenceBufferRef.current = '';
        aiChatSpeechQueueRef.current = [];
        // The agent searches the web for time-sensitive questions ("who is
        // the president...") and looks up unknown foods online; meanwhile it
        // sends a short filler to say, so the wait isn't silent. Fillers
        // aren't part of the reply or the history.
        setLastTurnInfo({});
        // Basic language (src/car/basicLanguage.ts): a plain "ja" / "sí" / "oui" to the agent's question reaches the agent as "yes"
        const agentText = carInput && 'text' in carInput ? carInput.text : userText;
        if (agentText !== userText) console.log(`[AIChat][CAR] "${userText}" -> agent: "${agentText}"`);
        noteCarUserText(agentText);
        beginCarTurn();
        appComposedSentencesRef.current = new Set();
        let heldSpeech = '';
        const composeSpeech = currentLocalDemo() === 'car';
        // Like VW's Otto ("Entendido."): a request that takes a moment gets a short filler ("Checking this.", "Give me a second.") so the driver is not left in silence.
        // Nothing is said when anything else was said first (a reply, a filler) or the request ended (ignored speech ends at once).
        let acked = false;
        let saidFiller = false;
        const ackTimer = composeSpeech
          ? setTimeout(() => {
              if (aiChatRequestIdRef.current !== requestId || !aiChatInFlightRef.current || spokenReply.trim() || heldSpeech.trim() || saidFiller) return;
              const ack = carAck(appLanguageRef.current ?? 'en');
              if (!ack) return;
              acked = true;
              console.log(`[AIChat][SPEECH] acknowledgement: ${ack}`);
              sayWhileWaitingOnline(ack);
            }, CAR_ACK_AFTER_MS)
          : null;
        const turn = await getLocalLLMProvider().generateReplyStream(
          aiChatMessages,
          agentText,
          async (delta, done) => {
            if (done || !delta || aiChatRequestIdRef.current !== requestId) return;
            aiReply += delta;
            const aggregateText = aiReply;
            setAiChatStatus('Streaming local AI reply...');
            setAiChatMessages((prev) =>
              prev.map((message) =>
                message.id === `model-${requestId}` ? { ...message, text: aggregateText } : message
              )
            );
            // once a car action ran in this request, its sentences are held and said together at the end (actions run in milliseconds)
            if (composeSpeech && carTurnActions().length > 0) {
              heldSpeech += delta;
              return;
            }
            spokenReply += delta;
            await enqueueAIChatSpeechFromDelta(delta, spokenReply || aggregateText);
          },
          (event) => {
            if (aiChatRequestIdRef.current !== requestId) return;
            if (event.type === 'filler' && event.reason === 'remote' && !REMOTE_ANSWERS_ONLINE) {
              // No remote model set up: the reply itself says so; no "let me check" first.
            } else if (event.type === 'filler') {
              saidFiller = true;
              // Search fillers start the reply's speech queue; tool fillers
              // ("Sure, let me log that."), lookups and MCP tools are queued
              // like a sentence.
              if (event.reason === 'webSearch' || event.reason === 'webSearchFailed') {
                void enqueueAIChatSpeechFromDelta(event.text, event.text);
              } else {
                sayWhileWaitingOnline(event.text);
              }
            } else if (event.type === 'status' && event.status === 'searching') {
              setAiChatStatus('Searching the web...');
            } else if (event.type === 'status' && event.status === 'remote' && REMOTE_ANSWERS_ONLINE) {
              setAiChatStatus('Asking the online assistant...');
            } else if (event.type === 'webSearch') {
              setAiChatStatus(
                event.failed
                  ? 'Could not search online; answering from memory...'
                  : `Searched online (${event.source}); generating reply...`,
              );
            }
          },
        );
        if (ackTimer) clearTimeout(ackTimer);
        if (heldSpeech.trim()) {
          const composed = composeCarSpeech(heldSpeech, carTurnActions(), appLanguageRef.current ?? 'en', { acked, driving: getCarState().driving });
          if (composed !== heldSpeech.trim()) console.log(`[AIChat][SPEECH] "${heldSpeech.trim()}" -> "${composed}"`);
          // only what the composer added (a sentence the model itself said is checked as before)
          const held = new Set(splitCompletedSentences(`${heldSpeech.trim()} `).completed);
          appComposedSentencesRef.current = new Set(splitCompletedSentences(`${composed} `).completed.filter((s) => !held.has(s)));
          spokenReply += (spokenReply.trim() ? ' ' : '') + composed;
          await enqueueAIChatSpeechFromDelta(composed, spokenReply);
        }
        setLastTurnInfo({ ...(turn.outcome ? { outcome: turn.outcome } : {}), ...(turn.confidence ? { confidence: turn.confidence } : {}) });
        // a question in the reply ("Which window should I open?"): the next short answer goes with this request (src/car/followUp.ts)
        if (currentLocalDemo() === 'car') noteCarReply(agentText, aiReply, appLanguageRef.current ?? 'en');
        if (turn.scope?.outcome === 'ignore' && !aiReply.trim()) {
          // Command scope IGNORE (2026-11-15 brief): background talk, not for the assistant. No reply bubble, nothing said; the heard
          // text stays on screen (marked) but out of the history. The finally block below gives the microphone back.
          console.log(`[AIChat][LOCAL_LLM] ignored (${turn.scope.reason ?? 'background'}): "${userText}"`);
          aiChatStreamingActiveRef.current = false;
          aiChatStreamGenerationDoneRef.current = true;
          aiChatAwaitingSpeechFinishRef.current = false;
          setAiChatMessages((prev) =>
            prev
              .filter((message) => message.id !== `model-${requestId}`)
              .map((message) => (message.id === `user-${requestId}` ? { ...message, ignored: true } : message)),
          );
          setAiChatIgnored(true);
          setAiChatStatus('Not for me: ignored.');
          return;
        }
        if (turn.toolMessages.length > 0 || turn.operationTurns) {
          setAiChatMessages((prev) =>
            prev.map((message) =>
              message.id === `model-${requestId}`
                ? { ...message, toolMessages: turn.toolMessages, ...(turn.operationTurns ? { operationTurns: turn.operationTurns } : {}) }
                : message,
            ),
          );
        }
        console.log(`[AIChat][LOCAL_LLM] "${userText}"${turn.webSearch ? ` (searched ${turn.webSearch.source})` : ''}`);
        console.log('[AIChat][LOCAL_LLM][FULL_REPLY_BEGIN]');
        console.log(aiReply);
        console.log('[AIChat][LOCAL_LLM][FULL_REPLY_END]');
      } else {
        nextHistory = [
          ...geminiConversationRef.current,
          { role: 'user' as const, parts: [{ text: userText }] },
        ];
        const networkRequestId = geminiNetworkRequestCountRef.current + 1;
        geminiNetworkRequestCountRef.current = networkRequestId;
        console.log(
          `[AIChat] preparing Gemini request #${networkRequestId} for turn #${requestId}`,
          { userText }
        );

        shouldUseStreaming = GEMINI_ENABLE_STREAMING && aiChatStreamingSupportedRef.current;
        if (shouldUseStreaming) {
          aiChatStreamingActiveRef.current = true;
          aiChatStreamGenerationDoneRef.current = false;
          aiChatStreamSpeakingRef.current = false;
          aiChatPendingSentenceBufferRef.current = '';
          aiChatSpeechQueueRef.current = [];
          let streamDeliveredChunks = false;
          setAiChatStatus('Streaming Gemini reply...');

          const streamResult = await generateGeminiReplyStream(
            nextHistory,
            {
              requestId: networkRequestId,
              userText,
            },
            async (deltaText, aggregateText) => {
              if (aiChatRequestIdRef.current !== requestId) return;
              streamDeliveredChunks = true;
              setAiChatStatus('Streaming Gemini reply...');
              setAiChatMessages((prev) =>
                prev.map((message) =>
                  message.id === `model-${requestId}`
                    ? { ...message, text: aggregateText }
                    : message
                )
              );
              await enqueueAIChatSpeechFromDelta(deltaText, aggregateText);
            },
          );
          aiReply = streamResult.text;
          if (!streamResult.usedStreaming) {
            aiChatStreamingSupportedRef.current = false;
            aiChatStreamingActiveRef.current = false;
          }

          if (!streamDeliveredChunks && aiReply) {
            if (streamResult.usedStreaming) {
              await enqueueAIChatSpeechFromDelta(aiReply, aiReply);
              setAiChatMessages((prev) =>
                prev.map((message) =>
                  message.id === `model-${requestId}`
                    ? { ...message, text: aiReply }
                    : message
                )
              );
            }
          }
        } else {
          aiReply = await generateGeminiReply(nextHistory, {
            requestId: networkRequestId,
            userText,
          });
        }

        console.log(`[AIChat] Gemini reply #${networkRequestId}:`, aiReply);
        console.log('[AIChat][FULL_REPLY_BEGIN]');
        console.log(aiReply);
        console.log('[AIChat][FULL_REPLY_END]');
      }

      if (aiChatRequestIdRef.current !== requestId) return;

      if (nextHistory) {
        geminiConversationRef.current = [
          ...nextHistory,
          { role: 'model' as const, parts: [{ text: aiReply }] },
        ];
      }

      setAiChatMessages((prev) =>
        prev.map((message) =>
          message.id === `model-${requestId}`
            ? { ...message, text: aiReply }
            : message
        )
      );
      // what the driver hears now is what "Say that again" repeats (src/car/followUp.ts)
      if (useLocalLLM && currentLocalDemo() === 'car') noteCarSpoken(spokenReply.trim() || aiReply);

      if (shouldUseStreaming && aiChatStreamingActiveRef.current) {
        // Sentences appear as they are spoken; the full text when speech ends.
        aiChatFullReplyRef.current = spokenReply.trim() ? spokenReply : aiReply;
        aiChatStreamGenerationDoneRef.current = true;
        aiChatAwaitingSpeechFinishRef.current = true;
        conversation.replySpeaking();
        await speakNextAIChatSentence();
      } else {
        aiChatStreamingActiveRef.current = false;
        setAiChatResponse(aiReply);
        const replySpeakerLabel = useLocalLLM ? 'Local AI' : 'Gemini';
        setCurrentSpeechSentence(`${replySpeakerLabel}: ${aiReply}`);
        setAiChatStatus(`Speaking ${replySpeakerLabel} reply...`);
        aiChatAwaitingSpeechFinishRef.current = true;
        conversation.replySpeaking();
        await speakText(normalizeTextForSpeech(aiReply), SPEAKER, getSelectedSpeakerSpeed());
      }
    } catch (error) {
      const useLocalLLM = selectedAppModeRef.current === 'local_ai_chat';
      const message = String((error as any)?.message ?? error);
      // Local LLM errors (not-yet-hosted model, rejected license, engine not
      // vendored, etc.) are read aloud verbatim rather than run through
      // Gemini's quota/rate-limit-specific friendly-message mapping — the
      // user explicitly wants "if there is an error the TTS will say the
      // error" for this mode.
      const friendlyMessage = useLocalLLM
        ? `Local AI chat error: ${message}`
        : buildFriendlyGeminiErrorMessage(message);
      console.log(useLocalLLM ? '[AIChat] Local LLM error:' : '[AIChat] Gemini error:', message);
      aiChatStreamingActiveRef.current = false;
      aiChatStreamGenerationDoneRef.current = false;
      aiChatStreamSpeakingRef.current = false;
      aiChatAwaitingSpeechFinishRef.current = false;
      if (!useLocalLLM && /quota|rate limit|429|too many requests/i.test(message)) {
        aiChatBlockedUntilRef.current = Date.now() + AI_CHAT_RATE_LIMIT_BACKOFF_MS;
        setAiChatStatus('Gemini is rate limited right now. Please try again in about 30 seconds.');
      }
      setAiChatResponse(friendlyMessage);
      setAiChatMessages((prev) =>
        prev.map((msg) =>
          msg.id === `model-${requestId}`
            ? { ...msg, text: friendlyMessage }
            : msg
        )
      );
      const errorSpeakerLabel = useLocalLLM ? 'Local AI' : 'Gemini';
      setCurrentSpeechSentence(`${errorSpeakerLabel}: ${friendlyMessage}`);
      setAiChatStatus('Speaking demo status update...');
      aiChatAwaitingSpeechFinishRef.current = true;
      conversation.replySpeaking();
      try {
        await speakText(
          normalizeTextForSpeech(friendlyMessage),
          SPEAKER,
          getSelectedSpeakerSpeed(),
        );
      } catch (speechError) {
        console.log('[AIChat] failed to speak fallback message:', speechError);
        aiChatAwaitingSpeechFinishRef.current = false;
        await finishAIChatSpeechFlow();
      }
    } finally {
      if (aiChatRequestIdRef.current === requestId) {
        if (!aiChatAwaitingSpeechFinishRef.current && aiChatInFlightRef.current) {
          lastProcessedRef.current = '';
          aiChatInFlightRef.current = false;
          setIsAIChatLoading(false);
          await reopenAfterReply();
        }
      }
    }
  };

  const getSelectedSpeakerSpeed = (): number =>
    getTTSVoiceConfig(selectedTTSVoiceRef.current, useTTS2Only.current).speed;
  const isFirstKeywordCallbackRef = useRef(true);
  registerSpeechHandlers({
    Speech,
    speakText,
    suppressAndroidPartialResultsRef,
    showAppModePrompt,
    isTTSTestMode,
    isSpeakerVerificationActive: showSVPrompt || showSVStatusScreen || svStatusPhase !== 'idle',
    isAwaitingWakeWord: isFirstKeywordCallbackRef.current,
    isSpeechResultsAllowed: isCombinedMode || isSTTOnlyMode || isFullAIChatMode,
    isSTTOnlyMode,
    setLastSentSentence,
    aiChatInFlightRef,
    speechSessionUIAllowedRef,
    setIsSpeechSessionActive,
    lastTranscriptRef,
    lastPartialTimeRef,
    setCurrentSpeechSentence,
    setAiChatLiveTranscript,
    timeoutRef,
    isFullAIChatMode,
    lastProcessedRef,
    processAIChatTurn,
    beginSpeechUiEpoch,
    setCurrentSpeechSentenceGuarded,
    getSelectedSpeakerSpeed,
    SPEAKER,
    resetSpeechTranscriptState,
    sleep,
    clearSpeechSentenceUI,
    silenceThresholdMsRef,
    setAiChatTranscript,
    // interrupt mode: words the agent isn't saying stop the reply and start the user's next request
    onSpeechWhileBusy: (text: string) => {
      if (!conversation.heardWhileBusy(text, spokenThisTurnRef.current)) return false;
      endReplyNow('the user interrupted');
      return true;
    },
    onUserSpeech: () => conversation.userSpeech(),
    isConversationAsleep: () => conversation.phase === 'asleep',
  });
  let callbackTimes = 0;
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const onKeyboardShow = Keyboard.addListener('keyboardDidShow', (e) => {
      setAndroidKeyboardHeight(e.endCoordinates?.height ?? 0);
      setIsAndroidKeyboardVisible(true);
    });

    const onKeyboardHide = Keyboard.addListener('keyboardDidHide', () => {
      setIsAndroidKeyboardVisible(false);
      setAndroidKeyboardHeight(0);
    });

    return () => {
      onKeyboardShow.remove();
      onKeyboardHide.remove();
    };
  }, []);

  useEffect(() => {


    const keywordCallbackDuringSpeech = async (keywordIndex: any) => {
      console.log("keywordCallbackDuringSpeech: #callbacks == ", callbackTimes);
      callbackTimes += 1;
    }

    // --> WAKE WORD CALLBACK ENTRY !!!!
    // *** === keyword callback === ***
    //
    // THIS IS THE PLACE TO PLAY WITH ASR/STT and TTS
    //
    const keywordCallback = async (keywordIndex: any) => {
      if (creatingSpeakerSignatureRef.current) return;
      if (startupInProgressRef.current || narrationActiveRef.current) {
        // Before the wake-word test, detection only interrupts current narration.
        if (suppressNarrationWakewordStopRef.current) return;
        await stopCurrentNarration();
        return;
      }
      // In the conversation (src/conversation): the wake word wakes it from sleep or stops the agent.
      if (conversationRef.current?.active) {
        pendingWakeWordPrefixRef.current = cleanDetectedWakeWord(keywordIndex).cleanWakeWord;
        conversationRef.current.wakeWord();
        return;
      }
      const isFirstCall = isFirstKeywordCallbackRef.current;
      console.log(
        `[keywordCallback] ${isFirstCall ? 'first call' : 'subsequent call'}`,
        { keywordIndex }
      );
      if (isFirstCall) {
        isFirstKeywordCallbackRef.current = false;
      }

      const instance = myInstanceRef.current;
      if (!instance) return;

      // Stop or Pause keyword detection.
      const stopWakeWord = false;
      callbackTimes = 1;
      // 1) Remove listener first (prevents late events)
      /** *** NEW *** do not detachListener when not stopping wake word **/
      if (stopWakeWord)
        await detachListener();

      const { wavFilePath, recordedWavPaths } = await captureWakewordDetection({
        instance,
        stopWakeWord,
        sleep,
        setLatestWakewordRecordingPaths,
      });

      const { keywordText, cleanWakeWord } = cleanDetectedWakeWord(keywordIndex);
      pendingWakeWordPrefixRef.current = cleanWakeWord;
      setMessage(`Heard “${cleanWakeWord}”`);
      setIsFlashing(true);

      /***** SPEAKER VERIFICATION CODE ONLY *****/
      try {
        await prepareWakewordSpeechSession({
          isFirstCall,
          enrollmentJsonRef,
          setShowSVPrompt,
          setSvRunning,
          svElapsedIntervalRef,
          setAppModeChoice,
          setSpeechSessionUIActive,
          clearSpeechSentenceUI,
          Speech,
          setShowAppModePrompt,
          appModeChoiceResolverRef,
          selectedAppModeRef,
          waitForIdle,
          setCurrentSpeechSentence,
          setIsSpeakerIdentificationActive,
          speechLibraryInitializedRef,
        });

        //await Speech.initAll({ locale:'en-US', model: ttsModel });
        // Spanish:
        // Spain: es-ES
        // Mexico: es-MX
        // US Spanish: es-US
        // Argentina: es-AR
        // Colombia: es-CO

      } catch (err) {
        console.error('Failed with SV or Speech Recognition:', err);
      }

      // const runWakeWordWithSpeech = true;
      // if (runWakeWordWithSpeech) {
      //         // re-attach listener then start detection
      //   await attachListenerOnce(instance, keywordCallbackDuringSpeech);
      //   await instance.startKeywordDetection(instanceConfigs[0].threshold, true);
      // }

      /**** You can play what activated the wake word ****/
      // const wavPathsToPlay =
      //   recordedWavPaths.length > 0
      //     ? recordedWavPaths.filter(Boolean)
      //     : [wavFilePath].filter(Boolean);

      // for (const path of wavPathsToPlay) {
      //   const exists = await RNFS.exists(path);
      //   if (!exists) {
      //     console.log('Skipping missing wav path:', path);
      //     continue;
      //   }
      //   console.log('Speech.playWav ', path);
      //   await Speech.playWav(path, false);
      //   await sleep(1500);
      // }
      /**** END: You can play what activated the wake word ****/

      // await Speech.playWav(moonRocksSound, false);

      // onPress already entered the mode immediately (flash-free path) — skip intro speech
      // and auto-dispatch so we don't double-enter or interfere with the active mode's STT.
      if (modeAlreadyEnteredRef.current) {
        modeAlreadyEnteredRef.current = false;
        return;
      }

      if (selectedAppModeRef.current === 'full_ai_chat' || selectedAppModeRef.current === 'local_ai_chat') {
        setAiChatStatus('Preparing chat mode...');
        setAiChatTranscript('');
        setAiChatResponse('');
        await enterFullAIChatMode();
        return;
      }

      const selectedSpeakerName: TTSVoiceChoice = selectedTTSVoiceRef.current;
      await playWakewordIntroSpeech({
        Speech,
        speakText,
        beginSpeechUiEpoch,
        setMessageGuarded,
        setIntroSpeakerName,
        setIntroScript,
        setCurrentSpeechSentenceGuarded,
        setIntroSpeakingGuarded,
        selectedSpeakerName,
        getSelectedSpeakerSpeed,
        SPEAKER,
        waitForIdle,
        resetSpeechTranscriptState,
        sleep,
        clearSpeechSentenceUI,
      });

      // Auto-dispatch into the selected mode — only reached on subsequent wake word detections.
      const mode = selectedAppModeRef.current;
      if (mode === 'stt_only') { await enterSTTOnlyMode(); return; }
      if (mode === 'type_to_tts') { await enterTTSTestMode(); return; }
      await enterCombinedMode();

      /*
      setTimeout(async () => {
        await Speech.pauseSpeechRecognition();
         await speakText(introLine, SPEAKER, SPEAKER_SPEED);
        await Speech.unPauseSpeechRecognition(-1);
//      }, 45000);
      }, 20000);
      */

      // await Speech.speak("This is the first, \
      //   react native package with full voice support!");

      // setTimeout(async () => {
      //   await Speech.pauseSpeechRecognition();
      //   setTimeout(async () => {
      //     try {
      //       await tts.initTTS({model: 'model2.onnx'});
      //       await tts.speak("five dot twenty three");
      //       await Speech.playWav(moonRocksSound, false);
      //     }
      //     catch (error) {
      //       console.log("Speech.speak RAISE ERROR", error);
      //     }
      //   }, 300);
      // }, 30000);
      // setTimeout(async () => {
      //   await Speech.unPauseSpeechRecognition(1);
      // }, 100000);
      //  Restart detection after timeout

    };
    // Setup done: the car screen opens at once and waits for the wake word there (2026-12-08, user: no wake-word screen before the
    // conversation). The same path as the first wake word, without its recording or the "Heard" flash; the wake word is paused here
    // as that path pauses it, and the conversation arms it again (controller.enter, the wake-word mode).
    const openCarConversation = async () => {
      if (conversationRef.current?.active) return;
      const isFirstCall = isFirstKeywordCallbackRef.current;
      isFirstKeywordCallbackRef.current = false;
      pendingWakeWordPrefixRef.current = null;
      try {
        await myInstanceRef.current?.pauseDetection(false);
      } catch (error) {
        console.log('[CarScreen] pauseDetection before the car screen failed (ignored):', error);
      }
      try {
        await prepareWakewordSpeechSession({
          isFirstCall,
          enrollmentJsonRef,
          setShowSVPrompt,
          setSvRunning,
          svElapsedIntervalRef,
          setAppModeChoice,
          setSpeechSessionUIActive,
          clearSpeechSentenceUI,
          Speech,
          setShowAppModePrompt,
          appModeChoiceResolverRef,
          selectedAppModeRef,
          waitForIdle,
          setCurrentSpeechSentence,
          setIsSpeakerIdentificationActive,
          speechLibraryInitializedRef,
        });
      } catch (err) {
        console.error('[CarScreen] preparing the speech session failed:', err);
      }
      setAiChatStatus('Preparing chat mode...');
      setAiChatTranscript('');
      setAiChatResponse('');
      await enterFullAIChatMode();
    };
    devWakeWordRef.current = () => keywordCallback(modelName.replace(/\.(dm|onnx)$/, ''));   // the wake word screen's "Start without the wake word"

    const updateVoiceProps = async () => {
      const inst = myInstanceRef.current;
      if (!inst) return;
      try {
        const voiceProps = await inst.getVoiceProps();
        // use if needed
      } catch (error) {
        console.error('Error fetching voice properties:', error);
      }
    };

    // ************ INIT **************
    // --> STARTING POINT - INIT OF KEYWORD DETECTION !!!!
    const initializeKeywordDetection = async () => {
      let svChoice: SVPromptChoice = 'skip';

      try {
        if (Platform.OS === 'android') {
          if (voiceDemoBootstrapTimeoutRef.current) {
            clearTimeout(voiceDemoBootstrapTimeoutRef.current);
          }
          voiceDemoBootstrapTimeoutRef.current = setTimeout(() => {
            console.warn('[Demo] voice demo bootstrap is still running');
            setMessage('Still preparing the voice demo...');
          }, 60000);
        }

        const savedConversation = (await conversationSettingsLoadRef.current) ?? DEFAULT_CONVERSATION_SETTINGS;
        const { speechInitCompleted, failureReason } = await initializeWakewordBootstrap({
          PlatformOS: Platform.OS,
          // interrupt mode turns echo cancellation on (src/conversation/settings.ts)
          defaultAudioRoutingConfig: routingConfigForConversation(defaultAudioRoutingConfig, savedConversation),
          setMessage,
          keywordCallback,
          listenerRef,
          myInstanceRef,
          keywordLicense:
            'DV2.eyJ2IjoyLCJraWQiOiJrMSIsImlkIjoiNGFlZDhkOGIxMzQ4IiwiY3VzdCI6IkRhVm9pY2UgZGVtbyBhcHAgUmVhY3ROYXRpdmVfRGFWb2ljZS9leGFtcGxlX2Nhcl9hZ2VudCAoZXhhY3QgYXBwIGlkcyBvbmx5KSIsImlhdCI6MTc5NjE0NDQ4OTAwOSwiZXhwIjoxODMwMjk3NjAwMDAwLCJwcm9kIjpbIioiXSwicGxhdCI6WyJhbmRyb2lkIiwiaW9zIl0sImFwcHMiOnsiYW5kcm9pZCI6WyJpby5kYXZvaWNlLnZvaWNlMnZvaWNlLmNhcmFnZW50Il0sImlvcyI6WyJpby5kYXZvaWNlLnZvaWNlMnZvaWNlLmNhcmFnZW50IiwiaW8uZGF2b2ljZS52b2ljZTJ2b2ljZS5jYXJhZ2VudC5yZWxlYXNlIiwiaW8uZnJ5bWFub2Zlci5jb20iXX0sIm1vZGVscyI6WyJ0dHMvKiIsInd3LyoiXX0.Kf7Msc8s1x7QeNQZARP-CnuZmXQZl_O77levg3MbqtjV5Bebe7hVSiUz6nzXPydaSuqN1RmNc2RMXNQTYFbZpw',
          speechLicense:
            'DV2.eyJ2IjoyLCJraWQiOiJrMSIsImlkIjoiNGFlZDhkOGIxMzQ4IiwiY3VzdCI6IkRhVm9pY2UgZGVtbyBhcHAgUmVhY3ROYXRpdmVfRGFWb2ljZS9leGFtcGxlX2Nhcl9hZ2VudCAoZXhhY3QgYXBwIGlkcyBvbmx5KSIsImlhdCI6MTc5NjE0NDQ4OTAwOSwiZXhwIjoxODMwMjk3NjAwMDAwLCJwcm9kIjpbIioiXSwicGxhdCI6WyJhbmRyb2lkIiwiaW9zIl0sImFwcHMiOnsiYW5kcm9pZCI6WyJpby5kYXZvaWNlLnZvaWNlMnZvaWNlLmNhcmFnZW50Il0sImlvcyI6WyJpby5kYXZvaWNlLnZvaWNlMnZvaWNlLmNhcmFnZW50IiwiaW8uZGF2b2ljZS52b2ljZTJ2b2ljZS5jYXJhZ2VudC5yZWxlYXNlIiwiaW8uZnJ5bWFub2Zlci5jb20iXX0sIm1vZGVscyI6WyJ0dHMvKiIsInd3LyoiXX0.Kf7Msc8s1x7QeNQZARP-CnuZmXQZl_O77levg3MbqtjV5Bebe7hVSiUz6nzXPydaSuqN1RmNc2RMXNQTYFbZpw',
          Speech,
          svChoice,
          enrollmentJsonPath: enrollmentJsonPathRef.current,
          sleep,
          initializeSpeechLibrary,
          speechInitTimeoutMs: SPEECH_INIT_TIMEOUT_MS,
          withTimeout,
          suppressAndroidPartialResultsRef,
          speechLibraryInitializedRef,
        });

        if (Platform.OS === 'android') {
          if (voiceDemoBootstrapTimeoutRef.current) {
            clearTimeout(voiceDemoBootstrapTimeoutRef.current);
            voiceDemoBootstrapTimeoutRef.current = null;
          }
        }

        if (!speechInitCompleted) {
          if (failureReason === 'invalid-license') {
            return;
          }
          setMessage('Speech setup failed. Restart the app to retry.');
          return;
        }

        try {
          const gate = await Speech.setSpeakerGateTiming(STT_SPEAKER_GATE_TIMING);
          console.log('[SV] STT speaker gate timing', JSON.stringify(gate));
        } catch (e) {
          console.warn('[SV] setSpeakerGateTiming failed (library defaults kept):', e);
        }

        // Bootstrap already resumed detection after loading the speech packages.
        // No narration in this example: speakStartupNarration([]) only pauses speech recognition and applies the selected voice.
        await speakStartupNarration([]);
        await promptForTTSModelChoice();
        await speakStartupNarration([]);

        // Pause STT before verification; wake-word detection stays active except
        // while a new speaker signature is being recorded.
        try {
          await Speech.pauseSpeechRecognition();
        } catch (e) {
          console.warn('pauseSpeechRecognition before speaker verification failed (ignored):', e);
        }

        const startupFlow = await runSpeakerVerificationStartupFlow({
          beforeEnrollment: async () => {
            creatingSpeakerSignatureRef.current = true;
            // Android: the wake word gives the microphone up while the signature is recorded (as for voice-clone recording); with
            // its own recorder still open the enrollment heard 3 speech frames in 8 s on the S20 (2026-11-22) and timed out
            await myInstanceRef.current?.pauseDetection(Platform.OS === 'android');
          },
          afterEnrollment: async () => {
            try {
              await myInstanceRef.current?.unPauseDetection();
            } finally {
              creatingSpeakerSignatureRef.current = false;
            }
          },
          setMessage,
          enrollmentJsonRef,
          enrollmentJsonPathRef,
          setSvPromptHasSavedEnrollment,
          setShowSVPrompt,
          svChoiceResolverRef,
          setShowSVStatusScreen,
          setSvStatusCanContinue,
          setSvOnboardingCollected,
          setSvOnboardingTarget,
          setSvStatusPhase,
          setLastSVScore,
          lastSVScoreTimeRef,
          setSvElapsed,
          svElapsedIntervalRef,
          setSvRunning,
          svStopRef,
          svContinueResolverRef,
          setSvPromptNotice,
        });
        svChoice = startupFlow.svChoice;

        // Enroll the speaker into the already-running wake word and STT (live API).
        try {
          await applySpeakerVerificationChoice(svChoice);
        } catch (e) {
          console.error('[SV] applying speaker verification failed:', e);
          setMessage('Speaker verification could not be enabled. Continuing without it.');
          svChoice = 'skip';
        }

        await speakStartupNarration([], { interruptOnWakeword: false });
        startupInProgressRef.current = false;
        await openCarConversation();

      } catch (error) {
        if (Platform.OS === 'android') {
          if (voiceDemoBootstrapTimeoutRef.current) {
            clearTimeout(voiceDemoBootstrapTimeoutRef.current);
            voiceDemoBootstrapTimeoutRef.current = null;
          }
          setMessage('Voice setup failed. Restart the app to retry.');
        }
        console.error('Error during keyword detection initialization:', error);
      }
    };

    if (initStartedRef.current) return;
    if (!appLanguage || !isPermissionGranted || !didInitSID) return;

    initStartedRef.current = true;
    if (!calledOnce) {
      calledOnce = true;
      if (Platform.OS === 'android') {
        setMessage('Preparing voice demo...');
      }
      console.log('Calling initializeKeywordDetection();');
      initializeKeywordDetection();
      console.log('After calling AudioPermissionComponent();');
    }

  }, [appLanguage, isPermissionGranted, didInitSID]);

  useEffect(() => {
    return () => {
      if (voiceDemoBootstrapTimeoutRef.current) {
        clearTimeout(voiceDemoBootstrapTimeoutRef.current);
        voiceDemoBootstrapTimeoutRef.current = null;
      }
    };
  }, []);

  const enterTTSTestMode = async () => {
    beginSpeechUiEpoch();
    resetSpeechTranscriptState();
    resetAIChatSession();
    clearSpeechSentenceUI();
    setSpeechSessionUIActive(false);
    setIsFullAIChatMode(false);
    setIsAIChatHistoryVisible(false);
    setIsSTTOnlyMode(false);
    setIsCombinedMode(false);
    setMessage('Type to TTS');
    setIsTTSTestMode(true);
  };

  const enterSTTOnlyMode = async () => {
    beginSpeechUiEpoch();
    resetSpeechTranscriptState();
    resetAIChatSession();
    clearSpeechSentenceUI();
    setLastSentSentence('');
    setSpeechSessionUIActive(true);
    setIsFullAIChatMode(false);
    setIsAIChatHistoryVisible(false);
    setIsTTSTestMode(false);
    setIsCombinedMode(false);
    setIsSTTOnlyMode(true);
    try {
      console.log('[STT_DIAG] STT-only resume requested');
      const result = await Speech.unPauseSpeechRecognition(-1);
      console.log('[STT_DIAG] STT-only resume', { result,
        native: await Speech.sttHealthSnapshot(), listeners: Speech.sttListenerDiag() });
    } catch (error) { console.error('[STT_DIAG] STT-only resume failed', error); }
  };

  const enterCombinedMode = async () => {
    beginSpeechUiEpoch();
    resetSpeechTranscriptState();
    resetAIChatSession();
    clearSpeechSentenceUI();
    setSpeechSessionUIActive(true);
    setIsFullAIChatMode(false);
    setIsAIChatHistoryVisible(false);
    setIsTTSTestMode(false);
    setIsSTTOnlyMode(false);
    setIsCombinedMode(true);
    try {
      console.log('[STT_DIAG] combined resume requested');
      const result = await Speech.unPauseSpeechRecognition(-1);
      console.log('[STT_DIAG] combined resume', { result,
        native: await Speech.sttHealthSnapshot(), listeners: Speech.sttListenerDiag() });
    } catch (error) { console.error('[STT_DIAG] combined resume failed', error); }
  };

  const goBackToModeSelection = async () => {
    if (isGoingBackRef.current) return;
    isGoingBackRef.current = true;
    try {
      conversation.leave();
      beginSpeechUiEpoch();
      resetSpeechTranscriptState();
      resetAIChatSession();
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      Keyboard.dismiss();
      clearSpeechSentenceUI();
      try { await Speech.stopSpeaking(); } catch {}
      setSpeechSessionUIActive(false);
      setIsSpeakerIdentificationActive(false);
      setIsIntroSpeaking(false);
      setIntroScript('');
      setIsManualTTSSpeaking(false);
      setIsFullAIChatMode(false);
      setIsAIChatHistoryVisible(false);
      setIsTTSTestMode(false);
      setIsSTTOnlyMode(false);
      setIsCombinedMode(false);
      setLastSentSentence('');
      setTtsInputText('');
      setAppModeChoice(selectedAppModeRef.current);
      // Car-agent example: back to the wake-word screen; the next wake word opens the car agent again (no mode menu).
      setMessage('Say the wake word to talk to the car agent.');
      try {
        await Speech.pauseSpeechRecognition();
      } catch {}
    } finally {
      isGoingBackRef.current = false;
    }
  };

  // Loads the selected on-device model in the background as soon as Local AI
  // Chat opens (or the model changes), never in the middle of a turn. Only
  // the latest warm-up updates the status, if the user switches models
  // quickly.
  // Optional remote MCP server (MCP_SERVER_URL / MCP_SERVER_TOKEN in the
  // git-ignored local.config.ts): its tools join the calorie tools. Connected
  // once, before the first warm-up, because the tool list is part of the
  // system prompt the engine caches. A failure only logs; the app tools work.
  const mcpToolsRef = useRef<Promise<ToolDefinition[]> | null>(null);
  const loadMcpTools = (): Promise<ToolDefinition[]> => {
    if (!mcpToolsRef.current) {
      const config = LocalConfig as { MCP_SERVER_URL?: string; MCP_SERVER_TOKEN?: string };
      const url = config.MCP_SERVER_URL?.trim();
      mcpToolsRef.current = !url
        ? Promise.resolve([])
        : connectMcpServer({
            url,
            headers: config.MCP_SERVER_TOKEN ? { Authorization: `Bearer ${config.MCP_SERVER_TOKEN}` } : undefined,
            timeoutMs: 8000,
          })
            .then((server) => {
              console.log(`[AIChat] MCP server connected (${server.client.protocolEra}): ${server.tools.map((t) => t.name).join(', ')}`);
              return server.tools;
            })
            .catch((error) => {
              console.log('[AIChat] MCP server unavailable:', String(error?.message ?? error));
              return [];
            });
    }
    return mcpToolsRef.current;
  };

  /** Switches the Local AI Chat demo: the agent is re-created with that demo's pack; with rewarm, the chat restarts on its model. */
  const switchLocalDemo = async (demo: LocalDemo, rewarm: boolean) => {
    setLocalDemoState(demo);
    if (demo === currentLocalDemo()) return;
    await setLocalDemo(demo);
    await resetLocalAgent();
    if (rewarm) {
      resetAIChatSession();
      warmUpLocalModel([]);
    }
  };

  const warmUpLocalModel = (history: AIChatHistoryMessage[] = []) => {
    const seq = ++localModelWarmUpSeqRef.current;
    const isLatest = () => seq === localModelWarmUpSeqRef.current;
    setLocalModelStatus('Loading...');
    loadMcpTools()
      .then(async (mcpTools) => {
        // The DaVoice Car's tools (on the phone) and the MCP server's (online: the
        // agent says a filler while they run).
        // The car tools in the wording the selected model was trained / benchmarked with (model.toolWording).
        // The car demo only: the calories demo has no car tools (its skill is in its pack).
        const selected = await getSelectedModel();
        if (isLatest()) setLocalModelName(selected.displayName);
        const wording = selected.toolWording ?? 'v1';
        const demoTools = currentLocalDemo() === 'car' ? carTools(LOCAL_LLM_CAR_TOOLS, wording, selected.carToolsExtra ?? []) : [];
        await getLocalLLMProvider().setExternalTools([...demoTools, ...mcpTools], undefined, (tool) => !CAR_TOOL_NAMES.has(tool.name));
        return getLocalLLMProvider().warmUp(
          history,
          (fraction) => {
            if (isLatest()) setLocalModelStatus(`Downloading ${Math.round(fraction * 100)}%`);
          },
          // Loaded; answering once so the first turn has no delay ("Ready" after).
          () => {
            if (isLatest()) setLocalModelStatus('Warming up...');
          },
        );
      })
      .then(async (model) => {
        if (!isLatest()) return;
        setLocalModelName(model.displayName);
        setLocalModelStatus('Ready');
        // The layer 2 file is kept only while it is used (LOCAL_LLM_LAYER2 'device').
        const deleted = await deleteUnusedModelFiles([...(await listModels()), ...(LOCAL_LLM_LAYER2 === 'device' ? [LOCAL_LLM_LAYER2_MODEL] : [])]);
        if (deleted.length > 0) console.log('[AIChat] deleted unused model files:', deleted);
      })
      .catch((error) => {
        console.log('[AIChat] local model warm-up failed:', error);
        if (isLatest()) setLocalModelStatus(`Failed: ${String(error?.message ?? error)}`);
      });
  };

  const enterFullAIChatMode = async () => {
    if (selectedAppModeRef.current === 'local_ai_chat') {
      warmUpLocalModel();
    }
    beginSpeechUiEpoch();
    //resetSpeechTranscriptState();
    resetAIChatSession();
    // if (timeoutRef.current) {
    //   clearTimeout(timeoutRef.current);
    //   timeoutRef.current = null;
    // }
    clearSpeechSentenceUI();
    setSpeechSessionUIActive(Platform.OS === 'android' ? true : false);
    setShowAppModePrompt(false);
    setShowTTSModelPrompt(false);
    setShowSVPrompt(false);
    setShowSVStatusScreen(false);
    setIsIntroSpeaking(false);
    setIntroScript('');
    setIsTTSTestMode(false);
    setIsAIChatHistoryVisible(false);
    setIsFullAIChatMode(true);
    setMessage(
      selectedAppModeRef.current === 'local_ai_chat'
        ? 'Local AI Chat is active. Start speaking.'
        : 'Full AI Chat is active. Start speaking.',
    );

    // Wake word before each request: recognition stays paused and the conversation starts asleep (controller.enter); the wake
    // word that opened this screen is not a request.
    const waitForWakeWord = conversationSettingsRef.current.wakeWord;
    if (waitForWakeWord) {
      pendingWakeWordPrefixRef.current = null;
    } else if (Platform.OS === 'android') {
      // TEMPORARY AUDIO-SESSION TEST: keep wakeword active while STT starts.
      const inst = myInstanceRef.current;
      // if (inst) {
      //   await inst.pauseDetection(true);
      // }
      void inst;

      try {
        await Promise.race([
          waitForIdle(),
          sleep(250),
        ]);
        await restartFullAIChatMicrophone('enterFullAIChatMode', conversationEntryPreFetchMs());
      } catch (error) {
        console.log('[AIChat] failed to enter Full AI Chat mode:', error);
        setAiChatStatus('Microphone did not reopen. Please tap Back and try again.');
      }
    } else {
      setAiChatStatus('Listening...');
      setCurrentSpeechSentence('Listening...');
      try {
        await Speech.pauseSpeechRecognition();
      } catch (error) {
        console.log('[AIChat] failed to pause speech recognition before chat reset:', error);
      }
      // await Speech.speak("Hello, I am rich!", SPEAKER, getSelectedSpeakerSpeed());

      try {
        await waitForIdle();
        resetSpeechTranscriptState();
        console.log('[STT_UNPAUSE_TRACE] before Speech.unPauseSpeechRecognition(-1) in exitTTSTestMode');
        await Speech.unPauseSpeechRecognition(-1, conversationEntryPreFetchMs());
        console.log('[STT_UNPAUSE_TRACE] after Speech.unPauseSpeechRecognition(-1) in exitTTSTestMode');
        await sleep(300);
      } catch (error) {
        console.log('[AIChat] failed to unpause speech recognition:', error);
        setAiChatStatus('Microphone did not reopen. Please tap Back and try again.');
      }
    }
    // Android with echo cancellation for the interrupt mode (iOS has it in the routing JSON)
    if (Platform.OS === 'android' && conversationSettingsRef.current.interrupt) void applyConversationAudio(conversationSettingsRef.current);
    conversation.enter();
  };

  // Just talk: the recognizer opens with the car screen (the wake word mode opens it only on the next wake word).
  const conversationEntryPreFetchMs = () => 0;

  const leaveFullAIChatMode = async () => {
    await goBackToModeSelection();
  };

  const speakManualTTS = async () => {
    const text = ttsInputText.trim();
    if (!text || isManualTTSSpeaking) return;
    const speechUiEpoch = beginSpeechUiEpoch();
    setIsManualTTSSpeaking(true);
    setCurrentSpeechSentenceGuarded(speechUiEpoch, `Speaking now: ${text}`);
    try {
      await speakText(text, SPEAKER, getSelectedSpeakerSpeed());
      clearSpeechSentenceUI(speechUiEpoch);
    } finally {
      setIsManualTTSSpeaking(false);
    }
  };

  const clearManualTTSInput = () => {
    setTtsInputText('');
  };

  const speakFromKeyboardAccessory = async () => {
    await speakManualTTS();
    Keyboard.dismiss();
  };

  const shareLatestRecordings = async () =>
    shareWakewordRecordings({
      latestWakewordRecordingPaths,
      setIsMenuOpen,
    });

  const shouldShowFullAIChatScreen =
    isFullAIChatMode ||
    (
      (selectedAppModeRef.current === 'full_ai_chat' || selectedAppModeRef.current === 'local_ai_chat') &&
      !showAppModePrompt &&
      !showTTSModelPrompt &&
      !showSVPrompt &&
      !showSVStatusScreen &&
      !isTTSTestMode &&
      (isSpeechSessionActive || aiChatStatus !== 'Waiting for your voice...')
    );

  const { height: windowHeight } = useWindowDimensions();
  const topLayoutOffset = Math.round(windowHeight * 0.1);
  const logoTopOffset = 14 + topLayoutOffset;
  const contentTopPadding = 156 + topLayoutOffset;
  const menuTopOffset = 128 + topLayoutOffset;

  const renderScreenLogo = () => (
    <View pointerEvents="none" style={[styles.screenLogoWrap, { paddingTop: logoTopOffset }]}>
      <View style={styles.screenLogoBackdrop}>
        <View style={styles.screenLogoGlow} />
        <View style={styles.screenLogoPanel}>
          <Image
            source={require('./assets/images/logo.jpeg')}
            style={styles.screenLogo}
            resizeMode="contain"
          />
        </View>
        <View style={styles.screenLogoFade} />
      </View>
    </View>
  );

  const renderPromptScreen = (
    content: React.ReactNode,
    options?: {
      keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
    },
  ) => (
    <View style={styles.linearGradient}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />
      <ScrollView
        style={styles.screenScroll}
        contentContainerStyle={[styles.screenScrollContent, { paddingTop: contentTopPadding }]}
        keyboardShouldPersistTaps={options?.keyboardShouldPersistTaps}>
        {renderScreenLogo()}
        {content}
      </ScrollView>
    </View>
  );

  // Every screen below is drawn by renderScreen(); the settings gear floats over the setup screens (the car screen has its own).
  const renderScreen = (): React.JSX.Element => {
  // A language that isn't bundled: its download screen, until the language pack is on the device.
  if (!appLanguage && languagePackDownload) {
    const { language, progress, error, installed } = languagePackDownload;
    const label = APP_LANGUAGES.find((entry) => entry.id === language)?.label ?? language;
    const total = progress?.bytesTotal || languagePackSizeBytes(language);
    const done = Math.min(progress?.bytesDone ?? 0, total);
    const pct = total > 0 ? Math.floor((done / total) * 100) : 0;
    const mb = (bytes: number) => Math.round(bytes / 1e6);
    return (
      <InstallSpeedometerScreen
        name={label.split(' (')[0]}
        code={language.toUpperCase()}
        sizeMB={mb(total)}
        pct={pct}
        mbDone={mb(done)}
        mbTotal={mb(total)}
        stage={progress?.stage ?? null}
        installed={!!installed}
        error={error}
        onCancel={leaveLanguagePackDownload}
        onRetry={() => startLanguagePackDownload(language)}
        onContinue={() => finishLanguagePackInstall(language)}
      />
    );
  }

  // First of all: the language.
  if (!appLanguage) {
    // 2026-12-01 (user): English and Brazilian Portuguese only; the list's last tile tells how to ask DaVoice for another language.
    const hoodLanguages = APP_LANGUAGES.filter((language) => !language.hidden && OFFERED_LANGUAGES.includes(language.id)).map((language) => {
      const name = language.label.split(' (')[0];
      return {
        id: language.id,
        code: language.id.toUpperCase(),
        shortName: name.split(' ')[0],
        name,
        sizeMB: Math.round(languagePackSizeBytes(language.id) / 1e6),
        installed: !isDownloadableLanguage(language.id) || !!downloadedLanguagePacks[language.id],
        // the car agent: tuned (en, pt-BR) or Basic (asks before every action; src/car/basicLanguage.ts)
        tuned: !isBasicLanguage(language.id),
      };
    });
    return (
      <LanguageHoodScreen
        languages={hoodLanguages}
        defaultId="en"
        onInstall={(id) => selectAppLanguage(id as AppLanguage)}
      />
    );
  }

  const isLocalAIChat = selectedAppModeRef.current === 'local_ai_chat';
  const aiChatTitle = isLocalAIChat
    ? 'Local AI Chat (on-device)'
    : '*Limited* **Gemini 3.1** Flash Lite Chat';

  const demoTitle = localDemo === 'car' ? 'Car demo' : 'Calories demo';

  // Local AI Chat, step 1 (2026-11-10): its own loading screen until the model is ready (download, load, warm-up).
  if (shouldShowFullAIChatScreen && isLocalAIChat && localModelStatus !== 'Ready') {
    const pct = Number(localModelStatus.match(/Downloading (\d+)%/)?.[1] ?? 0);
    const seconds = Math.max(0, Math.round(((loadingNow || Date.now()) - loadingStageStartedAt) / 1000));
    const order = ['download', 'load', 'warmup'] as const;
    const at = loadingStage === 'failed' ? -1 : order.indexOf(loadingStage as (typeof order)[number]);
    const stages = [
      { key: 'download', label: 'Download the model', detail: loadingStage === 'download' ? `${pct}%` : 'once, ~380 MB' },
      { key: 'load', label: 'Load it into memory', detail: '' },
      { key: 'warmup', label: 'Warm up', detail: 'reads its instructions and tools once, so replies are fast' },
    ];
    return (
      <AgentLoadingScreen
        modelName={localModelName}
        stages={stages.map((stage) => ({ ...stage, progress: stage.key === 'download' ? pct : undefined }))}
        activeIndex={at}
        seconds={seconds}
        error={loadingStage === 'failed' ? localModelStatus : null}
        onBack={leaveFullAIChatMode}
        onRetry={() => warmUpLocalModel(aiChatMessages)}
      />
    );
  }

  // DEV ONLY (2026-11-11 in-app test): plays files/inapp_test.txt through the same path as a final STT transcript, one line at a time,
  // waiting for each reply and its speech; '#reset' starts a new conversation (Reset Chat). Skips only STT; never in release builds.
  // The latest processAIChatTurn (it reads this render's chat history): a loop holding the closure from the render that started it
  // would send every turn with the history of that moment (no previous turns).
  processAIChatTurnRef.current = processAIChatTurn;
  const runDevInAppScript = async () => {
    if (!__DEV__) return;
    const path = `${RNFS.DocumentDirectoryPath}/inapp_test.txt`;
    const lines = (await RNFS.readFile(path, 'utf8')).split('\n').map((l) => l.trim()).filter(Boolean);
    console.log(`[DevScript] ${lines.length} lines`);
    const settle = async () => {
      const t0 = Date.now();
      await new Promise((r) => setTimeout(r, 800));
      while ((aiChatInFlightRef.current || aiChatSpeechPendingRef.current > 0 || aiChatAwaitingSpeechFinishRef.current) && Date.now() - t0 < 90000) {
        await new Promise((r) => setTimeout(r, 300));
      }
      await new Promise((r) => setTimeout(r, 1200));
    };
    for (const line of lines) {
      if (line === '#reset') { resetAIChatSession(); await new Promise((r) => setTimeout(r, 1000)); continue; }
      await processAIChatTurnRef.current?.(line);
      await settle();
    }
    console.log('[DevScript] done');
  };

  // Local AI Chat, step 2: only once ready - the car (or calories) status, what was heard (STT), the reply (TTS), the model.
  if (shouldShowFullAIChatScreen && isLocalAIChat && localDemo === 'car') {
    return (
      <>
        <CarAgentScreen
          language={appLanguageRef.current ?? 'en'}
          voice={selectedTTSVoiceRef.current}
          wakePhrase={wakeWords}
          heard={
            // while the request is being said after the wake word, show it without the wake phrase (as the agent gets it)
            pendingWakeWordPrefixRef.current && conversationSettingsRef.current.wakeWord
              ? dropWakePhrase(aiChatLiveTranscript || aiChatTranscript, pendingWakeWordPrefixRef.current)
              : aiChatLiveTranscript || aiChatTranscript
          }
          reply={aiChatResponse}
          working={isAIChatLoading}
          ignored={aiChatIgnored}
          modelName={localModelName}
          localConfidence={localConfidence}
          lastTurn={lastTurnInfo}
          onBack={leaveFullAIChatMode}
          onResetChat={resetAIChatSession}
          onChangeModel={() => setIsModelPickerVisible(true)}
          onChangeConfidence={changeLocalConfidence}
          conversation={conversationSettings}
          onChangeConversation={(next) => applyConversationSettings(next, { save: true, audio: true })}
          conversationPhase={conversationPhase}
          onTapToTalk={() => conversation.tapToTalk()}
          onSendText={__DEV__ ? (text) => { void processAIChatTurnRef.current?.(text); } : undefined}
          onRunTestScript={__DEV__ ? () => { void runDevInAppScript(); } : undefined}
        />
        <ModelPicker
          visible={isModelPickerVisible}
          isBusy={isAIChatLoading}
          onClose={() => setIsModelPickerVisible(false)}
          onModelSelected={(model) => {
            setLocalModelName(model.displayName);
            warmUpLocalModel(aiChatMessages);
          }}
        />
      </>
    );
  }

  if (shouldShowFullAIChatScreen && isLocalAIChat) {
    return (
      <View style={styles.linearGradient}>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        <ScrollView style={styles.screenScroll} contentContainerStyle={[styles.aiChatScrollContent, { paddingTop: contentTopPadding }]}
          keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
          <View style={[styles.svPromptCard, styles.ttsTestScreenCard]}>
            <Text style={styles.svPromptTitle}>{demoTitle}</Text>
            <CarCard />
            <View style={styles.speechSummaryBlock}>
              <Text style={styles.speechSentenceLabel}>You said{isAIChatLoading ? ' · working...' : aiChatIgnored ? ' · not for me (ignored)' : ''}</Text>
              <Text style={styles.aiChatLiveTranscriptText}>
                {aiChatLiveTranscript || aiChatTranscript || 'Say the wake word, then speak.'}
              </Text>
            </View>
            {!aiChatIgnored && (
              <View style={styles.speechSummaryBlock}>
                <Text style={styles.speechSentenceLabel}>Reply</Text>
                <Text style={styles.speechSentenceText}>{aiChatResponse || 'The reply will appear here and be spoken.'}</Text>
              </View>
            )}
            <View style={styles.chatModelFooter}>
              <Text style={styles.speechSentenceLabel}>Model: {localModelName}</Text>
              <TouchableOpacity activeOpacity={0.7} disabled={isAIChatLoading} onPress={() => setIsModelPickerVisible(true)}>
                <Text style={styles.localModelChangeText}>Change</Text>
              </TouchableOpacity>
            </View>
            {localDemo === 'car' && (
              <ConfidenceControls value={localConfidence} onChange={changeLocalConfidence} disabled={isAIChatLoading} />
            )}
            <View style={styles.ttsTestActionRow}>
              <TouchableOpacity style={[styles.ttsSpeakButton, styles.aiChatResetButton]} activeOpacity={0.7} onPress={resetAIChatSession}>
                <Text style={styles.ttsSpeakButtonText}>Reset Chat</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.svButton, styles.svButtonNo, styles.ttsTestBackButton]} activeOpacity={0.7} onPress={leaveFullAIChatMode}>
                <Text style={styles.svButtonText}>Back</Text>
              </TouchableOpacity>
            </View>
            {__DEV__ && (
              <TouchableOpacity style={[styles.ttsSpeakButton, styles.aiChatResetButton]} activeOpacity={0.7} onPress={() => { void runDevInAppScript(); }}>
                <Text style={styles.ttsSpeakButtonText}>Run test script (dev)</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
        <ModelPicker
          visible={isModelPickerVisible}
          isBusy={isAIChatLoading}
          onClose={() => setIsModelPickerVisible(false)}
          onModelSelected={(model) => {
            setLocalModelName(model.displayName);
            warmUpLocalModel(aiChatMessages);
          }}
        />
      </View>
    );
  }

  if (shouldShowFullAIChatScreen) {
    return (
      <View style={styles.linearGradient}>
        <StatusBar
          barStyle="light-content"
          backgroundColor="transparent"
          translucent
        />
        <ScrollView
          style={styles.screenScroll}
          contentContainerStyle={[styles.aiChatScrollContent, { paddingTop: contentTopPadding }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
          scrollEnabled>
            {renderScreenLogo()}
            <View style={[styles.svPromptCard, styles.ttsTestScreenCard]}>
              <View style={styles.helpHeaderRow}>
                <Text style={styles.svPromptTitle}>{aiChatTitle}</Text>
                <TouchableOpacity
                  style={styles.helpIconButton}
                  activeOpacity={0.7}
                  onPress={() => setIsAIChatHelpVisible((prev) => !prev)}>
                  <Text style={styles.helpIconText}>?</Text>
                </TouchableOpacity>
              </View>
              {isAIChatHelpVisible && (
                <Text style={styles.svPromptSubtitle}>
                  {isLocalAIChat
                    ? 'Speak naturally and the app will send your STT text to the on-device LLM, then speak the reply with the selected voice. Runs fully offline once the model is downloaded and loaded; any error is read aloud.'
                    : 'Speak naturally and the app will send your STT text to Gemini 2.5 Flash, then speak the reply with the selected voice.'}
                </Text>
              )}
              {isLocalAIChat && (
                <View style={[styles.speechSummaryBlock, styles.localModelRow]}>
                  <View style={styles.localModelInfo}>
                    <Text style={styles.speechSentenceLabel}>Model</Text>
                    <Text style={styles.speechSentenceText}>{localModelName || '...'}</Text>
                    {!!localModelStatus && (
                      <Text style={styles.speechSentenceLabel}>{localModelStatus}</Text>
                    )}
                  </View>
                  <TouchableOpacity
                    style={styles.localModelChangeButton}
                    activeOpacity={0.7}
                    onPress={() => setIsModelPickerVisible(true)}>
                    <Text style={styles.localModelChangeText}>Change</Text>
                  </TouchableOpacity>
                </View>
              )}
              {isLocalAIChat && localDemo === 'car' && <CarCard />}
              <View style={styles.speechSummaryBlock}>
                <Text style={styles.speechSentenceLabel}>Status</Text>
                <Text style={styles.speechSentenceText}>
                  {isAIChatLoading ? 'Working...' : aiChatStatus}
                </Text>
              </View>
              <View style={styles.speechSummaryBlock}>
                <Text style={styles.speechSentenceLabel}>Transcript</Text>
                <Text style={styles.aiChatLiveTranscriptText}>
                  {aiChatLiveTranscript ||
                    aiChatTranscript ||
                    'Start talking and your transcription will appear here in real time.'}
                </Text>
              </View>
              {!aiChatIgnored && (
                <View style={styles.speechSummaryBlock}>
                  <Text style={styles.speechSentenceLabel}>{isLocalAIChat ? 'Local AI Reply' : 'Gemini Reply'}</Text>
                  <Text style={styles.speechSentenceText}>
                    {aiChatResponse || (isLocalAIChat ? 'The local AI reply will appear here.' : 'Gemini response will appear here.')}
                  </Text>
                </View>
              )}
              <View style={styles.ttsTestActionRow}>
                <TouchableOpacity
                  style={[styles.ttsSpeakButton, styles.aiChatResetButton]}
                  activeOpacity={0.7}
                  onPress={resetAIChatSession}>
                  <Text style={styles.ttsSpeakButtonText}>Reset Chat</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.svButton, styles.svButtonNo, styles.ttsTestBackButton]}
                  activeOpacity={0.7}
                  onPress={leaveFullAIChatMode}>
                  <Text style={styles.svButtonText}>Back</Text>
                </TouchableOpacity>
              </View>
            </View>
        </ScrollView>
        <ModelPicker
          visible={isModelPickerVisible}
          isBusy={isAIChatLoading}
          onClose={() => setIsModelPickerVisible(false)}
          onModelSelected={(model) => {
            setLocalModelName(model.displayName);
            warmUpLocalModel(aiChatMessages);
          }}
        />
      </View>
    );
  }

  if (showSVPrompt) {
    const answer = (choice: 'use_existing' | 'redo_onboarding' | 'skip') => {
      svChoiceResolverRef.current?.(choice);
      svChoiceResolverRef.current = null;
    };
    return (
      <SpeakerScreen
        hasSaved={svPromptHasSavedEnrollment}
        notice={svPromptNotice}
        onUseSaved={() => answer('use_existing')}
        onCreate={() => answer('redo_onboarding')}
        onSkip={() => answer('skip')}
      />
    );
  }

  if (showSVStatusScreen && svStatusPhase === 'onboarding') {
    return (
      <SignatureScreen
        collected={svOnboardingCollected}
        target={svOnboardingTarget}
        sentences={enrollmentSentences(appLanguageRef.current, wakeWords.split(', ')[0])}
      />
    );
  }

  if (showSVStatusScreen) {
    // The voice test after the signature: live results until the user continues.
    const finishVoiceTest = async () => {
      if (svElapsedIntervalRef.current) {
        clearInterval(svElapsedIntervalRef.current);
        svElapsedIntervalRef.current = null;
      }
      if (svStopRef.current) {
        try {
          await svStopRef.current();
        } finally {
          svStopRef.current = null;
        }
      }
      setSpeechSessionUIActive(false);
      setCurrentSpeechSentence('');
      setIsSpeakerIdentificationActive(false);
      setShowSVStatusScreen(false);
      setSvStatusCanContinue(false);
      setSvRunning(false);
      setMessage(`Say the wake word "${wakeWords}" to continue.`);
      svContinueResolverRef.current?.();
      svContinueResolverRef.current = null;
    };
    return (
      <VoiceTestScreen
        wakePhrase={wakeWords.split(', ')[0]}
        result={lastSVScore}
        sinceLast={svElapsed}
        canContinue={svStatusCanContinue}
        onContinue={() => void finishVoiceTest()}
      />
    );
  }

  if (showVoiceCloneScreen) {
    const existingClone = clonedVoices.find((voice) => voice.toLowerCase() === cloneName.trim().toLowerCase());
    return (
      <VoiceCloneScreen
        name={cloneName}
        replaces={existingClone ?? null}
        source={cloneSource}
        readingText={voiceCloneReadingText(appLanguageRef.current)}
        recommendedSeconds={RECOMMENDED_RECORDING_SECONDS}
        maxSeconds={MAX_RECORDING_SECONDS}
        recording={cloneRecording}
        recordSeconds={cloneRecordSeconds}
        recordPeak={cloneRecordPeak}
        sample={cloneAudio ? cloneAudio.label : null}
        volumePercent={cloneVolumePercent}
        minVolumePercent={MIN_VOICE_VOLUME_PERCENT}
        maxVolumePercent={MAX_VOICE_VOLUME_PERCENT}
        busy={cloneBusy}
        error={cloneError}
        result={cloneResult ? { voice: cloneResult.voice, weak: cloneResult.warnings.length > 0 } : null}
        folder={clonedVoicesPath()}
        onChangeName={(text) => {
          setCloneName(text);
          setCloneError(null);
        }}
        onChangeSource={(source) => {
          setCloneSource(source);
          setCloneAudio(null);
          setCloneError(null);
          setCloneResult(null);
        }}
        onToggleRecording={() => void (cloneRecording ? stopCloneRecording(false) : startCloneRecording())}
        onPickFile={() => void pickCloneFile()}
        onPlaySample={() => void playCloneSample()}
        onVolumeDown={() => changeCloneVolume(-VOICE_VOLUME_STEP)}
        onVolumeUp={() => changeCloneVolume(VOICE_VOLUME_STEP)}
        onCreate={() => void createVoiceFromSample()}
        onListen={() => void listenToClonedVoice()}
        onUse={chooseClonedVoice}
        onBack={() => void closeVoiceCloneScreen()}
      />
    );
  }

  if (showTTSModelPrompt) {
    const emotionVoices = ttsVoiceOptions.filter((voice) => voiceAbilities[voice]);
    // The v1 model's own voice: its own section, first (above the emotion voices).
    const originalVoiceName = ORIGINAL_TTS_VOICES[appLanguageRef.current];
    const originalVoice = originalVoiceName && ttsVoiceOptions.includes(originalVoiceName) ? originalVoiceName : null;
    const exampleVoice = voiceAbilities[ttsVoiceChoice] ? ttsVoiceChoice : emotionVoices[0];
    return (
      <VoiceScreen
        expressive={emotionVoices.map((voice) => ({ name: voice, styles: voiceAbilities[voice].length }))}
        originalVoice={originalVoice}
        builtIn={ttsVoiceOptions.filter((voice) => !voiceAbilities[voice] && voice !== originalVoice)}
        cloned={clonedVoices}
        selected={ttsVoiceChoice}
        examples={exampleVoice ? voiceStyleExamples(voiceAbilities[exampleVoice] ?? [], appLanguageRef.current) : []}
        playingExample={playingStyleExample}
        onSelect={setTtsVoiceChoice}
        onPlayExample={(text) => exampleVoice && void playStyleExample(exampleVoice, text)}
        onClone={openVoiceCloneScreen}
        onDeleteCloned={confirmDeleteClonedVoice}
        onContinue={() => {
          ttsModelChoiceResolverRef.current?.({ voice: ttsVoiceChoice });
          ttsModelChoiceResolverRef.current = null;
        }}
      />
    );
  }

  if (showAppModePrompt) {
    return renderPromptScreen(
      <View style={styles.svPromptCard}>
            <Text style={styles.svPromptTitle}>Choose Mode</Text>
            <View style={styles.appModeStack}>
              {(
                [
                  { key: 'local_ai_chat', demo: 'car', label: 'Local AI · Car demo', desc: 'Automotive Agent: simulated VW car, on-device' },
                  { key: 'full_ai_chat',  demo: undefined, label: 'Full AI Chat',         desc: 'STT → Gemini → TTS' },
                  { key: 'combined',      demo: undefined, label: 'Combined STT + TTS',   desc: 'Speak → hear it back' },
                  { key: 'stt_only',      demo: undefined, label: 'STT Only',             desc: 'Show transcript, no playback' },
                  { key: 'type_to_tts',   demo: undefined, label: 'Type to TTS',          desc: 'Type text → hear it spoken' },
                ] as const
              ).map(({ key, demo, label, desc }) => (
                <TouchableOpacity
                  key={demo ? `${key}-${demo}` : key}
                  style={[styles.appModeButton, appModeChoice === key && (!demo || localDemo === demo) ? styles.ttsOptionButtonSelected : styles.ttsOptionButtonIdle]}
                  activeOpacity={0.7}
                  onPress={async () => {
                    if (demo) await switchLocalDemo(demo, false);   // the mode's warm-up then loads that demo's pack and model
                    setAppModeChoice(key);
                    if (appModeChoiceResolverRef.current) {
                      appModeChoiceResolverRef.current(key);
                      appModeChoiceResolverRef.current = null;
                      // Enter the mode immediately so setShowAppModePrompt(false) and
                      // the mode flag batch into one render — no home-screen flash.
                      selectedAppModeRef.current = key;
                      modeAlreadyEnteredRef.current = true;
                      setShowAppModePrompt(false);
                      if (key === 'full_ai_chat' || key === 'local_ai_chat') {
                        setAiChatStatus('Preparing chat mode...');
                        setAiChatTranscript('');
                        setAiChatResponse('');
                        await enterFullAIChatMode();
                        return;
                      }
                      if (key === 'stt_only') { await enterSTTOnlyMode(); return; }
                      if (key === 'type_to_tts') { await enterTTSTestMode(); return; }
                      await enterCombinedMode();
                      return;
                    }
                    selectedAppModeRef.current = key;
                    setShowAppModePrompt(false);
                    if (key === 'full_ai_chat' || key === 'local_ai_chat') { await enterFullAIChatMode(); return; }
                    if (key === 'stt_only') { await enterSTTOnlyMode(); return; }
                    if (key === 'type_to_tts') { await enterTTSTestMode(); return; }
                    await enterCombinedMode();
                  }}>
                  <Text style={styles.svButtonText}>{label}</Text>
                  <Text style={styles.appModeDescription}>{desc}</Text>
                </TouchableOpacity>
              ))}
            </View>
      </View>
    );
  }

  if (isTTSTestMode) {
    return (
      <TouchableWithoutFeedback
        onPress={() => {
          Keyboard.dismiss();
          setIsMenuOpen(false);
        }}
        accessible={false}>
        <View
          style={styles.linearGradient}>
          <StatusBar
            barStyle="light-content"
            backgroundColor="transparent"
            translucent
          />
          <ScrollView
            style={styles.screenScroll}
            contentContainerStyle={[styles.screenScrollContent, { paddingTop: contentTopPadding }]}
            keyboardShouldPersistTaps="handled">
            {renderScreenLogo()}
            <View style={[styles.svPromptCard, styles.ttsTestScreenCard]}>
              <View style={styles.helpHeaderRow}>
                <Text style={styles.svPromptTitle}>TTS Test Mode</Text>
                <TouchableOpacity
                  style={styles.helpIconButton}
                  activeOpacity={0.7}
                  onPress={() => setIsTTSTestHelpVisible((prev) => !prev)}>
                  <Text style={styles.helpIconText}>?</Text>
                </TouchableOpacity>
              </View>
              {isTTSTestHelpVisible && (
                <Text style={styles.svPromptSubtitle}>
                  Write text to speak with the selected voice model.
                </Text>
              )}
              <TextInput
                style={styles.ttsInput}
                placeholder="Write text to speak..."
                placeholderTextColor="rgba(255, 255, 255, 0.55)"
                value={ttsInputText}
                onChangeText={setTtsInputText}
                multiline
                blurOnSubmit
                returnKeyType="done"
                onSubmitEditing={() => Keyboard.dismiss()}
                inputAccessoryViewID={Platform.OS === 'ios' ? TTS_INPUT_ACCESSORY_ID : undefined}
              />
              {Platform.OS === 'ios' && (
                <InputAccessoryView nativeID={TTS_INPUT_ACCESSORY_ID}>
                  <View style={styles.keyboardAccessory}>
                    <TouchableOpacity
                      style={[
                        styles.keyboardAccessoryButton,
                        styles.keyboardClearButton,
                      ]}
                      activeOpacity={0.7}
                      onPress={clearManualTTSInput}>
                      <Text style={styles.keyboardAccessoryButtonText}>Clear</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.keyboardAccessoryButton,
                        styles.keyboardSpeakButton,
                        (isManualTTSSpeaking || !ttsInputText.trim()) &&
                        styles.keyboardAccessoryButtonDisabled,
                      ]}
                      activeOpacity={0.7}
                      disabled={isManualTTSSpeaking || !ttsInputText.trim()}
                      onPress={speakFromKeyboardAccessory}>
                      <Text style={styles.keyboardAccessoryButtonText}>
                        {isManualTTSSpeaking ? 'Speaking...' : 'Speak'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.keyboardAccessoryButton,
                        styles.keyboardDoneButton,
                      ]}
                      activeOpacity={0.7}
                      onPress={() => Keyboard.dismiss()}>
                      <Text style={styles.keyboardAccessoryButtonText}>Done</Text>
                    </TouchableOpacity>
                  </View>
                </InputAccessoryView>
              )}
              {renderStyleExamples(ttsVoiceChoice, setTtsInputText, 'Tap an example to put it in the text box')}
                <View style={styles.ttsTestActionRow}>
                  <TouchableOpacity
                    style={[
                      styles.ttsSpeakButton,
                      (isManualTTSSpeaking || !ttsInputText.trim()) && styles.ttsSpeakButtonDisabled,
                  ]}
                  activeOpacity={0.7}
                  disabled={isManualTTSSpeaking || !ttsInputText.trim()}
                  onPress={speakManualTTS}>
                  <Text style={styles.ttsSpeakButtonText}>
                    {isManualTTSSpeaking ? 'Speaking...' : 'Speak'}
                  </Text>
                </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.svButton, styles.svButtonNo, styles.ttsTestBackButton]}
                    activeOpacity={0.7}
                    onPress={goBackToModeSelection}>
                  <Text style={styles.svButtonText}>Back</Text>
                  </TouchableOpacity>
                </View>
              </View>
          </ScrollView>
          {Platform.OS === 'android' && isAndroidKeyboardVisible && (
            <View pointerEvents="box-none" style={styles.androidKeyboardAccessoryWrapper}>
              <View
                style={[
                  styles.keyboardAccessory,
                  styles.keyboardAccessoryAndroid,
                  { bottom: androidKeyboardHeight },
                ]}>
                <TouchableOpacity
                  style={[
                    styles.keyboardAccessoryButton,
                    styles.keyboardClearButton,
                  ]}
                  activeOpacity={0.7}
                  onPress={clearManualTTSInput}>
                  <Text style={styles.keyboardAccessoryButtonText}>Clear</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.keyboardAccessoryButton,
                    styles.keyboardSpeakButton,
                    (isManualTTSSpeaking || !ttsInputText.trim()) &&
                    styles.keyboardAccessoryButtonDisabled,
                  ]}
                  activeOpacity={0.7}
                  disabled={isManualTTSSpeaking || !ttsInputText.trim()}
                  onPress={speakFromKeyboardAccessory}>
                  <Text style={styles.keyboardAccessoryButtonText}>
                    {isManualTTSSpeaking ? 'Speaking...' : 'Speak'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.keyboardAccessoryButton,
                    styles.keyboardDoneButton,
                  ]}
                  activeOpacity={0.7}
                  onPress={() => Keyboard.dismiss()}>
                  <Text style={styles.keyboardAccessoryButtonText}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </TouchableWithoutFeedback>
    );
  }

  if (isSTTOnlyMode) {
    return (
      <View style={styles.linearGradient}>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        <ScrollView
          style={styles.screenScroll}
          contentContainerStyle={[styles.screenScrollContent, { paddingTop: contentTopPadding }]}>
          {renderScreenLogo()}
          <View style={[styles.svPromptCard, styles.ttsTestScreenCard]}>
            <Text style={styles.svPromptTitle}>STT Only</Text>
            <View style={styles.speechSummaryBlock}>
              <Text style={styles.speechSentenceLabel}>Building</Text>
              <Text style={styles.speechSentenceText}>{currentSpeechSentence || 'Listening...'}</Text>
            </View>
            <View style={styles.speechSummaryBlock}>
              <Text style={styles.speechSentenceLabel}>Last sent</Text>
              <Text style={styles.speechSentenceText}>{lastSentSentence || '–'}</Text>
            </View>
            <View style={styles.ttsTestActionRow}>
              <TouchableOpacity
                style={[styles.svButton, styles.svButtonNo, styles.ttsTestBackButton]}
                activeOpacity={0.7}
                onPress={goBackToModeSelection}>
                <Text style={styles.svButtonText}>Back</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  if (isCombinedMode) {
    return (
      <View style={styles.linearGradient}>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        <ScrollView
          style={styles.screenScroll}
          contentContainerStyle={[styles.screenScrollContent, { paddingTop: contentTopPadding }]}>
          {renderScreenLogo()}
          <View style={[styles.svPromptCard, styles.ttsTestScreenCard]}>
            <Text style={styles.svPromptTitle}>Combined STT + TTS</Text>
            <View style={styles.speechSummaryBlock}>
              <Text style={styles.speechSentenceLabel}>Current sentence</Text>
              <Text style={styles.speechSentenceText}>{currentSpeechSentence || 'Listening...'}</Text>
            </View>
            <View style={styles.ttsTestActionRow}>
              <TouchableOpacity
                style={[styles.svButton, styles.svButtonNo, styles.ttsTestBackButton]}
                activeOpacity={0.7}
                onPress={goBackToModeSelection}>
                <Text style={styles.svButtonText}>Back</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  const shouldShowSpeechSessionCard = isSpeechSessionActive;
  const displayedSpeakerName: TTSVoiceChoice =
    isIntroSpeaking ? introSpeakerName : selectedTTSVoiceRef.current;

  const continueSession = async () => {
    const mode = selectedAppModeRef.current;
    if (mode === 'full_ai_chat' || mode === 'local_ai_chat') { await enterFullAIChatMode(); return; }
    if (mode === 'stt_only') { await enterSTTOnlyMode(); return; }
    if (mode === 'type_to_tts') { await enterTTSTestMode(); return; }
    await enterCombinedMode();
  };
  const languageEntry = APP_LANGUAGES.find((entry) => entry.id === appLanguageRef.current);

  return (
    <WakeWordScreen
      wakePhrase={wakeWords}
      message={message}
      listening={message.startsWith('Say the wake word')}
      heard={isFlashing}
      voice={selectedTTSVoiceRef.current}
      language={languageEntry ? languageEntry.label.split(' (')[0] : appLanguageRef.current ?? ''}
      driverOnly={!!enrollmentJsonRef.current}
      onSkipNarration={!skipNarration ? handleSkipNarration : undefined}
      // 2026-12-01: also in release builds ("Start without the wake word"): the same path as a heard wake word, for whoever can't say it
      onSimulateWakeWord={() => { void devWakeWordRef.current?.(); }}
      onShareRecordings={shareLatestRecordings}
      session={
        shouldShowSpeechSessionCard
          ? {
              title: isIntroSpeaking ? `${displayedSpeakerName} is speaking…` : 'Ready',
              rows: [
                { label: 'Speaker', value: displayedSpeakerName },
                { label: 'Current sentence', value: isIntroSpeaking ? introScript : currentSpeechSentence || 'Listening…' },
                { label: 'Speaker identification', value: isSpeakerIdentificationActive ? 'On' : 'Off' },
              ],
              onContinue: isIntroSpeaking ? undefined : () => { void continueSession(); },
              onBack: isIntroSpeaking ? undefined : goBackToModeSelection,
            }
          : null
      }
    />
  );
  };

  const screen = renderScreen();
  // no gear on the car screen (it has one, with the model settings too) or while the microphone records a voice sample or clone
  const carScreenShown = shouldShowFullAIChatScreen && selectedAppModeRef.current === 'local_ai_chat' && localDemo === 'car';
  const withStartup = (node: React.ReactNode) =>
    startupShown && skin === 'purpleBlue' ? (
      <View style={{ flex: 1 }}>
        {node}
        <StartupScreen onReady={() => startupEmblemShown.current()} />
      </View>
    ) : (
      node
    );
  if (carScreenShown || showSVStatusScreen || showVoiceCloneScreen) return <>{withStartup(screen)}</>;
  return (
    <>
      {withStartup(
        <WithSettingsGear
          value={conversationSettings}
          onChange={(next) => applyConversationSettings(next, { save: true, audio: true })}
          wakePhrase={wakeWords}>
          {screen}
        </WithSettingsGear>,
      )}
    </>
  );
}

const styles = StyleSheet.create({
  linearGradient: {
    flex: 1,
    backgroundColor: '#667eea',
  },
  screenLogoWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 120,
    alignItems: 'center',
    paddingTop: 14,
  },
  screenLogoBackdrop: {
    width: '100%',
    alignItems: 'center',
  },
  screenLogoGlow: {
    position: 'absolute',
    top: 12,
    width: 320,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.26)',
    opacity: 0.55,
  },
  screenLogoPanel: {
    width: 304,
    height: 122,
    borderRadius: 28,
    backgroundColor: 'rgba(12, 18, 38, 0.52)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#08101f',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.28,
    shadowRadius: 28,
    elevation: 14,
  },
  screenLogo: {
    width: 270,
    height: 86,
  },
  screenLogoFade: {
    marginTop: -10,
    width: 332,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(102, 126, 234, 0.32)',
  },
  container: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 156,
    paddingBottom: 40,
  },
  topMenuContainer: {
    position: 'absolute',
    top: 128,
    right: 16,
    zIndex: 200,
    alignItems: 'flex-end',
  },
  menuButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuButtonText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 22,
  },
  menuDropdown: {
    marginTop: 8,
    minWidth: 180,
    borderRadius: 10,
    backgroundColor: 'rgba(16, 24, 39, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    overflow: 'hidden',
  },
  menuItemButton: {
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  menuItemText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  messageCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 24,
    paddingVertical: 32,
    paddingHorizontal: 28,
    marginHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
    alignItems: 'center',
  },
  messageCardFlashing: {
    backgroundColor: 'rgba(11, 18, 36, 0.96)',
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  messageCardSVPromptFocus: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  appLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.6)',
    letterSpacing: 3,
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
    color: '#ffffff',
    textAlign: 'center',
    lineHeight: 32,
  },
  svPromptContainer: {
    marginTop: 28,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 77, 77, 0.35)',
    borderRadius: 20,
    paddingVertical: 24,
    paddingHorizontal: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 100, 100, 0.5)',
  },
  svPromptScreen: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  screenScroll: {
    flex: 1,
    width: '100%',
  },
  screenScrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 156,
    paddingBottom: 32,
  },
  fullWidth: {
    width: '100%',
  },
  aiChatScrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 156,
    paddingBottom: 72,
  },
  aiChatHeaderRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
  },
  aiChatHeaderTextWrap: {
    flex: 1,
  },
  aiChatIconButton: {
    minWidth: 68,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  aiChatIconButtonGlyph: {
    fontSize: 18,
  },
  aiChatIconButtonLabel: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  svPromptCard: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    backgroundColor: 'rgba(7, 12, 26, 0.92)',
    borderRadius: 24,
    paddingVertical: 28,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  svPromptTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
    textAlign: 'center',
  },
  helpHeaderRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  helpHeaderTitleWrap: {
    flex: 1,
  },
  helpIconButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  helpIconText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 16,
  },
  svPromptSubtitle: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 22,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
  },
  svOnboardingHero: {
    width: '100%',
    alignItems: 'center',
  },
  svOnboardingTextBlock: {
    width: '100%',
    alignItems: 'center',
  },
  svOnboardingEyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: 'rgba(143, 214, 255, 0.88)',
  },
  svOnboardingCountPill: {
    marginTop: 18,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  svOnboardingCountText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  svProgressCircleFrame: {
    marginTop: 24,
    width: 176,
    height: 176,
    alignItems: 'center',
    justifyContent: 'center',
  },
  svProgressCircleGlow: {
    position: 'absolute',
    width: 176,
    height: 176,
    borderRadius: 88,
    backgroundColor: 'rgba(64, 192, 255, 0.12)',
    transform: [{ scale: 1.15 }],
  },
  svProgressCircleOuter: {
    width: 160,
    height: 160,
    borderRadius: 80,
    padding: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 20,
    elevation: 6,
  },
  svProgressCircleInner: {
    flex: 1,
    borderRadius: 70,
    overflow: 'hidden',
    backgroundColor: 'rgba(7, 14, 28, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  svProgressCircleFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(68, 214, 182, 0.92)',
  },
  svProgressCircleContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  svProgressCirclePercent: {
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '800',
    color: '#ffffff',
  },
  svProgressCircleLabel: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: 'rgba(255, 255, 255, 0.72)',
  },
  svOnboardingMessageCard: {
    width: '100%',
    marginTop: 22,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  svOnboardingMessageLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: 'rgba(255, 255, 255, 0.62)',
    marginBottom: 8,
  },
  svOnboardingMessageText: {
    fontSize: 15,
    lineHeight: 22,
    color: '#ffffff',
    fontWeight: '500',
    textAlign: 'center',
  },
  svStatusMetricsRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 18,
    marginBottom: 18,
  },
  svStatusMetricCard: {
    flex: 1,
    minHeight: 82,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  speechSentenceCard: {
    marginTop: 18,
    width: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  ttsTestScreenCard: {
    alignItems: 'stretch',
  },
  ttsTestActionRow: {
    marginTop: 10,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  ttsTestBackButton: {
    minWidth: 120,
  },
  speechSentenceCardTTSIOS: {
    marginTop: -80,
  },
  loadingStages: {
    width: '100%',
    marginTop: 22,
    gap: 16,
  },
  loadingStageRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  loadingStageDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingStageDone: { backgroundColor: '#2e9e5b' },
  loadingStageActive: { backgroundColor: '#3b82f6' },
  loadingStagePending: { backgroundColor: 'rgba(255, 255, 255, 0.15)' },
  loadingStageDotText: { color: '#ffffff', fontWeight: '700' },
  loadingStageInfo: { flex: 1 },
  loadingStageMuted: { opacity: 0.5 },
  loadingError: { color: '#ff8a8a', marginTop: 16 },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    marginTop: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    overflow: 'hidden',
  },
  progressFill: { height: 8, backgroundColor: '#3b82f6' },
  chatModelFooter: {
    width: '100%',
    marginTop: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  localDemoRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  localDemoButton: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  localModelRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  localModelInfo: {
    flex: 1,
  },
  localModelChangeButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  localModelChangeText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  speechSentenceLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: 'rgba(255, 255, 255, 0.65)',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  speechSentenceText: {
    fontSize: 17,
    lineHeight: 24,
    color: '#ffffff',
    fontWeight: '500',
  },
  aiChatTurnCard: {
    width: '100%',
    marginTop: 20,
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  aiChatTurnLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: 'rgba(255, 255, 255, 0.6)',
    textTransform: 'uppercase',
  },
  aiChatTurnTitle: {
    marginTop: 10,
    fontSize: 30,
    lineHeight: 36,
    color: '#ffffff',
    fontWeight: '800',
  },
  aiChatTurnText: {
    marginTop: 16,
    fontSize: 22,
    lineHeight: 30,
    color: '#ffffff',
    fontWeight: '600',
    minHeight: 90,
  },
  aiChatTurnHint: {
    marginTop: 14,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.68)',
  },
  aiChatLiveTranscriptText: {
    fontSize: 20,
    lineHeight: 30,
    color: '#ffffff',
    fontWeight: '600',
    minHeight: 84,
  },
  homeScreenCard: {
    maxWidth: 460,
    paddingVertical: 32,
  },
  introScriptText: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 22,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '400',
  },
  sectionContainer: {
    width: '100%',
    marginTop: 18,
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 15,
    lineHeight: 22,
  },
  ttsPromptWrapper: {
    width: '100%',
    marginTop: 18,
  },
  speechSummaryBlock: {
    width: '100%',
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  aiChatHistoryCard: {
    width: '100%',
    marginTop: 16,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  aiChatHistoryStack: {
    width: '100%',
    gap: 10,
  },
  aiChatMessageBubble: {
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  aiChatMessageBubbleUser: {
    alignSelf: 'flex-end',
    backgroundColor: 'rgba(52, 199, 89, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(52, 199, 89, 0.35)',
  },
  aiChatMessageBubbleModel: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(46, 134, 222, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(46, 134, 222, 0.35)',
  },
  aiChatMessageRole: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: 'rgba(255, 255, 255, 0.72)',
    marginBottom: 6,
  },
  aiChatMessageText: {
    fontSize: 15,
    lineHeight: 22,
    color: '#ffffff',
    fontWeight: '500',
  },
  svPromptText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 18,
  },
  svPromptActionStack: {
    width: '100%',
    marginTop: 18,
    gap: 12,
  },
  svButtonRow: {
    flexDirection: 'row',
    gap: 14,
  },
  svButton: {
    paddingVertical: 14,
    paddingHorizontal: 36,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  svPromptActionButton: {
    width: '100%',
    minWidth: 0,
    paddingHorizontal: 18,
  },
  svButtonYes: {
    backgroundColor: '#34C759',
  },
  svButtonRedo: {
    backgroundColor: '#FF9500',
  },
  svButtonNo: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  svButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  ttsOptionSection: {
    width: '100%',
    marginBottom: 14,
  },
  ttsVoiceButton: {
    width: '47%',
    paddingHorizontal: 8,
  },
  styleExamplesBox: {
    width: '100%',
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    gap: 8,
  },
  styleExamplesHeader: {
    width: '100%',
  },
  styleExamplesTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  styleExamplesSubtitle: {
    marginTop: 2,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.65)',
  },
  styleExampleButton: {
    width: '100%',
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  styleExampleLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  styleExampleText: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  styleVoiceBadge: {
    marginTop: 2,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.75)',
  },
  ttsVoiceGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  appModeStack: {
    width: '100%',
    gap: 12,
  },
  appModeButton: {
    width: '100%',
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  appModeDescription: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.78)',
  },
  ttsOptionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.85)',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  ttsOptionLabelHighlight: {
    alignSelf: 'center',
    fontSize: 15,
    color: '#FFD60A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 214, 10, 0.6)',
    backgroundColor: 'rgba(255, 214, 10, 0.12)',
    textAlign: 'center',
    overflow: 'hidden',
  },
  ttsOptionButtonSelected: {
    backgroundColor: '#34C759',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  ttsOptionButtonIdle: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  ttsContinueButton: {
    backgroundColor: '#2E86DE',
    minWidth: 180,
  },
  cloneHint: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  svScoreContainer: {
    marginTop: 28,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    width: '100%',
  },
  svScoreLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.6)',
    letterSpacing: 2,
    marginBottom: 14,
    textTransform: 'uppercase',
  },
  svScoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginBottom: 18,
  },
  svScoreItem: {
    alignItems: 'center',
  },
  svScoreItemLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.5)',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  svScoreValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#ffffff',
  },
  svStopButton: {
    backgroundColor: '#FF3B30',
    paddingVertical: 14,
    paddingHorizontal: 36,
    borderRadius: 14,
    shadowColor: '#FF3B30',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 5,
  },
  svStopButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  ttsModeButton: {
    marginTop: 14,
    backgroundColor: '#2E86DE',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  ttsModeButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  ttsInput: {
    width: '100%',
    minHeight: 96,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    color: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 12,
  },
  ttsSpeakButton: {
    backgroundColor: '#34C759',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  ttsSpeakButtonDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  ttsSpeakButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  aiChatResetButton: {
    minWidth: 120,
  },
  keyboardAccessory: {
    backgroundColor: '#1f2937',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.15)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  androidKeyboardAccessoryWrapper: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
    elevation: 100,
  },
  keyboardAccessoryAndroid: {
    position: 'absolute',
    left: 24,
    right: 24,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderTopWidth: 1,
  },
  keyboardAccessoryButton: {
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  keyboardAccessoryButtonDisabled: {
    opacity: 0.5,
  },
  keyboardClearButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  keyboardSpeakButton: {
    backgroundColor: '#34C759',
  },
  keyboardDoneButton: {
    backgroundColor: '#2E86DE',
  },
  keyboardAccessoryButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  skipNarrationButton: {
    alignSelf: 'center',
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  skipNarrationButtonText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
});

/** The app with the cards that can show over any screen (the notification permission card). */
function AppWithOverlays(): React.JSX.Element {
  return (
    <>
      <App />
      <NotificationExplainerHost />
    </>
  );
}

export default AppWithOverlays;
