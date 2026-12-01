# How-to: the DaVoice example app (Expo)

> For: another Claude agent that will use, test or extract parts of the **Expo** version of the
> example app (`expo/`). Everything here was checked against the code (last update: 2026-12-01,
> `react-native-davoice-llm` 1.0.22 (the round-23 agent core; it includes every feature marked
> "development core" in 2.3, plus Local confidence, 2.6), `react-native-davoice` 1.0.144,
> `react-native-wakeword` 1.1.176, Expo SDK 56 (56.0.3) with React Native 0.85.3). File paths are
> relative to `expo/`. A Brazilian Portuguese version is in `portugueseHowTo.md`.
>
> **Same app as `../example/`:** `src/` is identical to the React Native example (only
> `src/tts/languagePacks.generated.ts` differs, see 1.5), and `App.tsx` differs only in the
> DaVoice license key, because each app has its own app ids and a key bound to them (1.1, 4). The
> app's behaviour, the demos and the tests are the same. The React Native guide is
> `../example/englishHowTo.md`. What is specific to Expo: how to run and build it (1.1), how the
> native files get into the app (config plugins, 1.6), and what is inside the app versus
> downloaded (1.5: in Expo no TTS voice is built in: English uses the speech library's built-in voice, every other language downloads its pack).

> **Status: test models, still in training.** The car demo's on-device model ("DaVoice
> Automotive Agent 0.6B (g12w)", checkpoint `g12w_it1`, the default since 2026-12-01) is **a test
> model, not a finished product**, and it is still being trained. Measured with the same core and
> settings as the app:
> - on **492 new car commands** from an independent set: **441 (89.6%)** ended in exactly the
>   right action (tool and arguments), **10 (2.0%)** ran a wrong action, and **none** ran the
>   opposite action ("open" for "close");
> - in **long conversations (169 turns)**: **157 (92.9%)** were right and **4** ran a wrong action;
> - on a Galaxy S20 the first start with the pre-warmed state (2.1) takes about **2.5–2.8 s**,
>   versus about **45 s** without it.
>
> The previous default, `g3c_it3639`, stays in the model picker. Every car action is
> **simulated** and checked by the app before it runs (guards, 2.3), and the **Local confidence**
> setting (2.6) can hold back uncertain commands. Treat the results as a preview of the voice
> pipeline, not as final accuracy.

The app demonstrates a voice assistant that runs on the device itself:

- wake word;
- speaker verification (speaker identification);
- speech recognition (STT) and speech synthesis (TTS), with voice cloning;
- two local AI demos (an LLM on the device) with tools:
  - **Car demo:** a simulated Volkswagen car (windows, doors, locks, trunk, climate, navigation,
    radio...);
  - **Calories demo:** a calorie tracker and personal memory.

Packages used (`package.json`):

| Package | Version | What for |
|---|---|---|
| `react-native-wakeword` | 1.1.176 | wake word + speaker verification (onboarding and verification); its microphone foreground service (3.5) |
| `react-native-davoice` | 1.0.144 | STT + TTS (`Speech`), voice cloning, speaker filter on STT |
| `react-native-davoice-llm` | 1.0.22 | on-device LLM, `Agent` (a whole assistant turn), tools, call guards, command scope, Local confidence |
| `react-native-fs` | ^2.20.0 | files: voice signature, downloaded models and language packs, saved prompt states, the agent's database |
| `expo`, `expo-dev-client`, `expo-build-properties` | ~56.0 | Expo prebuild / EAS Build, the development client, Android `minSdkVersion` 29 and `arm64-v8a` only |
| `react-native` | 0.85.3 | (React 19.2.3) |

What is built into the app and what is downloaded (and how to change it): see 1.5. Moving the
components into another app, step by step: see 4.

---

## 1. Using the app, step by step

### 1.1 Run the app

```bash
git lfs install             # once per machine: the models (*.dm, *.onnx) are stored with Git LFS
git lfs pull                # in the cloned repo: replaces LFS pointer files with the real models
cd expo
npm install                 # postinstall: patch-package, a Git LFS check, and local.config.ts from its template
cp local.expo.config.example.js local.expo.config.js   # app name, Android package, iOS bundle id (git-ignored)
npx expo prebuild --clean   # generates android/ and ios/ and runs the config plugins (1.6)
npx expo run:android        # or: npx expo run:ios (builds, installs and starts Metro)
```

- **`android/` and `ios/` are generated** (git-ignored) by `npx expo prebuild`. The config
  plugins copy the native files (models in `assets/models/local/`, the speech word list, the
  voice recorder module) into them **only during prebuild**.
  - Run `npx expo prebuild --clean` again after changing dependencies, `app.config.js`,
    `local.expo.config.js`, the plugins, `assets/models/local/` or `assets/stt_bias_conf/`.
  - Otherwise a build ships whatever the old folders contain. On 2026-11-12 an old
    `android/` shipped an outdated English model and no pt-BR model at all.
  - Check what will ship: `ls -la android/app/src/main/assets/` and
    `find ios -path '*/DaVoiceModels/*' -type f`.
- **Android release APK:** `cd android && ./gradlew :app:assembleRelease` (about 108 MB,
  measured 2026-12-01; it was about 670 MB with the English and pt-BR voices inside and every
  CPU architecture). No TTS voice is inside: every language downloads its pack (1.5).
  - Android builds **`arm64-v8a` only** (`buildArchs` of `expo-build-properties` in
    `app.config.js`): phones, no 32-bit or emulator libraries. For an x86_64 emulator, add
    `'x86_64'` there and run prebuild again.
  - After changing only the agent packs (`agent/`, `agent_automotive/`), make sure the JS
    bundle was rebuilt (`./gradlew clean` first if in doubt).
- **iOS:** prebuild runs `pod install`. If it stops with an encoding error, run
  `cd ios && LANG=en_US.UTF-8 pod install`.
- **EAS Build:** `eas build --platform android --profile preview` (an APK) or
  `--profile production`; `eas.json` has the profiles.
  - EAS builds from git and runs prebuild itself, so commit `assets/models/local/` and
    `assets/stt_bias_conf/`.
  - `.easignore` decides what is uploaded. It leaves out `assets/models/*.dm` (nothing
    `require()`s an encoder any more). If you build a language into the app (1.5), let its
    encoder through with `!assets/models/<encoder>`.
- **App id:** `io.davoice.expo.example` (Android `applicationId` and iOS bundle id), both in
  `local.expo.config.example.js` and in the committed default of `app.config.js`. The React
  Native example uses its own ids (`io.davoice.example`), so both can be installed side by side.
  - **The demo license key only works for these ids.** DaVoice keys are version 2 (`DV2.…`):
    signed and bound to the product, the platform and the exact app id. One key works for all
    three libraries (wake word, speech, LLM); `App.tsx` passes the same key to each.
  - If you change `androidPackage` or `iosBundleIdentifier` in `local.expo.config.js` without a
    new key, the libraries reject the license: the app shows "License not valid: Please contact
    info@davoice.io for a new license" and stops. For another app id, ask DaVoice
    (info@davoice.io) for a key (4, step 2).
- **Tests:** `npm test` (jest with `@react-native/jest-preset`, which React Native 0.85 needs;
  binary assets are stubbed by `jest/assetStub.js`).
- JS logs on Android: `adb logcat | grep ReactNativeJS`.
- Your own Gemini / search / USDA keys go in `local.config.ts` (git-ignored).

### 1.2 Startup flow

1. **Language.** The first screen asks for the language: English, Português do Brasil,
   Português de Portugal, German, Greek, Spanish, French, Italian, Dutch, Danish or Swedish.
   - **No voice model is copied into the Expo app** (`bundled: []`); every language is a language
     pack of about 136–168 MB (pt-BR about 167 MB). Choosing a language whose pack is not on the
     phone opens the **Downloading language pack** screen (progress, MB, Retry, Back); the app
     continues when the download is complete (`selectAppLanguage` in `App.tsx`). Details and
     configuration: 1.5.
   - **English starts right away:** on a fresh install (Galaxy S20, 2026-12-01) choosing English
     went straight on with no download, speaking with `react-native-davoice`'s own built-in
     English voice (`languageFile()` in `src/tts/index.ts` has no pack, so the library gets no
     model file). The English button still shows "⬇ 167 MB" for the optional English pack.
   - Hebrew is supported in the code but hidden from this screen (`hidden: true` in
     `APP_LANGUAGES`), and it is not downloadable (its voice is for
     non-commercial use only).
   - The choice sets:
     - the TTS model (e.g. `model_ex2_rich_kate.dm` for English,
       `model_ex2_portuguese_brv3.dm` for pt-BR; downloaded, see 1.5);
     - the voice-cloning encoder (`embedder_*.dm`, which goes with its model);
     - the STT locale (`en-US`, `pt-BR`, ...);
     - the language the LLM replies in;
     - the agent pack's language (`agent/` or `agent/pt-BR/`, and the same under
       `agent_automotive/`).

   Configuration: `APP_LANGUAGES` in `src/appflow.ts` (the languages offered) and
   `language_packs.json` (the files of each language; see 1.5).
2. **Microphone permission.** Accept (on iOS also speech recognition).
3. **Loading.** The app loads the wake word and STT/TTS. On Android "Preparing voice
   demo..." can show for a few seconds.
4. **Spoken introduction.** The narration is in `src/narration.ts`, one entry per
   language.
5. **Voice.** You can:
   - pick a built-in voice;
   - pick a voice you cloned earlier;
   - **clone a new voice** from a recording (`src/tts/voiceClone.ts`).
6. **Speaker verification** (details in 1.3). Three options: create a new voice signature,
   use the saved one, or skip.
