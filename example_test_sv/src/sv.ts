// Speaker-verification enrollment (the voice signature). runSpeakerVerifyEnrollment and the file helpers are COPIED from
// example_car_agent/src/speaker_verification/onboarding.ts (tested on the phones); keep them in step.
import RNFS from 'react-native-fs';
import { Platform } from 'react-native';
import {
  createSpeakerVerificationMicController,
  onSpeakerVerificationOnboardingDone,
  onSpeakerVerificationOnboardingProgress,
  onSpeakerVerificationError,
} from 'react-native-wakeword';

export const SV_ONBOARDING_SAMPLE_COUNT = 5;
// the car agent's value (src/appflow.ts): the enrollment controller's own decision threshold
export const SV_DECISION_THRESHOLD = Platform.OS === 'android' ? 0.34 : 0.35;
export const SV_SPEAKER_ID = 'owner';

/** What the user reads while each sample is recorded (the car agent's English sentences, src/speaker_verification/enrollmentSentences.ts). */
export function enrollmentSentences(wakePhrase: string): string[] {
  return [
    `${wakePhrase}, Please send a message to my friend.`,
    "How's the weather going to be today?",
    'Please set a timer for three minutes.',
    'Can you play some music for me?',
    'Every morning, I enjoy a fresh cup of coffee while watching the beautiful sunrise.',
  ];
}

export type SVEnrollmentUIHooks = {
  onStart?: (targetSamples: number) => void;
  onProgress?: (collected: number, target: number) => void;
  onComplete?: (targetSamples: number) => void;
  onFinalizing?: () => void;
};

export async function writeEnrollmentJsonToFile(enrollmentJson: string, filename = 'sv_enrollment.json') {
  const path = `${RNFS.DocumentDirectoryPath}/${filename}`;
  await RNFS.writeFile(path, enrollmentJson, 'utf8');
  console.log('[SVJS] wrote enrollment json to', path, 'len=', enrollmentJson.length);
  return path;
}

export async function loadEnrollmentJsonFromFile(filename = 'sv_enrollment.json') {
  const path = `${RNFS.DocumentDirectoryPath}/${filename}`;
  const exists = await RNFS.exists(path);
  console.log('loadEnrollmentJsonFromFile() path == ', path);

  if (!exists) {
    console.log('[SVJS] no saved enrollment json at', path);
    return null;
  }

  const enrollmentJson = await RNFS.readFile(path, 'utf8');
  if (!enrollmentJson || enrollmentJson.length < 10) {
    console.warn('[SVJS] saved enrollment json invalid at', path);
    return null;
  }

  console.log('[SVJS] loaded enrollment json from', path, 'len=', enrollmentJson.length);
  return enrollmentJson;
}

