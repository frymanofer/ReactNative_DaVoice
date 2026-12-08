# DaVoice SV Test

A small React Native test app for DaVoice speaker verification (SV). Use it to compare SV settings on a real phone:

1. **Onboarding**: record the owner's voice signature (5 sentences). It is saved on the phone and used by the two tests.
2. **Wake word loop**: say "Hey DaVoice" again and again; every detection is counted.
3. **STT + SV**: speak; only speech that passes the speaker gate is transcribed (with the speaker ids it matched).

Uses `react-native-wakeword` 1.1.177 and `react-native-davoice` 1.0.145.

## The settings

- **Speaker verification** on or off, live, in the wake word and STT together.
- **Speaker-gate timing** (milliseconds), applied live to the wake word, STT or both, no restart:
  - *Pre-roll*: audio from before the gate opened, replayed when it opens (too short: the first words are clipped).
  - *Hangover*: how long the gate stays open after the last matching check (too short: the ends of sentences are cut).
  - *Check every*: the minimum time between speaker checks (0 = every 80 ms frame; higher saves CPU).

  The defaults differ per engine and platform, so the app shows the timing in use for each and **Library defaults** puts each one back.
  The buttons under each field are a suggested grid: pre-roll 640 / 1000 / 2000, hangover 400 / 1000 / 1500, check every 0 / 160 / 250 / 500.

## How to compare settings

1. Record the voice signature (Onboarding), then turn **Speaker verification** on.
2. Pick a timing and press **Apply to both** (or **Wake only** / **STT only**).
3. Pick who is speaking (**Owner** or **Other**), start a test, and press **+1 attempt** every time you say the phrase or a sentence.
4. Repeat for each timing. Results are counted per test, timing and speaker:
   - Owner: every attempt should pass (detected / transcribed), with no clipped first words and no cut endings.
   - Other: nothing should pass.
5. **Share** sends the results table; it is also saved on the phone as `sv_test_results.json`.

On Android, `adb shell setprop log.tag.SV.SCORE DEBUG` adds the speaker scores and the time per check to logcat. The app's own log
lines start with `[SVTEST]`.

## Run

```bash
npm install
npx react-native run-android        # or: cd ios && pod install && cd .. && npx react-native run-ios
```

App id `io.davoice.svtest`. The license in `src/license.ts` is valid for this app id only.