7. **Wake word.** The narration says "Now say the wake word…". This example's wake word is
   **"Hey Coach"** (model `hey_coach_model_28_22012026b.dm`), in every language.
   - Once the screen says "Say the wake word…", a **Start without the wake word** button is
     shown, in release builds too (since 2026-12-01). It runs the same path as a heard wake word
     (the same `keywordCallback`), for anyone who can't say it.
8. **Mode**, after the wake word:

| Mode | What it does |
|---|---|
| **Local AI · Car demo** | STT → on-device Automotive Agent → TTS, with the simulated car |
| **Local AI · Calories demo** | STT → on-device Personal Agent → TTS, with the calorie tracker and memory |
| Full AI Chat | STT → Gemini (cloud) → TTS. Needs a valid Gemini key. |
| Combined STT + TTS | you speak and hear the text back |
| STT Only | shows the transcript only |
| Type to TTS | you type and the app speaks |

To get back to the mode choice, use the app's back button (`goBackToModeSelection` in
`App.tsx`).

### 1.3 Speaker verification: setup and why it matters

**What it is:** the app records a *voice signature* of the owner (enrollment) and then
compares every utterance against it.

**How to do the onboarding in the app:**
1. At the speaker-verification step, choose **create a new signature**.
2. The app collects **5 speech samples** (`SV_ONBOARDING_SAMPLE_COUNT` in
   `src/appflow.ts`). Say natural sentences, one per sample, in a quiet room, at the
   distance you normally hold the phone.
   - Suggested text (from the README): *"Hey Coach, Please send a message to my friend.
     How's the weather going to be today? Please set a timer for three minutes. Can you
     play some music for me? Every morning, I enjoy a fresh cup of coffee while watching
     the beautiful sunrise."*
3. The signature is saved to `Documents/sv_enrollment.json`
   (`writeEnrollmentJsonToFile` in `src/speaker_verification/onboarding.ts`). Next time,
   choose **use the saved signature**.
4. When it is done, the app enrolls the speaker live in the wake word **and** in STT
   (`applySpeakerVerificationChoice` in `App.tsx`):
   ```ts
   await wakewordInstance.addSpeaker(SV_SPEAKER_ID, enrollmentJsonPath); // react-native-wakeword
   await Speech.addSpeaker(SV_SPEAKER_ID, enrollmentJsonPath);           // react-native-davoice
   ```
   If the user skips, the app calls `setSpeakers([])` on both. An empty list turns the
   filter off.
5. Decision threshold: `SV_DECISION_THRESHOLD` in `src/appflow.ts` (0.34 on Android, 0.35
   on iOS).

**Why it matters, especially in a car.** Without verification, any voice nearby can command
the assistant: a passenger, the radio, someone outside the window. With verification on:
- the wake word only fires for an enrolled voice;
- every STT result says **who** spoke: `speakerIds` (every verified speaker in the
  sentence) and `speakerId` (the latest). See `SpeechResultsEvent` in
  `react-native-davoice`.