export async function runSpeakerVerifyEnrollment(
  setUiMessage?: (s: string) => void,
  sampleCount: number = SV_ONBOARDING_SAMPLE_COUNT,
  uiHooks?: SVEnrollmentUIHooks,
): Promise<string> {
  const targetSamples = Math.max(1, Math.floor(sampleCount));
  const micConfig = {
    modelPath: 'sv.dm',
    options: {
      decisionThreshold: SV_DECISION_THRESHOLD,
      // TODO IOS IGNORES tailSeconds!!! AND ANDROID DOES NOT!!!
      tailSeconds: 2.0,
      frameSize: 1280,
      maxTailSeconds: 3.0,
      cmn: true,
      expectedLayoutBDT: false,
    },
  };

  const ctrl = await createSpeakerVerificationMicController('svMic1');
  setUiMessage?.('Speaker verification: preparing mic controller...');
  uiHooks?.onStart?.(targetSamples);

  console.log('[SVJS] create mic controller...');
  await ctrl.create(JSON.stringify(micConfig));

  let collected = 0;
  let target = targetSamples;
  let enrollmentJson: string | null = null;

  const waitForNextSVStep = (controllerId: string, beforeCollected: number, timeoutMs = 25000) => {
    return new Promise<{ type: 'progress' | 'done'; ev: any }>((resolve, reject) => {
      const t = setTimeout(() => {
        offP?.();
        offD?.();
        offE?.();
        reject(new Error(`[SVJS] timeout waiting for progress/done (before=${beforeCollected})`));
      }, timeoutMs);

      const cleanup = () => {
        clearTimeout(t);
        offP?.();
        offD?.();
        offE?.();
      };

      const offE = onSpeakerVerificationError((e: any) => {
        if (e?.controllerId !== controllerId) return;
        cleanup();
        reject(new Error(`[SVJS] SV ERROR event: ${JSON.stringify(e)}`));
      });

      const offP = onSpeakerVerificationOnboardingProgress((e: any) => {
        if (e?.controllerId !== controllerId) return;
        const c = Number(e?.collected ?? 0);
        if (c > beforeCollected) {
          cleanup();
          resolve({ type: 'progress', ev: e });
        }
      });

      const offD = onSpeakerVerificationOnboardingDone((e: any) => {
        if (e?.controllerId !== controllerId) return;
        cleanup();
        resolve({ type: 'done', ev: e });
      });
    });
  };

  const offErr = onSpeakerVerificationError((e: any) => {
    console.log('[SVJS] ERROR event:', e);
  });

  const offProg = onSpeakerVerificationOnboardingProgress((e: any) => {
    if (e?.controllerId !== 'svMic1') return;
    console.log('[SVJS] PROGRESS event:', e);
    collected = Number(e?.collected ?? collected);
    target = Number(e?.target ?? target);
    uiHooks?.onProgress?.(collected, target);
  });

  // The "done" event (the enrollment JSON) is remembered from the start; its wait (FINALIZE_TIMEOUT_MS) only starts after the last
  // sample. 2026-11-22 phone: a 60 s limit counted from the FIRST sample failed anyone reading the 5 sentences slowly.
  let doneSeen = false;
  let doneArrived: (() => void) | null = null;
  const offDone = onSpeakerVerificationOnboardingDone((e: any) => {
    if (e?.controllerId !== 'svMic1' || doneSeen) return;
    doneSeen = true;
    console.log('[SVJS] DONE event:', e);
    enrollmentJson = e?.enrollmentJson ?? e?.enrollment ?? e?.json ?? null;
    doneArrived?.();
  });
  const waitForDone = () =>
    new Promise<void>((resolve, reject) => {
      if (doneSeen) return resolve();
      const t = setTimeout(() => reject(new Error('[SVJS] timeout waiting for onboarding done')), FINALIZE_TIMEOUT_MS);
      doneArrived = () => {
        clearTimeout(t);
        resolve();
      };
    });
  const release = async () => {
    offProg?.();
    offErr?.();
    offDone?.();
    // the native mic controller keeps recording until it is destroyed (2026-11-22 phone: it ran on for 44 s after a timeout)
    try { await ctrl.destroy?.(); } catch { }
  };

  try {
  setUiMessage?.(`Speaker verification: onboarding started. Collecting ${targetSamples} samples.`);
  await ctrl.beginOnboarding?.('davoice', targetSamples, true);

  for (let i = 1; i <= targetSamples; i++) {
    console.log('[SVJS] requesting embedding', i, '/', targetSamples);
    setUiMessage?.(`Speaker verification: collecting sample ${i}/${targetSamples}...`);

    const before = collected;
    const stepPromise = waitForNextSVStep('svMic1', before, SAMPLE_TIMEOUT_MS);
    await ctrl.getNextEmbeddingFromMic();
    const step = await stepPromise;

    if (step.type === 'done') {
      const e = step.ev;
      enrollmentJson = e?.enrollmentJson ?? e?.enrollment ?? e?.json ?? enrollmentJson;
      setUiMessage?.('Speaker verification: onboarding completed.');
      uiHooks?.onComplete?.(targetSamples);
      break;
    }

    setUiMessage?.(`Speaker verification: collected ${Math.min(collected, targetSamples)}/${targetSamples} samples.`);
  }

  setUiMessage?.('Speaker verification: finalizing speaker profile...');
  uiHooks?.onFinalizing?.();
  await waitForDone();

  const json: string | null = enrollmentJson;
  if (!json || typeof json !== 'string' || json.length < 10) {
    throw new Error('[SVJS] onboarding done but enrollmentJson is empty/invalid');
  }

  console.log('[SVJS] enrollmentJson len=', json.length);
  await ctrl.setEnrollmentJson(json);
  setUiMessage?.('Speaker verification: speaker profile saved.');
  return json;
  } finally {
    // success or failure: the mic controller is closed (it would fight the wake word and STT for the microphone)
    await release();
  }
}

/** How long one voice sample may take (the user reads a sentence; 2026-11-22: 30 s was too short on the phone). */
const SAMPLE_TIMEOUT_MS = 60000;
/** After the last sample, how long the speaker profile may take to build. */
const FINALIZE_TIMEOUT_MS = 30000;
