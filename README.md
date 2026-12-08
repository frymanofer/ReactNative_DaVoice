# React Native Voice AI On Device by DaVoice

[License](LICENSE) · [Model and Voice Asset Notice](MODEL_NOTICES.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)

On-Device, complete Voice AI for React Native. Including <a href="https://davoice.io/speaker-recognition" target="_blank" rel="noopener noreferrer"><strong>speaker identification</strong></a>, <a href="https://davoice.io/speaker-recognition" target="_blank" rel="noopener noreferrer"><strong>speaker verification</strong></a>, <a href="https://davoice.io/wake-word" target="_blank" rel="noopener noreferrer"><strong>wake word detection</strong></a>, **speech to text**, and **text to speech** on **iOS** and **Android**.

This repository shows how to build a full **on-device voice AI** experience in React Native with DaVoice. Instead of stitching together separate mobile voice packages that often conflict around microphones, audio routing, speech sessions, and iOS behavior, this solution is designed to run the full voice pipeline in a coordinated way:

- <a href="https://davoice.io/speaker-recognition" target="_blank" rel="noopener noreferrer"><strong>Speaker Identification / Speaker Verification</strong></a> - onboarding and real-time
- <a href="https://davoice.io/wake-word" target="_blank" rel="noopener noreferrer"><strong>Wake word / keyword detection / Hotword</strong></a> - Real time Wake Word detection. **Supports real time speaker verified and isolation**.
- **Speech to Text / Real time ASR** - Real time ASR, Supports all languages. **Supports real time speaker verified and isolation**.
- **Voice Cloning / Text to Speech** - Cloning any voice any language.
- **On-device Text to Speech** - Human like text to speech, quality bits top cloud providers. Supports all cloned voices.
- **Smooth audio flow between all voice components** - Audio session handling across the flows.
- React Native support for iOS and Android

For teams searching for **React Native text to speech**, **React Native speech to text**, **React Native wake word**, **React Native speaker identification**, or **React Native speaker verification**, this repository is intended as a full on-device solution rather than a single isolated feature.