**This example already does it for the doors.** The door tools `open_door` and `unlock_car`
declare an authorization scope in `src/car/carToolDefinitions*.json`:
```json
"execution": { "authorization": { "scope": "door_locks", "message": "Unlock the car?" } }
```
The agent core **never runs** such a tool without a "yes" from the app. It sends an
`authorizeTool` request to `onRequest`, and `isToolAuthorized` in `src/agent/LocalAgent.ts`
answers with `ownerMayAct()` (`src/speaker_verification/currentSpeaker.ts`):
- speaker verification **off** (skipped): allowed (it's a demo);
- verification **on**: allowed only if the enrolled owner was verified in this request.
  Another voice gets "not authorized", and nothing opens.

Other scopes are refused unless listed in `AUTHORIZED_TOOL_SCOPES` (empty). For a plain
yes/no confirmation without a speaker check, a tool declares `execution.confirmation`
instead; the example does this for `send_message`, where the app shows a dialog.

### 1.4 Sample commands

Say "Hey Coach" (or tap **Start without the wake word**), wait for the app to listen, then
say a command.

- **Car demo, English:**
  - windows: "open the rear right window", "close the front left window", "open the
    passenger window halfway", "close all the windows", "open the back windows";
  - doors and locks: "open the rear left door", "close the doors", "lock the car", "unlock
    the driver's door";
  - trunk and steering wheel (g12w only): "open the trunk", "close the front trunk", "turn on
    the steering wheel heater";
  - climate: "set the temperature to 22 degrees", "two degrees warmer", "set the passenger
    side to 20", "fan on level three", "turn on the windshield defrost";
  - media: "play some jazz", "tune to 98.5 FM", "turn the volume up";
  - navigation: "take me home", "how long until we get there?", "find a gas station on the
    way";
  - status: "how much range do I have?".
- **Car demo, Brazilian Portuguese** (the main language of this model):
  - "abre o vidro traseiro direito", "fecha o vidro do carona", "abre os vidros de trás";
  - "abre a porta traseira esquerda", "tranca o carro", "destranca a porta do motorista";
  - "abre o porta-malas", "liga o volante aquecido" (g12w only);
  - "coloca o ar em vinte e dois graus", "deixa o lado do passageiro em vinte",
    "coloca 20 graus pro motorista e 23 pro passageiro";
  - "liga o desembaçador do para-brisa", "sintoniza noventa e oito vírgula cinco",
    "me leva pra Campinas", "quanto tempo falta?";
  - "desfaz" (undoes the last car request).
- **Incomplete requests (the app should ask):**
  - "open a window" → "Which window?";
  - "turn on the defrost" → "Front or rear?";
  - "heat the seats" → "Which seat: yours, the passenger's, or both?".
- **Calories demo:**
  - "I had two eggs";
  - "how many calories today?";
  - "undo".
- **Conversation and knowledge (both demos):**
  - "who are you?" (fixed reply from the pack's `fixedReplies`);
  - "what can you do?" / "what can you do in the car?": with g12w the model answers itself
    through `describe_features` (2.2) with the pack's capability reply, which begins "I can do
    the following car operations:" (pt-BR: "Posso fazer as seguintes operações no carro:");
  - "tell me a fun fact about Brazil": the model hands it over; with no remote model set up,
    the app answers with the message in 2.2.

---

### 1.5 What ships in the app and what is downloaded

Only what every user needs is inside the app. The large files are downloaded the first time
they are needed (never at install) from DaVoice's Cloudflare R2
(`https://pub-27f94b1602c647ab95a601086cf52820.r2.dev`), and each one is checked by sha256.

| What | Where | When |
|---|---|---|
| Wake word (`hey_coach_model_28_22012026b.dm`), speaker verification (`sv.dm`) | in the app (`assets/models/local/`, the only models there; copied in by the config plugin, 1.6) | always |
| Speech recognition word lists (`assets/stt_bias_conf/words_flattened.txt`, `words_flattened.pt-BR.txt`) | in the app (copied in by the config plugin, 1.6) | always |
| Agent packs (`agent/`, `agent_automotive/`), car tools JSON, narration | in the app | always |
| TTS model + voice-cloning encoder of **every** language: English (`model_ex2_rich_kate.dm` + `embedder_en.dm`), Brazilian Portuguese (`model_ex2_portuguese_brv3.dm` + `embedder_brv3.dm`), pt-PT, de, es, fr, it, nl, da, sv, el; 136–168 MB each (en, pt-BR: about 167 MB) | R2 `language-packs/<file>` → phone `Documents/language_packs/<language>/` | the first time the language is chosen |
| On-device models (GGUF, about 382 MB each): Automotive Agent `auto23_g12w_it1` (car default) and `auto16_g3c_it3639`, Personal Agent `ft7f2_it900` | R2 `agent-llm/<file>` → phone `Documents/local_llm/models/` | the first time the demo opens with that model |
| Pre-warmed state of the Automotive Agent, English or pt-BR (g12w: about 460 MB; g3c: about 430 MB) | R2 `agent-llm/prewarm/<file>` → next to the model | with the model, for the app's language |

**Configuration of the language files: `language_packs.json`** (in `expo/`):

```json
{
  "baseUrl": "https://pub-27f94b1602c647ab95a601086cf52820.r2.dev/language-packs",
  "bundled": [],
  "nativeModelsDir": "assets/models/local",
  "languages": {
    "fr": {
      "model":    { "file": "model_ex2_french.dm", "bytes": 144455696, "sha256": "7c8044b4…" },
      "embedder": { "file": "embedder_fr.dm",      "bytes": 22320622,  "sha256": "31d7787d…" }
    }
  }
}
```

- `bundled`: the languages built into the app; **empty in Expo** (since 2026-12-01), so every
  language in `languages` is downloaded from `baseUrl/<file>`. (The React Native example still
  bundles English and pt-BR.)
  - To build a language in anyway, add its id to `bundled`, put its TTS model in
    `assets/models/local/` and its encoder in `assets/models/`, add `!assets/models/<encoder>`
    to `.easignore`, and run `npx expo prebuild --clean`. Each one adds about 136–168 MB to
    the app.
  - `"nativeModelsDir"` is what makes this Expo: Expo's config plugin copies that folder into
    the native app, so a built-in model is loaded by its file name (a `require()` would make
    Metro ship it a second time).
  - To make a language a download, remove it from `bundled`. Its files must be on R2 under
    `language-packs/` with the same names.
- Nothing else needs editing. Metro only ships files that appear in a static `require()`, so
  the app can't read the JSON at runtime. Instead, `metro.config.js` runs
  `scripts/generate-language-packs.js` on every bundle (dev server, Android release, iOS). It
  writes `src/tts/languagePacks.generated.ts` with the built-in models' file names, the
  encoders' `require()`s and the file table of all languages. The generator is the same file
  as `../example/scripts/generate-language-packs.js`: keep the two identical.
  - A wrong config (unknown language, missing file, wrong size) stops the build with a
    message.
  - Run it by hand: `node scripts/generate-language-packs.js`.
  - After replacing a file in `assets/models/`, run it with `--rehash` (it updates `bytes`
    and `sha256`), then upload the new file to R2 with the same name.
- Code:
  - `src/tts/languagePacks.ts`: download (to a temporary file, then sha256, then moved into
    place), free-space check, cancel, and a check on start (file present with the right size);
  - `src/tts/index.ts`: `languageFile()` picks the built-in file, else the downloaded one;
  - `App.tsx`: `selectAppLanguage` and the download screen.
- The speech library takes a downloaded file's absolute path the same way as a built-in
  asset (Android and iOS).
- The voice-cloning encoder now comes with the language pack (a file path), so nothing
  `require()`s an `embedder_*.dm`; the files left in `assets/models/` are not shipped.

**The on-device models and pre-warmed states** are listed in `src/local_llm/constants.ts`
(`url`, `sizeBytes`, `sha256`, and `prebuiltStates` per language). The demo's loading screen
downloads the model and the pre-warmed state of the app's language together, with one
progress bar (2.1). A pre-warmed state is valid **only while the prompt is byte-identical** to
the one it was made with: the same model file, agent pack, tools, tool order, tool wording and
configure keys that change the prompt (for g12w: `carToolsExtra`, `featuresTool`, the
`promptOrder`). Anything else and the first start just warms up on the phone, which is slower
(about 45 s on the S20). After such a change, make new states on a phone (the app saves one
after its first warm-up), upload them, and update their `sha256` and `sizeBytes`.

**Remote voice manifest** (development, 2026-11-12): installed apps can get new voice files
without an app update.
- At start the app fetches `<baseUrl>/manifest.json` in the background. It is used only when
  its Ed25519 signature verifies with the public key in `src/tts/languagePacks.ts` (DaVoice
  keeps the private key outside every repository), its schema is one the app reads, and every
  entry is valid (file name, size, sha256). Anything else: the built-in config.
- It can only change which voice files a downloaded language uses: never code, never the
  on-device LLM, never a built-in language. The files still come from the same folder and are
  sha256-checked.
- Each version is stored in its own folder (`language_packs/<language>/<version>/`) and used
  only once both files are complete; the last version that loaded (`markLanguagePackWorking`)
  is kept, and a new version that fails to load is rolled back (`rollbackLanguagePack`).

**Hosting rules:**
- Upload first, then check every public URL (HTTP 200, the download's sha256), and only then
  put a URL into the app. Never guess a URL.
- Before deleting a file from R2, make sure no app lists it any more (RN, Expo and Flutter).
  An install that already has a file keeps using it.

**The React Native example** (`../example/`) uses the same files, R2 folder and generator; its
built-in models (English and pt-BR are still built in there) are `require()`d from
`assets/models/`. **Flutter** works the same way too (`assets/language_packs.json`: the same
files). All three list the same on-device models and download the same pre-warmed states.

### 1.6 Expo native setup (config plugins)

`app.config.js` sets everything native; `npx expo prebuild` applies it to `android/` and `ios/`:

| Plugin | What it does |
|---|---|
| `expo-build-properties` | Android `minSdkVersion` 29, `buildArchs: ['arm64-v8a']` |
| `react-native-wakeword` | its Android Maven repository and the `RECORD_AUDIO` permission |
| `react-native-davoice-llm` | its Android Maven repository (on-device LLM) |
| `./plugins/withDaVoiceNativeAssets` | the Maven repositories of `react-native-wakeword` and `react-native-davoice`; copies every `.dm` / `.onnx` in `assets/models/local/` (now only `hey_coach_model_28_22012026b.dm` and `sv.dm`) plus the files in its `extraFiles` option (the two word lists) into the Android assets and the iOS bundle (`DaVoiceModels`) |
| `./plugins/withVoiceRecorder` | voice cloning's recording and audio-file picker: the app's native module `VoiceRecorder` (`plugins/voice-recorder/`, the same files as `../example`) |

**The speech recognition word lists** (`assets/stt_bias_conf/`) bias STT toward the words the
app expects (the phonetic alphabet, "two eggs", and since 2026-12-01 car command phrases such
as "set the temperature to", "turn on", "aquecimento do volante", "abre o porta malas").
- The speech library reads them **from the native app by file name**, not through Metro:
  `words_flattened.<locale>.txt` for the STT locale (e.g. `words_flattened.pt-BR.txt`), else
  `words_flattened.txt`.
- In Expo they reach the native app **only through the `extraFiles` option of
  `withDaVoiceNativeAssets`, at prebuild**. `app.config.js` lists both
  `assets/stt_bias_conf/words_flattened.txt` and `words_flattened.pt-BR.txt`. A list for
  another locale needs its own `extraFiles` entry and `npx expo prebuild --clean`; check with
  the `ls` / `find` commands in 1.1. (The React Native example adds the whole folder to its
  Android assets in `android/app/build.gradle`.)

`app.config.js` also sets the iOS microphone and speech recognition texts, the `audio`
background mode (`UIBackgroundModes`, so the wake word can keep listening and TTS can keep
speaking), and the `increased-memory-limit` entitlement the on-device LLM needs. App name and
ids come from `local.expo.config.js` (1.1). `README.md` has the step-by-step for adding these
plugins to your own Expo app; section 4 has the whole move.

**Android manifest:** the libraries' own manifests add `RECORD_AUDIO`, `FOREGROUND_SERVICE`,
`FOREGROUND_SERVICE_MICROPHONE`, `WAKE_LOCK` and others, plus the wake word's
`MicrophoneService` (type `microphone`) and the speech library's `PlaybackService`. This app
never starts either service (it listens only in the foreground, 3.5), but it does not remove
them from the merged manifest either. For a store build, see 3.5 and 4.

## 2. The local AI demos: what to expect and how to test them

### 2.1 The two demos, their models and the loading screen

| | Car demo | Calories demo |
|---|---|---|
| Model (default) | **DaVoice Automotive Agent 0.6B (g12w)** | **DaVoice Personal Agent 0.6B** |
| Agent pack (system prompt) | `agent_automotive/` (no calorie skill) | `agent/` + `agent/skills/calories/` |
| Tools | the simulated car (`src/car/`): 24 tools with g12w, 22 with g3c | calories, memory, web search |
| Card | Car card | Calories card |
| Database | `davoice_agent*_car.db` | `davoice_agent*.db` |

- **Implementation:** `src/local_llm/demo.ts` holds the current demo, and
  `LOCAL_LLM_DEMO_DEFAULT_MODEL` in `src/local_llm/constants.ts` sets each demo's model.
  - Car demo (since 2026-12-01): **DaVoice Automotive Agent 0.6B (g12w)**,
    `LOCAL_LLM_DAVOICE_AUTOMOTIVE_G12W` (checkpoint `g12w_it1`, h3d tool wording, about 382 MB,
    downloaded once and checked by sha256), with its pre-warmed state for English or Brazilian
    Portuguese (about 460 MB, downloaded with the model), so the first start skips the warm-up.
  - g12w's settings are g3c's plus:
    - **24 car tools:** the `vw_demo` profile plus `set_trunk` and `set_steering_wheel_heater`,
      in the catalog's order (`carToolsExtra`; the order it was trained with);
    - **`describe_features`** (`featuresTool: true`): the model answers "what can you do?"
      itself with the pack's capability reply;
    - **`replyReserve: 768`** (the core default is 1536): fewer tokens kept free for the reply,
      so the 6-turn history stays inside the 6144-token context in pt-BR;
    - **scope `domainWords`** for the trunk and the steering wheel heater
      (`CAR_TRUNK_DOMAIN_WORDS`), so those commands stay local (2.3);
    - **pre-warmed states** for en and pt-BR on R2 (valid only while the prompt is
      byte-identical, 1.5).
  - An install that had g3c picked for the car switches **once** to g12w
    (`carG12wSwitched` in `src/local_llm/ModelRegistry.ts`); a later manual pick (g3c included)
    is kept.
  - `g3c_it3639` ("DaVoice Automotive Agent 0.6B", the default from 2026-11-17) stays listed
    for comparison and rollback, with its own pre-warmed states (about 430 MB).
  - Calories demo: the Personal Agent, `ft7f2_it900` (unchanged). The app-wide default
    (`LOCAL_LLM_DEFAULT_MODEL`) is unchanged too.
  - The RN example, the Expo app and the Flutter example list the same models.
- **Other models:** each demo remembers its own pick from **Change** (model picker,
  `src/local_llm/ModelPicker.tsx`). The picker also lists the experimental C3 and A
  checkpoints (backups: not hosted, only when the file is copied into the models folder) and
  larger general models (Qwen2.5 1.5B/3B, Gemma 3n). The larger ones are slower.
  - Older Automotive entries (ft7c, ft7e, ft7f2, r4b_it100, r8d_it150) were removed. A phone
    that had one picked falls back to its demo's model.
  - Only one model is in memory at a time: picking another one replaces it.
  - Apart from the one-time g3c → g12w switch, a demo's earlier pick wins over a new default:
    on a phone where another model was picked in the car demo, pick the g12w entry in
    **Change** (or clear the app's data).
- **Loading screen:** after you pick a demo, the app shows its own loading screen with
  three steps until the model is ready:
  1. Download (progress bar; the model and, if it has one, its pre-warmed state, 1.5);
  2. Load into memory;
  3. Warm up.

  It shows the seconds spent in each step, and on an error, Retry and Back.
- **Chat screen:** only at "Ready" does the app switch to a clean screen with:
  - the conversation bar with the gear (2.5);
  - the car status (or the calories card) at the top;
  - **You said** (the live STT; "· not for me (ignored)" when the command scope ignored it);
  - **Reply** (what is spoken), and in the car demo the outcome of the last turn ("Executed",
    "Clarified", "Declined", "Routed to remote", "Ignored", "Answered") with the model score
    (2.6);
  - the model name with **Change**;
  - in the car demo, the **Local confidence** controls (2.6);
  - Reset Chat and Back.
- **Warm-up and the saved state:** the warm-up processes the system prompt (persona +
  tools: about 4,000 tokens for the g12w car demo, 3,988 in English and 4,014 in pt-BR, and
  about 4,000 for calories).
  - **Car demo, English or pt-BR: pre-warmed.** The Automotive Agent comes with this
    processed prompt already made (downloaded with the model, 1.5), so even the first start
    restores it. With g12w on the Galaxy S20 the first start takes about **2.5–2.8 s**, versus
    about **45 s** without the pre-warmed state. It works because the model uses
    `promptOrder: 'cache'` (the date comes after the tools, so the saved prompt fits every day).
  - **Otherwise, the first time** for each demo and language it takes about **30–45 s** on a
    Galaxy S20 (CPU). The app then **saves that processed prompt** (`*.kvstate` in the
    models folder, about 430–470 MB) with `saveState` from `react-native-davoice-llm`.
  - **Afterwards** the state is restored (`loadState`) in **about a second**, and "Ready"
    comes right away. Measured on the S20: restore 0.7–0.9 s, warm-up 0.5–0.6 s.
  - States are kept **per prompt** (demo, language, tools): the newest 2 per model file
    (`deleteUnusedModelFiles` in `src/local_llm/ModelManager.ts`). Switching demos is fast after
    each demo's first warm-up.
  - With the trained prompt order (the Personal Agent), a new day still pays part of the
    warm-up, because the date sits near the top of the prompt.
  - Code: `warmUp` in `src/aichat/provider.ts`; `kvStatePath`, `stablePromptKey` and
    `downloadPrebuiltState` in `src/local_llm/ModelManager.ts`.

### 2.2 How a turn works

- The fine-tuned model decides on its own, every sentence: call a tool, ask (incomplete
  request), decline (not supported) or **hand it over** to a remote model. There is no intent
  router in front of it (`usesRouter: false`).
- **Before the model: the command scope** (`scope` in the model entry, both Automotive
  models). A deterministic check of the words: a straightforward car command (up to 10 words;
  up to 15 when clear; up to 22 for a clear car request) stays local; a general request goes to
  the remote assistant; a garbled or vague one is asked again; a car function without a tool
  here is declined; speech not meant for the assistant is ignored. g12w adds the trunk and
  steering-wheel-heater words (`domainWords`).
- **The app says what was done.** After a car action the model does not speak: the tool's
  own sentence, built from the real result, is said and the turn ends. Code: `done()` /
  `say` in `src/car/carTools.ts`, sent with `toolReply`. The sentence names the action,
  position, zone and value, in English or Brazilian Portuguese:
  - success: "I opened the rear right window." / "Coloquei o lado do motorista em 20°C e o do
    passageiro em 23°C." / "I opened the trunk." / "Liguei o aquecimento do volante para você.";
  - already in that state: "The front right door is already locked.";
  - refused by the car: "The car is locked. Should I unlock it?", "I can't do that while
    the car is moving." Nothing changes, and the model never acts on its own after a
    refusal (it used to unlock the car by itself);
  - lookups (arrival time, range, tires) are answered by the app with the values.

  Nothing is announced before the tool confirms it.
- **"What can you do?"** With g12w the core gives the model a `describe_features` tool
  (`featuresTool`, round-23 core); the model calls it and the user hears the pack's capability
  reply ("I can do the following car operations: …" / "Posso fazer as seguintes operações no
  carro: …"). `featuresTool` changes the prompt: only for a model trained with it.
- **Undo:** "desfaz" / "undo that" puts the car back as it was before the last request
  (`undo: true`; `src/car/undo.ts`).
- **What gets handed over:** general knowledge, writing, small talk. The 0.6B model was
  trained to **act** (tools), not to chat.
- **Remote model: current setup.** **No remote model is set up**
  (`LOCAL_LLM_LAYER2 = 'none'` in `src/local_llm/constants.ts`).
  - Everything handed over gets this fixed reply: **"I need to send this to a remote Model.
    To make this work, please setup a remote model in the App."** (pt-BR: *"Preciso enviar
    isso para um modelo remoto. Para isso funcionar, configure um modelo remoto no
    aplicativo."*). The text is in `LOCAL_LLM_NO_REMOTE_MESSAGE`.
  - A request the model understood but the demo can't do gets
    `LOCAL_LLM_NOT_IN_DEMO_MESSAGE`: "This is not available in this demo, to make it
    available please contact info@davoice.io".

  These messages are **expected**, not errors.
- **How to set up a remote model.** Change `LOCAL_LLM_LAYER2`:
  - `'cloud'`: the app sends the request to Gemini (`src/aichat/remote.ts`, key
    `GEMINI_API_KEY` in `local.config.ts`). The agent says a short filler while it waits;
    if Gemini fails, it says it couldn't.
  - Any other service: implement `answerRemoteRequest` in `src/aichat/remote.ts`. It
    receives the request (`query`, `userText`, history, memory facts, tool results) and
    returns `{ text }`, or `{ failure, detail }` on error.
  - `'device'`: a second model on the phone (`LOCAL_LLM_LAYER2_MODEL`, about 470 MB).
    **Not recommended:** both models compete for the same CPU.
- **Speech noise:** short transcripts that are only filler ("The.", "But.", "é...",
  "Alma Alma.") get "Sorry, I didn't catch that. Could you say it again?" without going to
  the model. In the car demo, a bare "Done." from the model is replaced the same way, since
  real actions are confirmed by the app's own sentence. Code: `src/aichat/fragments.ts`.
- **Misheard "Set"** (`fixMisheardCommand` in `src/aichat/fragments.ts`, since 2026-12-01):
  speech recognition hears "Set the temperature to 23 degrees" as "Said the temperature to 23
  degrees", and "said" marks reported speech, so the agent ignored it as background talk. An
  **English** sentence that **starts** with "Said" followed by "the", "my", "it", "fan",
  "temperature", "volume", "seat"… (no subject) is read as "Set …". "He said the temperature
  was 23." stays as heard (background talk). It runs on every AI chat request in `App.tsx`.
- **Other languages (car demo):** the model and the core's word lists are tuned for English
  and Brazilian Portuguese. In every other language ("basic", `src/car/basicLanguage.ts` with
  `basic_languages.json`) the agent never acts on its own reading: each car action is first
  asked in the user's language and runs only after a plain yes; read-only lookups answer
  directly. The command scope and the word-based checks are off there (`provider.ts`).
- **Web search** (calories demo): Wikipedia by default. Tavily or Brave need a key in
  `local.config.ts`.
- **Spoken replies:** each sentence goes to TTS as soon as it is ready. The text shows on
  screen before the voice.

### 2.3 What to expect (honestly)

- It is a **0.6B-parameter model on a phone**. It picks the right tool most of the time,
  but it still makes mistakes, for example:
  - in English, "open the windows" sometimes picks the door tool;
  - wrong side or zone;
  - absolute vs. relative ("22 degrees" vs. "two degrees warmer");
  - spoken numbers.
- **The core's guards** check every call against the user's words before it runs
  (`callGuards: 'correct'` in the model entry). They:
  - fix an obviously wrong argument: "close" vs. "open", "levanta o vidro" = close,
    "turn the defrost off", the side the user named, a split number;
  - normalize a value written in another word order ("right front" → `front_right`);
  - **block** a call to the wrong kind of object, e.g. a door tool for a window, with a
    natural "Sorry, I'm not sure I got that right. Could you say it again?". A blocked call
    is **never** turned into another tool;
  - block a call whose arguments belong to another tool;
  - take the value the user named (`enumWords`, development core 2026-11-12): "joga o ar nos
    pés" → `feet`, "acha um estacionamento" → `parking`, "quanto tem de combustível" → `fuel`,
    only when the words name exactly one value of that argument (two or none: unchanged);
  - read a plural without a place as all of them ("Can you open my car windows?", "fecha os
    vidros" → `all`); any place word ("back", "de trás", "do carona", "meu") leaves the call
    alone;
  - keep the action in a correction that only changes the target: "close the rear left
    window" → "no, the other one at the back" closes the rear right one (`followUp`; it needs
    the model entry's `historyAsRun: true`, so the history shows each call as it ran);
  - more, from the development core of 2026-11-13:
    - a value the user names in a correction is never undone: "open the sunroof" → "no, just
      tilt it" tilts;
    - one side named ("drop the passenger side two degrees") → the dual-zone tool is the
      wrong tool (the retry below picks the one-side tool);
    - a number after "to" / "pra" is a target: "sobe a temperatura pra vinte" = 20, not +20
      ("aumenta em dois" stays a step);
    - "roll down the windows" opens them; a crack needs "a little", "um pouco", "uma fresta";
    - named values: "pedágio" → `tolls`, "pen drive" → `usb`, AM / FM, seat heater vs.
      ventilation, "no 1" → `low` (read from the argument's own description), "casa" →
      `home`, "jantar" → `restaurant`;
    - named objects: a gas station, a pen drive, seat heating, "autonomia" (range). A tool
      that can't handle them is the wrong tool.
    - (later the same day, from speech-like test phrasings) a number the user
      never said is never run ("onde eu ponho etanol" → dual-zone 19 / 18: blocked); a number
      for a tool that takes none ("o ar do passageiro em 22" → air direction), a step on a
      target-only tool ("dá mais dois graus" → 23 / 23) and a radio number as a temperature
      ("noventa e três ponto três" → 93 °C) are the wrong tool;
    - a pure feeling ("tô suando", "tá um gelo aqui") is not a sunroof / window call; "a
      trava" / "o trinco" is the lock; a defroster is not "desce os vidros"; the windshield,
      consumption, tires, the tank, tolls and "onde eu carrego / paro" each need a tool that
      handles them; the glovebox is unsupported; a negated object ("não quero a porta, quero o
      vidro") is not named;
    - how far: "a couple of inches" / "um pouquinho" / "um dedinho" = crack (a sunroof: tilt),
      "all the way" / "de vez" = open; "bring / get / put / roll … down" opens, "… up" closes;
      noun first ("os vidros do carro, baixa") counts;
    - "lado dela / her side" = passenger ("meu lado" = driver); "tira o embaçado" = defrost on,
      "chega de desembaçador" = off; "liga o som de novo" = unmute; a radio value outside its
      band (FM 87.5–108, AM 530–1710) becomes the one number said; "meu serviço" = `work`;
      seat levels "fraquinho" / "médio" / "forte".

    These are wrong-*tool* blocks where the model should choose again, so they use the retry
    below. A block is never turned into another tool by the app.

  Every guard decision is in the log (`guard ...`).
- **Safety rules** (core "safety", sent by `provider.ts` whatever Local confidence is set to):
  `neverAct` (a safety-sensitive or unsupported object the user names, such as the airbag, the
  hood, the brakes or the engine, never becomes another tool's action; the user hears the "not
  available in this demo" message), `seatAsk` ("Which seat: yours, the passenger's, or both?")
  and `levelAsk` ("What level would you like: low, medium or high?") when a seat or a level is
  missing or doubled, with the sentences in the app's language.
- **One retry when the model picked the wrong tool** (development core 2026-11-12; the model
  entry's `guardRetry: true`). When a guard blocks a call because it is the wrong *tool* (a
  door tool for "close the windows", the dual-zone tool for one side), the same model
  reconsiders **once**, from the same already processed prompt, with that tool (and every other
  tool that can't handle what the user named) excluded. Its new call passes every guard again;
  the same tool, no call or another block → the user is asked, as before. The app never
  substitutes a tool.
  - It fixed "close the windows" after "open the windows" (the model called `close_doors`
    every time): 12 → 22 of 22 turns on the phone-regression set, 40 / 40 on a window / door
    sequence set; on the Galaxy S20 it adds about 1.5–2 s to the turns where it fires (about
    3% of turns).
  - With the 2026-11-13 core, the then Automotive Agent r8d_it150 got 156 of 161 pt-BR
    acceptance turns right (was 149), with 12 wrong actions (was 27) and no opposite or
    unsupported action. On the Galaxy S20 the action is ready about 1.7 s after the recognized
    text reaches the model (median; 2.2 s for 9 turns in 10), with 1.8 GB peak memory.
  - With the latest development core of 2026-11-13: 157 of 161 (10 wrong actions, none
    opposite or unsupported). On new, speech-like phrasings (fillers, "ô", "aí", other word
    orders) that test set doesn't have, wrong actions drop from about 28% to about 15% of
    turns (right ones from about 70% to 81%). The cost: the retry fires on about 20% of such
    turns, and a retried turn takes about 3.6 s on the S20 (2.0 s otherwise).
  - Lock vs. open / close (development core g29): a lock word ("trava", "tranca", "lock") on a
    tool that only opens / closes doors, or an open / close word on a lock tool, is a wrong-tool
    block (the retry above). "fecha o carro" / "abre o carro" (Brazilian for lock / unlock) stay
    with the lock tools. "trava o carro" with no door named locks the whole car.
- **Two operations in one request** (development core g29; the model entry's
  `maxOperations: 2`, sent as agent configure `maxOperations`). "fecha os vidros e trava o
  carro" runs both, one after the other, in the same session (same model, same processed
  prompt).
  - The core cuts the sentence at "e" / "and" / "depois" / "then" / "também" / a comma only
    where each piece is a clear command ("fecha os vidros e as portas" → "fecha as portas" for
    the second). It does not cut a self-correction ("abre... quer dizer, fecha"), names
    ("Zezé di Camargo e Luciano"), numbers ("vinte e dois"), one place for two things ("o vidro
    do motorista e o do passageiro", "o motorista em 20 e o passageiro em 23"), a wish
    ("queria um ventinho, ...") or a vague first part ("esquenta um pouquinho, sobe dois graus").
  - Each operation is decided by the model on its own words and checked by every guard. The
    second sees the first in its history and never runs a call the first already ran.
  - The replies are said one after the other ("Fechei todos os vidros. Tranquei o carro."), so
    a partial success is reported as it happened. A third request is not done; the user hears
    "Não fiz o resto do pedido. Pode repetir?" (`agent_automotive` `prompts.notDoneRest`).
  - The result's `operationTurns` is kept with the reply in the history
    (`AIChatHistoryMessage.operationTurns`); the core replays the request as its operations, so
    the next turn reuses the processed prompt.
  - Cost on the Galaxy S20: the second operation adds about 3 s (about 2 s of prompt + 1.2 s
    of decoding), partly hidden while the first reply is spoken.
- **History and context** (both Automotive models): only the last 6 user turns are in the
  prompt (`historyTurns: 6`; dropping the oldest costs no reprocessing), and a tool that
  answered with its own sentence shows `{"ok":true}` in the prompt (`compactToolResults`). The
  context is 6144 tokens; g12w keeps 768 of them for the reply (`replyReserve`), so the 6 turns
  fit in pt-BR (with the core's 1536 the history was cut to 2 turns).
- **Positions:** windows, doors and locks take `front_left`, `front_right`, `rear_left`,
  `rear_right`, `driver`, `passenger`, `front`, `rear`, `left`, `right` or `all`.
  - `driver` / `passenger` are resolved by the app from the car's steering-wheel side
    (`CarState.vehicle.steering`, default left; `setSteering()` in `src/car/CarState.ts`),
    so nothing assumes left-hand drive.
  - The steering side also goes to the core (agent configure `vehicle: { steering }`, sent
    again when it changes; development core g29). A side said for a front seat ("o banco da
    direita", "lado direito 22 graus") is the driver or the passenger by it. An explicit
    left / right keeps its physical meaning: "o vidro do lado direito" is `front_right`, also
    when the model said `passenger` in a right-hand-drive car. Without the setting the core
    assumes nothing.
  - Window movement, door opening and door locking are separate tools.
- **Two temperatures at once:** `set_dual_zone_temperature` (driver + passenger). The app
  checks each value and says which side it couldn't set. The Automotive models were trained on
  it and get most two-temperature requests right, in either order ("o carona quer 26 e eu 19").
  A one-side request ("passenger side 22") uses `set_temperature` with a zone.
  - The `dualZone` guard puts the values the user said on the right sides of the dual call,
    and blocks (asks again) a call that would drop or copy a side. It never turns one tool into
    another.
- **Values out of range** ("set the fan to 29"; the fan goes from 1 to 7): the pack strings
  `outOfRange` / `outOfRangeAsk` (`agent_automotive/agent.json` and `pt-BR/`) say the range:
  "Sorry, 29 isn't possible: it goes from 1 to 7."; a number the user never said is asked
  for.
- **Latency (Galaxy S20, CPU only, measured 2026-11-10):**
  - the model's decision takes about 1.3–2 s per command;
  - the action's sentence is spoken right after.

  iPhones with Metal are faster.
- **User memory (calories demo):** a saved fact can occasionally leak into an unrelated
  answer. This is a known limitation of the current model.
- Requests the car can't do (hood, hazard lights, wipers, mirrors, parking brake) should be
  **declined**, not executed. The trunk and the steering wheel heater are actions with g12w;
  with g3c (22 tools) they are declined too.

### 2.4 How to test

**Start without the wake word** on the wake-word screen (all builds, 1.2) starts the app as if
"Hey Coach" was heard. Debug builds only (`__DEV__`): **Run test script (dev)** on the chat
screen plays the lines of `files/inapp_test.txt` (in the app's files folder; `#reset` starts a
new conversation) as if spoken. It does not exist in a release build.

1. Choose **Local AI · Car demo** (or Calories). Wait for the loading screen to finish:
   for the car demo the first time it downloads about 840 MB (g12w about 382 MB + the
   language's pre-warmed state about 460 MB) and then is ready in about 2.5–2.8 s (S20,
   2026-12-01: 3,988 tokens restored in 259 ms, English); afterwards about a second. In any other
   language a fresh install has also downloaded that language's voice pack (about 167 MB) at the
   language screen, so about 1 GB in all; English adds nothing.
   - To test the saved state: close the app completely, open it again and go back to the
     demo. The log shows `[LocalLLM] KV state restored: N tokens in X ms` (with
     `(pre-warmed)` when the downloaded state was used).
   - Ask a general question ("tell me a fun fact about Brazil"): the answer should be the
     remote-model message from 2.2.
2. **Car card** (`src/car/CarCard.tsx`):
   - the latest action in words and the **exact call** the AI made, e.g.
     `set_window(window: rear_right, position: open)`;
   - the two actions before it;
   - a one-line car state: temperature per side, windows, open doors, locks;
   - **Parked / Driving** button: while driving, the app refuses the trunk, the charge port,
     rotating the screen, opening all windows, opening doors and some modes
     (`NOT_WHILE_DRIVING` in `src/car/carTools.ts`);
   - **Reset** button: resets the car.

   In the Calories demo the Calories card (`src/calories/CaloriesCard.tsx`) shows today's
   total and list.
3. **What to check for each command:**
   - the right tool;
   - the exact arguments (position, value, unit);
   - the spoken sentence matches what happened ("already…", refusals);
   - a question when information is missing;
   - a decline when it's not supported;
   - **no action run** on conversational sentences, background talk or speech noise;
   - the outcome line under **Reply** (2.1).
4. **Registered tools:** `LOCAL_LLM_CAR_TOOLS` in `src/local_llm/constants.ts`:
   - `'vw_demo'` (default: 22 tools, plus the model's `carToolsExtra`, so 24 with g12w;
     shorter prompt, faster);
   - `'all'` (the whole catalog: 35 tools in the h3d wording).

   The model entry's `toolWording` picks the description file:
   - `h3d` (`src/car/carToolDefinitions.h3d.json`: positions + dual zone, with the corrected
     descriptions the Automotive Agent models are trained with);
   - `h3`, `h2` (older models);
   - `v1` (the original wording of the first models).

   `carTools(profile, wording, extra)` in `src/car/carTools.ts` builds the list; the order is
   the catalog's, which is part of the prompt (and of the pre-warmed state).
5. **Conversation log:**
   - debug build: `adb shell run-as io.davoice.expo.example cat files/davoice_chat.log`;
   - release build: `adb logcat | grep DavoiceChat` (same content).

   It shows the user's words, what the model generated, the scope and guard decisions, the
   tool calls and results, the reply, and `[timing]` lines with prompt and generation times.
6. **App tests:**
   ```sh
   npx jest __tests__/carTools.test.ts __tests__/fragments.test.ts __tests__/confidence.test.ts
   ```
   These check the car's spoken replies (success / already / refused, English and pt-BR,
   positions, steering side, dual zone, the trunk and steering-wheel-heater sentences), g12w's
   24-tool list and order, the speech-noise rules, the misheard-"Set" rule and the Local
   confidence settings. `npm test` runs everything (also `basicLanguage`, `conversation`,
   `carUndo`, `voiceManifest`, ...).
7. **With speaker verification on:** check that the wake word doesn't fire for another
   person, that `speakerId` shows in the STT results, and that another voice can't unlock
   the car.

### 2.5 Conversation modes: taking turns, the stop word and interrupting

The gear next to the microphone line on the chat screens sets how the conversation works
(`src/conversation/`). Changes are a draft until **Save**.

- **Take turns** (default): listening pauses while the AI thinks and speaks, so it never hears
  its own voice. The reply ends → listening again (just talk, the default), or back to the wake
  word (wake word mode; after a reply that asks a question, the answer needs no wake word).
- **Wake word stops the agent** (wake word mode, off by default): the wake word listens while
  the AI speaks; saying it stops the reply and opens a fresh turn. That turn starts with
  pre-fetch 0, so neither the stop phrase nor the AI's voice is replayed into it, and whatever
  was heard meanwhile is discarded, never sent.
- **Interrupt**: speech recognition stays open under the AI's voice. Words the AI is not saying
  stop it and start the user's next request; words it is saying are its own echo and are
  ignored (`src/conversation/bargeIn.ts`). It needs echo cancellation (`AEC: { mode: 'always' }`
  in the routing config on iOS; experimental on Android). In a car, combine it with speaker
  verification (1.3) so only the owner's voice can interrupt.

The full rules, with code to add these modes to another app, are in Part B of the car agent's
guide (`../example_car_agent/englishHowTo.md`, B5).

### 2.6 Local confidence: uncertain commands don't run

The car demo's chat screen has a **Local confidence** box (`src/local_llm/ConfidenceControls.tsx`):

- an **On / Off** switch (default **Off**: every command is checked by the safety rules only);
- a **threshold** from 0.00 to 1.00 in 0.05 steps, with − / + buttons (default **0.90**, shown
  "0.90 / 90%");
- what a command below the threshold becomes: **Clarify** (default; "I'm not sure I understood
  that. Could you say it again in other words?"), **Remote** (a text-only answer from the remote
  assistant, never a car action) or **Decline** ("I'm not sure enough about that one, so I
  didn't change anything."). The pt-BR sentences are in `src/local_llm/confidence.ts`.

It is stored per install (`getLocalConfidence` / `setLocalConfidence` in
`src/local_llm/ModelRegistry.ts`; a 2026-11-17 number setting is read as On with that value and
Remote) and sent to the agent when it changes, with no reload and no new session
(`agent.configure({ confidence: { enabled, min, fallback, messages } })` from `toCoreConfidence`,
in `src/aichat/provider.ts`; the calories demo always sends `enabled: false`).

- Each tool call the model writes has a score: the product of the probabilities of the tokens
  the model picked. It is the model's own estimate, **not** a guaranteed probability of being
  right. With the switch on, a call below the threshold **never runs**: no guard, no car action.
- **Remote** with no remote model set up (`LOCAL_LLM_LAYER2 = 'none'`): the request reaches
  `answerRemoteRequest` with the reason `low-confidence`, and `src/aichat/remote.ts` answers with
  `LOCAL_LLM_LOW_CONFIDENCE_MESSAGE`: **"For this command I need a remote agent."** (pt-BR:
  *"Para esse comando eu preciso de um agente remoto."*).
- The scope, the guards and the safety rules (2.3) apply whatever this setting is.
- The turn's result carries `outcome` and `confidence: { value, low, unavailable }` (`readTurn`
  in `confidence.ts`); the chat screen shows them under **Reply**, e.g. "Executed · Model score
  0.93 (93%)" or "Clarified · held back by Local confidence".
- It does not change the prompt, so the pre-warmed states stay valid. Older cores ignore it.

Measured with `g3c_it3639` (the previous car default) on commands it was never trained on:

| Threshold | Wrong actions removed | Valid commands held back |
|---|---|---|
| Off (default) | 0% | 0% |
| 0.80 | about 40% | about 13% |
| 0.90 | about two thirds | about 20% |
| 0.95 | about 70% | about 27% |

On harder phrasings (contrast pairs, spoken numbers) many more valid commands are held back, and
some wrong calls are made with high confidence (for example "fexa as portas" → lock), so the
setting alone does not reach zero wrong actions. Choose the value with your own commands and
your own model.

---

## 3. Extracting each component into another app

General rule: copy the **module** from `src/` and the listed **assets**, install the package
and use **a license issued for your app's ids** (4, step 2). The `src/` modules were split out
of `App.tsx` exactly for this (see `src/README.md`). Section 4 puts it all in order.

### 3.1 Wake word (`react-native-wakeword`)

- **Code:** `src/wakeword/index.ts`:
  - `instanceConfigs` (model `hey_coach_model_28_22012026b.dm`, threshold 0.999, buffer 3);
  - `addInstanceMulti` (what the app uses: `createInstanceMulti`) and `addInstance`
    (`createInstance`);
  - `initializeWakewordBootstrap` (audio routing → instance → listener → licenses → detection
    → `Speech.initAll` → STT paused → wake word resumed), `startWakewordDetection`,
    `resumeWakewordDetection`;
  - `attachKeywordListenerOnce` / `detachKeywordListener`;
  - `defaultAudioRoutingConfig` (the iOS audio session, also given to the speech library).
- **Minimal API** (the order the bootstrap uses):
  ```ts
  import { createKeyWordRNBridgeInstance } from 'react-native-wakeword';
  const inst = await createKeyWordRNBridgeInstance('ww1', false);
  await inst.createInstance('hey_coach_model_28_22012026b.dm', 0.999, 3);
  inst.onKeywordDetectionEvent((phrase) => onWakeWord(phrase));
  if (!(await inst.setKeywordDetectionLicense(LICENSE))) throw new Error('license rejected');
  await inst.startKeywordDetection(0.999, true);
  // inst.pauseDetection() / inst.unPauseDetection() around STT
  ```
- **Assets:** the wake-word `.dm` model goes in `assets/models/local/`. The config plugin
  `withDaVoiceNativeAssets` copies it into the Android assets and the iOS bundle at prebuild
  (1.6); the library loads it by file name.

  For another wake word, ask DaVoice for a model.
- **Before STT:** pause the wake word before opening STT (the example does this). Two
  capture pipelines open at once cause instability. The exception is the interruption
  pattern in 2.5, where the wake word listens while TTS plays and STT stays closed.
- **Permissions:** the microphone (`RECORD_AUDIO` on Android, added by the plugin; on iOS the
  app asks with `requestIOSMicPermissions` and `requestIOSSpeechRecognitionPermissions` from
  `react-native-wakeword`). On Android the app asks with `ensureMicPermission`
  (`src/initialization/index.ts`) before the wake word starts.
- **Background:** the app listens only while it is on screen. To keep listening in the
  background, see 3.5.

### 3.2 Speaker verification onboarding and verification (`react-native-wakeword` + `react-native-davoice`)

- **Code:**
  - `src/speaker_verification/onboarding.ts`: `runSpeakerVerifyEnrollment`,
    `runSpeakerVerificationStartupFlow`, `writeEnrollmentJsonToFile`,
    `loadEnrollmentJsonFromFile`;
  - `src/speaker_verification/verification.ts`: continuous or one-off verification;
  - `src/speaker_verification/currentSpeaker.ts`: who was verified in this request,
    `ownerMayAct()` (used to authorize the door tools, 1.3);
  - `src/appflow.ts`: threshold and sample count.
- **Asset:** `sv.dm` in `assets/models/local/` (copied into the app by the config plugin, 1.6).

  The controller uses `modelPath: 'sv.dm'`.
- **Flow:**
  ```ts
  import { createSpeakerVerificationMicController, onSpeakerVerificationOnboardingDone } from 'react-native-wakeword';
  const ctrl = await createSpeakerVerificationMicController('svMic1');
  await ctrl.create(JSON.stringify({ modelPath: 'sv.dm', options: { decisionThreshold: 0.35 } }));
  await ctrl.beginOnboarding('davoice', 5, true);
  // 5x: await ctrl.getNextEmbeddingFromMic();  -> progress events; at the end onboardingDone carries enrollmentJson
  // save the JSON (react-native-fs) and enroll the speaker:
  await wakewordInstance.addSpeaker('owner', enrollmentJsonPath);
  await Speech.addSpeaker('owner', enrollmentJsonPath);
  ```
- **At STT startup:** you can also enroll the speaker at initialization:
  `Speech.initAll({ locale: 'en-US', model, onboardingJsonPath, speakerId: 'owner' })`.
- **Managing the speaker list:**
  - `setSpeakers([...])` replaces the whole list (empty = off);
  - `removeSpeaker(id)` removes one speaker;
  - `getSpeakerIds()` lists the enrolled ones.
- **Authorizing actions:** use `speakerId` / `speakerIds` from the STT results. See the
  door authorization in 1.3.

### 3.3 STT and TTS (`react-native-davoice`)

- **Code:**
  - `src/initialization/index.ts`: `initializeSpeechLibrary` (calls `Speech.initAll`),
    `ensureMicPermission`, `withTimeout`;
  - `src/stt/index.ts`: result handlers, merging partial/final text;
  - `src/tts/index.ts`: model per language, voices, speeds;
  - `src/tts/languagePacks.ts` (+ the generated `languagePacks.generated.ts`): built-in or
    downloaded language files (1.5);
  - `src/tts/voiceClone.ts`: voice cloning.
- **License:** `Speech.setLicense(LICENSE)` before `Speech.initAll` (the same key as the wake
  word; `initializeWakewordBootstrap` does both).
- **Assets:** one TTS model and one voice-cloning encoder per language. In Expo all of them
  are **downloaded** language packs (1.5); none is in the app:
  - TTS: `model_ex2_rich_kate.dm` (English), `model_ex2_portuguese_brv3.dm` (pt-BR, about
    145 MB), ...;
  - voice cloning: `embedder_en.dm`, `embedder_brv3.dm`, ...
  - Copy `src/tts/languagePacks.ts` (download, sha256, versions) and `src/tts/index.ts`
    (`languageFile()`, not exported: built-in file, else the downloaded one, else English). `Speech.initAll`
    and `createVoiceClone` take a downloaded file's absolute path.
  - To build one in instead, use `bundled` in `language_packs.json` (1.5). Every `require()`
    of a `.dm` file ships it in the app, even if that code never runs: the `require()`s are
    generated from `language_packs.json`; don't add one by hand.
  - The STT word lists (`assets/stt_bias_conf/words_flattened.txt`, `words_flattened.<locale>.txt`)
    are read by file name from the native app: in Expo, list each one in `extraFiles` (1.6).
- **Minimal API:**
  ```ts
  import Speech from 'react-native-davoice/speech';
  await Speech.setLicense(LICENSE);
  // src/tts/languagePacks.ts: download once, then isLanguagePackReady picks the version in use
  if (!(await isLanguagePackReady('en'))) { await downloadLanguagePack('en', onProgress); await isLanguagePackReady('en'); }
  await Speech.initAll({ locale: 'en-US', model: languagePackFilePath('en', 'model') });   // a plain file path
  Speech.onSpeechResults = (e) => console.log(e.value[0], e.speakerId);
  await Speech.unPauseSpeechRecognition(-1);   // start listening
  await Speech.pauseSpeechRecognition();       // before speaking
  await Speech.speak('I opened the window.', 0, 1.0);
  ```
- **Voice cloning:**
  `Speech.createVoiceClone(recording, outputFolder + '/', getVoiceEmbedder())` (the current
  language's encoder, a file path from its pack; `src/tts/voiceClone.ts`),
  then `Speech.setExternalVoicesPath(folder)` and `changeVoice(name)`. If the result has
  `warnings`, ask the user to record again. The recording and the file picker are the app's
  own native module (`./plugins/withVoiceRecorder`, 1.6): copy the plugin and
  `plugins/voice-recorder/` too.
- **Text for speech:** don't rewrite text for speech in the app (numbers, domains such as
  "DaVoice.io"). The TTS library already does that pre-processing.

### 3.4 Local AI and tools (`react-native-davoice-llm`)

- **Install:**
  ```sh
  npm install react-native-davoice-llm
  ```
  In Expo, add `'react-native-davoice-llm'` to the plugins in `app.config.js` (it adds its
  Android Maven repository) and, on iOS, the `increased-memory-limit` entitlement, then run
  `npx expo prebuild --clean` (1.6). The app uses 1.0.22 (round-23 core): `featuresTool` and
  `replyReserve` need it; older cores ignore those keys, but g12w's pre-warmed states were made
  with them.
- **Code to copy:**
  - `src/local_llm/`:
    - model list and URLs with sha256, each demo's default model, the scope words and the
      fixed messages (`constants.ts`); the entry type with every setting explained
      (`types.ts`);
    - the current demo (`demo.ts`);
    - download, registry with a model per demo (including the one-time g3c → g12w switch), the
      saved states and their cleanup (`ModelManager.ts`, `ModelRegistry.ts`);
    - loading (`LocalLLMLoader.ts`: `setLicense` + `loadModel` at most once per model) and the
      picker (`ModelPicker.tsx`);
    - Local confidence (`confidence.ts`, `ConfidenceControls.tsx`);
    - `chatTemplates.ts` (the `qwen3` template), plus `memory/`, `profile/`, `rag/` used by
      `provider.ts`.
  - `src/agent/LocalAgent.ts`: creates the `Agent` with the demo's pack and language,
    `onRequest` (`remote`, `authorizeTool`, `confirmTool`). It also has `resetLocalAgent()`
    for switching demos.
  - `src/agent/AgentPack.ts`: `agentPackFor` picks `agent/` or `agent/pt-BR/`, and
    `automotiveAgentFor` the car pack.
  - `src/aichat/remote.ts`: the remote model (`answerRemoteRequest`: the fixed messages,
    Gemini or your own service, see 2.2).
  - `src/aichat/provider.ts`: sets the agent up per model (tools, guards, scope, safety, Local
    confidence, remote model, warm-up, saved state per prompt with `saveState` / `loadState`)
    and streams to TTS.
  - `src/aichat/fragments.ts`: speech-noise rules and `fixMisheardCommand`.
  - **Agent packs** (JSON files: behaviour changes without code changes):
    - `agent/agent.json` + `agent/skills/calories/` (the calories demo; the same under
      `agent/pt-BR/`);
    - `agent_automotive/agent.json` + `agent_automotive/pt-BR/` (the car demo: the same
      persona and messages, no calorie skill, the capability reply). This is the system prompt
      the automotive model is trained with: keep it identical when you use that model.
  - **Car:**
    - `src/car/carToolDefinitions.h3d.json` (tool definitions in MCP shape: `name`,
      `description`, `inputSchema`, `execution`; `profiles.vw_demo` is the 22-tool list);
    - `src/car/carTools.ts` (handlers, the spoken sentences, `carTools(profile, wording,
      extra)`);
    - `src/car/positions.ts` (positions, steering side, sentence wording);
    - `src/car/CarState.ts` (simulated state) and `src/car/undo.ts` (undo);
    - `src/car/basicLanguage.ts` + `basic_languages.json` (languages other than en / pt-BR);
    - `src/car/CarCard.tsx` (UI).

    Don't give a `.ts` module and a `.json` file the same base name: Metro resolves the
    `.json` first.
- **Minimal API:**
  ```ts
  import { setLicense, loadModel, Agent, toolReply } from 'react-native-davoice-llm';
  await setLicense(LICENSE);                                // the same key as the wake word and speech
  await loadModel(pathToGguf, { contextSize: 6144 });       // the Automotive entries use 6144
  const agent = await Agent.create({
    pack: { agent: require('./agent_automotive/agent.json'), skills: [] },
    databasePath: `${RNFS.DocumentDirectoryPath}/davoice_agent_car.db`,
  }, { onRequest });
  await agent.configure({ chatTemplate, intentRouter: false, webSearchTool: true, timeTool: true,
    guards: { /* see provider.ts */ }, /* and the model entry's keys, below */ });
  await agent.setTools(carTools('vw_demo', 'h3d', ['set_trunk', 'set_steering_wheel_heater']));
  // a handler returns toolReply(result, 'I opened the window.') to say it itself
  const r = await agent.turn({ text, history }, (ev) => { if (ev.type === 'text') speak(ev.text); });
  // agent.cancel() stops a running turn (used for interruptions, see 2.5)
  ```
- **Models:** download the GGUF from the URLs in `src/local_llm/constants.ts` and check the
  sha256 (the example already does). Fine-tuned models need the same chat template (`qwen3`)
  and the entry's settings, which `provider.ts` sends to `agent.configure` every time (the agent
  is shared, so one model's settings never stick to the next):
  - all DaVoice models: `usesRouter: false` (→ `intentRouter: false`), `modelTools: true`,
    `remoteAssistant: true`, `temperature: 0`, `callGuards: 'correct'`;
  - the Automotive Agent (g3c and g12w): `contextSize: 6144`, `relevantMemory: false`,
    `toolWording: 'h3d'`, `historyAsRun: true`, `guidedToolCalls: true`, `promptOrder: 'cache'`,
    `guardRetry: true`, `maxOperations: 2`, `historyTurns: 6`, `compactToolResults: true`,
    `scope: { enabled: true, localMaxWords: 10, strictMaxWords: 15, hardMaxWords: 22 }`,
    `undo: true`, plus its `prebuiltStates`;
  - g12w on top: `carToolsExtra: ['set_trunk', 'set_steering_wheel_heater']`,
    `featuresTool: true`, `replyReserve: 768`, and `domainWords: CAR_TRUNK_DOMAIN_WORDS` in its
    scope;
  - per language / per change: `confidence` and `safety` (2.6, 2.3) and
    `vehicle: { steering }` (2.3).
- **New tools:** a small model depends heavily on the description text. Keep descriptions
  short and clear, and say explicitly "absolute vs. relative" and which side is which. Keep
  **the same text and the same order** in the app that the model was trained on: the car demo
  model expects `src/car/carToolDefinitions.h3d.json` and, for g12w, the 24-tool list in the
  catalog's order. Any change to the tools changes the prompt, so the pre-warmed states no
  longer fit (1.5).

### 3.5 Background listening (Android)

The Expo app listens **only while it is on screen** (mode 1 below). It does not start a
foreground service, has no headless task and does not remove the services from its manifest
(1.6). Choose the mode per app; never "always" by default.

| Mode | What the user gets |
|---|---|
| 1. Foreground only (this app) | the wake word works while the app is on screen |
| 2. Background while open | keeps listening with the screen off or another app in front; swiping the app away from Recents closes it |
| 3. Always | keeps listening until the user stops it, also after swiping it away |

**Mode 2 or 3 needs:**
- react-native-wakeword's **microphone foreground service**: call
  `await inst.startForegroundService()` after `createInstance` / `createInstanceMulti` and the
  microphone permission, **while the app is in the foreground** (Android refuses it from the
  background). It shows a notification; `stopForegroundService()` stops it and stops detection in
  every instance. iOS: both are no-ops.
- the **POST_NOTIFICATIONS** permission on Android 13+ (declare it, e.g. `android.permissions`
  in `app.config.js`, and request it at runtime with `PermissionsAndroid`), so the notification
  shows;
- a **headless JS task** (`HeadlessJsTaskService`): React Native pauses JS timers while the app
  is off screen, so the end-of-speech timer never fires and the request is never sent. Register
  a task with `AppRegistry.registerHeadlessTask` that waits until the app is active again, start
  the service from a small native module when `AppState` goes to `background` (only after
  background listening started), and declare the service in the manifest. In Expo this native
  part needs a config plugin or a local module (it is not in this app).

**Mode 2 also:** sets `android:stopWithTask="true"` on the wake word's service, and ends the
process in the headless service's `onTaskRemoved`, so swiping the app away really closes it
(microphone, wake word, notification):
```xml
<service android:name="com.davoice.keywordsdetection.keywordslibrary.MicrophoneService"
         android:stopWithTask="true" tools:node="merge" />
```

**Foreground-only apps (mode 1)** should remove the service and its permissions from the merged
manifest, so Google Play asks for no foreground-service declaration:
```xml
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" tools:node="remove" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" tools:node="remove" />
<service android:name="com.davoice.keywordsdetection.keywordslibrary.MicrophoneService" tools:node="remove" />
```
(the manifest needs `xmlns:tools="http://schemas.android.com/tools"`). The React Native car
example (`../example_car_agent/`) does this in `AndroidManifest.xml`, and also removes the
speech library's `com.davoice.tts.PlaybackService`, which it never starts. In Expo, add these
entries with a small config plugin (`withAndroidManifest` from `@expo/config-plugins`), since
`android/` is regenerated at every prebuild.

A shipped background mode (2 or 3) needs Google Play's foreground-service declaration for the
microphone ("Background audio input") with a video of the feature. **iOS** needs the `audio`
background mode (`UIBackgroundModes`, already in `app.config.js`).

---

## 4. Moving the components into your own app, step by step

An ordered checklist. Each step points to the section with the details.

1. **Decide what you need.**
   - Components: wake word (3.1), speaker verification (3.2), STT/TTS and voice cloning (3.3),
     the on-device agent and tools (3.4). Speaker verification needs the wake word package
     and, for STT filtering, the speech package; the agent needs STT/TTS to be a voice
     assistant.
   - The background mode (3.5): foreground only, background while open, or always. Decide now:
     it changes the manifest, the permissions and the store forms.
2. **Get a DaVoice license for your app ids.**
   - Keys are version 2, signed and bound to the product, the platform and the **exact** app id
     (Android `applicationId`, iOS bundle id). One key works for all three libraries.
   - The demo key in `App.tsx` only works for `io.davoice.expo.example`. Ask DaVoice
     (info@davoice.io) for a key for your ids, for each platform you ship. Changing the
     `applicationId` or bundle id later needs a new key, or the libraries reject the license.
   - Keep the key out of public repositories if your agreement requires it.
3. **Install the packages.**
   ```sh
   npm install react-native-wakeword react-native-davoice react-native-davoice-llm react-native-fs
   ```
   - **Expo:** add the plugins to `app.config.js` (1.6): `expo-build-properties` (Android
     `minSdkVersion` 29), `react-native-wakeword`, `react-native-davoice-llm`, and copy
     `plugins/withDaVoiceNativeAssets.js` (models + word lists; it also adds the Maven
     repositories of the wake word and speech packages) and, for voice cloning,
     `plugins/withVoiceRecorder.js` + `plugins/voice-recorder/`. Then
     `npx expo prebuild --clean`. `README.md` (Section 2) walks through the same.
   - **Bare React Native:** see `../example/` (`android/build.gradle` Maven repositories,
     `android/app/build.gradle` assets, the iOS project's bundled models) and the RN guide.
   - iOS (both): the microphone and speech recognition texts, the `audio` background mode if
     you use it, and the `increased-memory-limit` entitlement for the LLM.
4. **Permissions.**
   - Microphone: Android `RECORD_AUDIO` (asked at runtime, `ensureMicPermission`); iOS
     `NSMicrophoneUsageDescription` and `NSSpeechRecognitionUsageDescription`
     (`requestIOSMicPermissions` / `requestIOSSpeechRecognitionPermissions`).
   - Background modes only: `POST_NOTIFICATIONS` on Android 13+ (3.5).
   - Foreground only: remove the foreground-service permissions and service (3.5).
5. **Copy the `src/` modules and assets per component** (3.1–3.4):
   - wake word: `src/wakeword/`, `src/initialization/`, the `.dm` model in
     `assets/models/local/`;
   - speaker verification: `src/speaker_verification/`, `src/appflow.ts` (or its constants),
     `sv.dm`;
   - STT/TTS: `src/stt/`, `src/tts/`, `language_packs.json`, `scripts/generate-language-packs.js`
     and the `metro.config.js` hook, `assets/stt_bias_conf/` (the TTS models and encoders stay
     on your server: they are downloaded, 1.5);
   - agent: `src/local_llm/`, `src/agent/`, `src/aichat/`, the packs (`agent/`,
     `agent_automotive/`) and, for the car, `src/car/`;
   - `local.config.ts` (from `local.config.example.ts`) for your own API keys.
6. **Wire the startup order:** permission → wake word → speech → LLM.
   - Permission first (step 4).
   - Wake word: audio routing config, instance, listener, `setKeywordDetectionLicense`, start
     detection (`initializeWakewordBootstrap`).
   - Speech: `Speech.setLicense`, `Speech.initAll` (with a timeout), then pause STT and resume
     the wake word.
   - LLM: only when the AI feature opens: download, `setLicense`, `loadModel`, `Agent.create`,
     `configure`, `setTools`, then the warm-up (`LocalLLMProvider.warmUp`). Set the tools
     **before** the warm-up: they are part of the cached prompt.
   - Then pause the wake word around STT, and STT around TTS (2.5).
7. **Models and pre-warmed states.**
   - Host your own files (any HTTPS server or bucket; update `url`, `sizeBytes`, `sha256` in
     `constants.ts` and `baseUrl` in `language_packs.json`), or use DaVoice's R2 URLs if your
     agreement allows it. Follow the hosting rules in 1.5.
   - A pre-warmed state works only while the prompt is byte-identical: the same model file,
     packs, tools, tool order, tool wording and configure keys. If you change any of them, let
     the app warm up once on a phone (it saves `*.kvstate`), upload that file and update
     `prebuiltStates`; otherwise every first start warms up on the phone (about 45 s on a
     Galaxy S20).
8. **Test.**
   - `npm test` (copy the matching `__tests__/` files).
   - On a phone, in both languages: the checklist below, the conversation log (2.4), the
     license (a wrong app id must show the license message), the first-start download and the
     `KV state restored (pre-warmed)` line, and a different voice (no wake word, no unlock).
   - If you chose a background mode: screen off, another app in front, and (mode 2) swiping the
     app away must stop the microphone and the notification.
9. **Store submission.**
   - A **privacy policy** link in the store listing **and inside the app** (the car example has
     one: `../example_car_agent/src/redesign/PrivacyPolicyLink.tsx`; this Expo app has none).
     Say what the microphone is used for and what leaves the phone (e.g. requests sent to a
     remote model).
   - Google Play: no foreground-service declaration for a foreground-only app once the service
     and permissions are removed (3.5); a background mode needs the "Background audio input"
     declaration with a video. Fill the Data safety form for the microphone and voice data.
   - App Store: the usage texts (step 4) and a reason for the `audio` background mode if you
     keep it.

---

## Quick test checklist

1. Install, prebuild and run the app (1.1; the release APK is about 108 MB); choose a
   language. English starts right away (built-in voice); any other language downloads its voice
   pack the first time (pt-BR about 167 MB): the download screen must show progress, and the app
   continues only when the download is complete (1.5). The second time, no download.
2. Pick a voice; **create the voice signature** (5 sentences); say **"Hey Coach"** (or tap
   **Start without the wake word**).
3. Choose **Local AI · Car demo** → wait for the loading screen. The first time it downloads
   the g12w model (about 382 MB) and its pre-warmed state (about 460 MB), about 840 MB on top
   of the voice pack, then is ready in about 2.5–2.8 s
   (the calories demo: about 30–40 s the first time, about 1 s afterwards). General questions
   get the "set up a remote model" message (see 2.2).
4. Try the commands in 1.4, including the trunk, the steering wheel heater and "what can you
   do?". Check the car card (tool and exact arguments), the outcome line, and that the spoken
   sentence matches what happened.
5. Say "Said the temperature to 23 degrees" in English: it must set 23 °C. "He said the
   temperature was 23" must not act.
6. Try **Local AI · Calories demo** the same way.
7. Remember the chat is turn-based by default (2.5): wait for the AI to finish before speaking
   again.
8. Also try a different voice: it must **not** activate the assistant, nor unlock the car.
9. In the car demo turn **Local confidence** on at 0.90 with **Clarify** (2.6) and say a few
   commands: uncertain ones do not run and the app asks you to say it again; clear ones still
   run. With **Remote**, uncertain ones get "For this command I need a remote agent."