By [DaVoice.io](https://davoice.io)

**Try it on your phone, no build needed:** [DaVoice: AI Car Voice Agent on Google Play](https://play.google.com/store/apps/details?id=io.davoice.voice2voice.caragent) (Android). It is the [`example_car_agent`](example_car_agent) app from this repository: say "Hey DaVoice" and talk to a simulated car, with everything running on the phone.

## Why this repository exists

Most mobile voice stacks break down when you try to combine:

- wake word detection with live ASR
- speaker verification with speech recognition
- iOS audio routing with always-listening experiences
- React Native wrappers from different vendors

This repository demonstrates a unified **React Native voice AI** flow that avoids the usual integration problems, especially on iOS where microphone ownership, interruptions, ducking, output routing, and speech-session coordination often become the real problem.

The example app shows how to:

- start from speaker identificaiton onboarding - or use a saved verification signature.
- Move to an always-listening wake word - configurable: with speaker identification or without.
- pause wake word detection at the right moment.
- transition into speech recognition.
- speak back using on-device TTS.
- resume the voice pipeline cleanly.

## Core capabilities

### 1. <a href="https://davoice.io/integration-guides-wake-word/react-native" target="_blank" rel="noopener noreferrer">React Native wake word detection</a>

Use custom wake words and keyword spotting locally on the device. This is useful for hands-free experiences such as assistants, smart controls, in-car flows, accessibility, healthcare workflows, industrial apps, and branded voice triggers.

Also known as:

- wake word detection
- keyword spotting
- hotword detection
- trigger word detection
- phrase spotting
- voice trigger

### 2. <a href="https://davoice.io/speaker-recognition" target="_blank" rel="noopener noreferrer">React Native speaker identification and speaker verification</a>

The example supports speaker onboarding and reuse of a saved speaker signature. You can choose to:

- skip speaker verification
- create a new speaker signature
- reuse a saved signature
- redo onboarding and replace the old signature

That makes it possible to gate wake-word flows or speech-to-text flows by the onboarded speaker.

To get the best results of Speaker Verification signature please use the following in your onboarding:

> [Wake Word], Please send a message to my friend. How's the weather going to be today? Please set a timer for three minutes. Can you play some music for me?

And if you want to make it even stronger add:

> Every morning, I enjoy a fresh cup of coffee while watching the beautiful sunrise.

For example - the following is a perfect onboarding:

> "Hey Coach, Please send a message to my friend. How's the weather going to be today? Please set a timer for three minutes. Can you play some music for me? Every morning, I enjoy a fresh cup of coffee while watching the beautiful sunrise."

### 3. React Native speech to text on device

After wake word detection, the app transitions into real-time speech recognition. The example demonstrates flow control between wake word and STT, including pausing detection to reduce conflicts and improve user experience.

This matters because in real products the hard part is not only speech recognition accuracy. The hard part is the orchestration between:

- microphone capture
- wake word state
- ASR start timing
- TTS playback
- re-entry into listening mode

### 4. React Native text to speech on device

The example includes high-quality on-device TTS with multiple voice and model choices. It supports interactive voice flows where the app can speak, pause recognition, and then return to listening.

For teams searching for **React Native text to speech on device** or **offline TTS for React Native**, this repository shows how TTS fits into a complete mobile voice stack instead of existing as a disconnected feature.

## What makes this different

- **Full voice pipeline**: wake word, speaker verification, speech to text, and text to speech in one React Native flow
- **On-device processing**: designed for offline-first or privacy-sensitive products
- **Cross-platform**: iOS and Android
- **Audio-session aware**: built around the reality of mobile audio routing and interruptions
- **Better flow control**: the example intentionally pauses wake word detection before speech recognition to improve reliability and user experience
- **Designed for real apps**: not just a single-feature demo

## Example app flow

The implementation in [example/App.tsx](./example/App.tsx) demonstrates a complete voice journey:

1. Request microphone permissions.
2. Optionally onboard a speaker or reuse a saved speaker signature.
3. Start wake word detection.
4. Detect the wake phrase.
5. Pause detection so the app can transition cleanly to speech recognition.
6. Optionally enforce the onboarded speaker.
7. Start real-time speech to text.
8. Speak back with on-device TTS.
9. Resume the listening experience.

It also includes:

- sharing recorded wake-word audio
- TTS voice/model selection
- TTS test mode
- saved speaker enrollment handling
- iOS audio-routing configuration hooks

## Why this matters for iOS

A lot of voice packages appear to work in isolation but fail when combined on iOS. Common issues include:

- the microphone is already owned by another voice component
- text to speech interrupts recognition badly
- wake word and ASR compete for audio
- audio routing changes between speaker, earpiece, Bluetooth, and CarPlay
- apps behave differently in foreground, background, or after interruptions

This repository is specifically valuable because it tackles those integration edges in a single React Native voice architecture.

## Repository structure

- [README.md](./README.md): main overview for the full voice AI solution
- [example/README.md](./example/README.md): how to run and understand the demo app
- [example/App.tsx](./example/App.tsx): top-level screen container and app orchestration
- [example/src/README.md](./example/src/README.md): detailed map of the extracted example source modules
- [example/src/appflow.ts](./example/src/appflow.ts): shared app constants and UI-oriented flow helpers
- [example/src/initialization/](./example/src/initialization): startup, permission, and speech-init helpers
- [example/src/stt/](./example/src/stt): STT transcript merge logic and speech callback registration
- [example/src/tts/](./example/src/tts): TTS constants, model assets, and intro speech flow
- [example/src/wakeword/](./example/src/wakeword): wakeword config, listener wiring, bootstrap, capture, and share helpers
- [example/src/speaker_verification/](./example/src/speaker_verification): speaker onboarding and verification helpers
- [example/src/aichat/](./example/src/aichat): Gemini request helpers and AI-chat speech/session helpers
- [docs/react-native-speaker-identification.md](./docs/react-native-speaker-identification.md): focused page for speaker identification / verification
- [docs/react-native-wake-word-detection.md](./docs/react-native-wake-word-detection.md): focused page for wake word / keyword spotting
- [docs/react-native-speech-to-text.md](./docs/react-native-speech-to-text.md): focused page for ASR / STT
- [docs/react-native-text-to-speech.md](./docs/react-native-text-to-speech.md): focused page for TTS

## New example source structure

The example app used to keep most of the voice logic in one very large `example/App.tsx`. It is now split into feature-oriented modules so developers can copy only the parts they need into their own app.

### What stays in `example/App.tsx`

`App.tsx` is now mainly responsible for:

- React state and refs
- top-level orchestration between voice features
- prompt and screen transitions
- JSX and styles

### What moved into `example/src`

- `appflow.ts`
  - shared constants and UI-facing helpers such as speaker-verification thresholds and display-score mapping
- `initialization/`
  - startup and permission helpers
  - speech-library initialization
  - TTS model-selection prompt flow
- `stt/`
  - STT partial/final transcript merging
  - `Speech.onSpeech...` callback registration
  - Android-specific STT initialization guard behavior
- `tts/`
  - TTS constants and model assets
  - reusable intro speech flow after wakeword detection
- `wakeword/`
  - wakeword configuration
  - listener attach/detach helpers
  - wakeword bootstrap/start/pause/resume helpers
  - wakeword recording capture and sharing helpers
- `speaker_verification/`
  - enrollment file load/save
  - onboarding flow
  - verification runtime helpers
- `aichat/`
  - Gemini request helpers
  - AI-chat speech queue/session reset helpers

### Why this structure is important

This makes the example easier to maintain, but more importantly it makes it easier for other developers to take only the feature they care about:

- if you only want wakeword, start with `example/src/wakeword/`
- if you only want speaker verification, start with `example/src/speaker_verification/`
- if you only want STT + TTS orchestration, start with `example/src/stt/`, `example/src/tts/`, and `example/src/initialization/`
- if you want the Gemini voice-chat layer, start with `example/src/aichat/`

For a more detailed breakdown of the extracted modules, see [example/src/README.md](./example/src/README.md).

## Running the demo

See [example/README.md](./example/README.md) for setup and demo notes.

If you enable Gemini-backed AI chat in the example app, do not commit a real `GEMINI_API_KEY` into this public repository. For the demo, prefer a local git-ignored config file over a hard-coded key. For production, prefer a backend proxy or short-lived token flow instead of shipping a permanent key in the mobile client.

The voice and wake-word models (`*.dm`, `*.onnx`) are stored with [Git LFS](https://git-lfs.com). Install Git LFS before cloning, or run `git lfs pull` after cloning; without it the model files are small pointer files and the app cannot load them.

In short:

```bash
git lfs install          # once per machine
git clone https://github.com/frymanofer/ReactNative_DaVoice.git
cd ReactNative_DaVoice
git lfs pull             # the real model files
cd example
npm install
npx react-native run-android
```

For iOS (after the same clone and `git lfs pull`):

```bash
cd example
npm install
cd ios && pod install
cd ..
npx react-native run-ios
```

## Who this is for

This repository is relevant if you are building:

- a React Native voice assistant
- a hands-free mobile workflow
- an on-device AI assistant
- a voice-first accessibility flow
- a healthcare or enterprise voice workflow
- an in-car or field-service voice interface
- a branded app with custom wake words
- a privacy-sensitive speech interface that should avoid cloud dependency

## SEO summary

This repository targets the following use cases and search intents:

- React Native speaker identification
- React Native speaker verification
- React Native wake word
- React Native keyword spotting
- React Native hotword detection
- React Native speech to text
- React Native offline speech to text
- React Native text to speech
- React Native offline text to speech
- React Native on-device voice AI
- iOS and Android voice AI for React Native

## Learn more on davoice.io

- [React Native voice AI agent tutorial (on-device LLM)](https://davoice.io/voice-agent-guide/react-native)
- [Expo voice AI agent tutorial](https://davoice.io/voice-agent-guide/expo)
- [On-device voice-to-voice AI agent SDK](https://davoice.io/voice-agent-sdk): wake word, speech to text, a local LLM with tool calling and text to speech, with no per-token API fees
- [React Native wake word detection guide](https://davoice.io/integration-guides-wake-word/react-native)
- [Wake word benchmark](https://davoice.io/wake-word-benchmark): two independent customer studies, DaVoice vs. commercial engines and openWakeWord
- [On-device speech to text SDK](https://davoice.io/speech-to-text): real-time and offline, no per-minute fees
- [On-device text to speech SDK and TTS API](https://davoice.io/text-to-speech): natural voices and voice cloning, no per-character fees
- [Run an LLM on the phone for a voice agent](https://davoice.io/voice-agent-guide/on-device-llm)
- [On-device tool calling for voice agents](https://davoice.io/voice-agent-guide/tool-calling)
- [Free online text to speech](https://davoice.io/free-text-to-speech): free and unlimited, with no sign-up, no login and no subscription. Natural AI voices in 11 languages, voice cloning, MP3 and WAV download, generated in your browser
- [Pricing](https://davoice.io/pricing): free license for proof-of-concept, academic and non-commercial projects

## Contact

For licensing, custom wake words, speaker models, deployment help, or production integration support:

- Website: [https://davoice.io](https://davoice.io)
- Email: `info@davoice.io`
