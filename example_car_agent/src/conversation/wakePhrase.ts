// The wake phrase at the start of a transcript (the wake-word mode: pre-fetched audio keeps "Hey DaVoice" in front of the request).
// Flutter: dropWakePhrase in lib/conversation/conversation_controller.dart; native: conversation/ConversationController.kt. Shared
// cases: fixtures/conversation_wake_phrase.json.

/**
 * How speech recognition also writes each wake-phrase word, as word sequences (on the phone: "Hey couch", "A coach", "Hey the
 * voice", "Hey da voice", "Hello voice").
 */
const SOUNDS_LIKE: Record<string, string[][]> = {
  // Android STT on the pre-fetched "Hey" (2026-12-08 S20: "Hate the voice. Can you open the doors?", "Hide the voice", "Take the voice"). These count
  // only in front of the next word of the phrase ("Hate the voice ..."), never alone ("Hide the car" stays).
  // 2026-12-10 S20 ("They divorce purple banana ..."): "they" too, only in front of a DaVoice form.
  hey: [['hey'], ['hi'], ['hay'], ['hei'], ['a'], ['okay'], ['ok'], ['hate'], ['hide'], ['high'], ['heat'], ['hit'], ['he'], ['take'], ['they'],
    // Portuguese STT (pt-BR) on "Hey": "Ei", "Oi", "Rei", "Eu", "E", "É" (only "ei" / "oi" also count alone).
    ['ei'], ['oi'], ['rei'], ['eu'], ['e'], ['é']],
  hello: [['hello'], ['hallo'], ['hullo'], ['hola'], ['allo'], ['hey'], ['hi']],
  coach: [['coach'], ['couch'], ['koch'], ['coachs'], ['coaches']],
  davoice: [
    ['davoice'], ['da', 'voice'], ['the', 'voice'], ['de', 'voice'], ['devoice'], ['divoice'], ['dvoice'], ['d', 'voice'],
    ['davoices'], ['the', 'voices'], ['voice'], ['voices'], ['davos'], ['davis'],
    // Android STT on the pre-fetched wake word (2026-12-08 S20: "Boys, can you open all the doors please?"). Not "you": a request
    // can start with it.
    ['boys'], ['boy'],
    // 2026-12-09 S20 (Flutter, 1 s pre-fetch): "Hey Dawn, Voice open ...", "Hey Dar, Voice open ...", "Hey, dog boys set the fan.", "Hey, John boys close the trunk?": any short word starting with
    // "d" or "j" before "voice" (or "boys"), not do / did / does / don't / just (a form word starting with "~" is a pattern for one word).
    ['~^(d(?!o$|id$|oes$|ont$)|j(?!ust$))[a-z]{0,3}$', '~^(voice|voices|boys|boy|voz|vois|vóis)$'],
    // 2026-12-10 S20 (car agent, wake phrase heard alone, then the request): "Hey device, heat the driver's seat", "They divorce
    // ...", "Age of voice. Set the volume ...", "Change your voice. Heat the driver's seat ...". "Change your voice" only first in
    // the transcript and with a pause after it (the "." form word): "Change your voice to Kate" and "Hey DaVoice, change your
    // voice." stay requests.
    ['device'], ['divorce'], ['age', 'of', 'voice'], ['change', 'your', 'voice', '.'],
    // 2026-12-13 S20: "Have a voice" (pause after it, first only, like "Change your voice").
    ['have', 'a', 'voice', '.'],
    // 2026-12-15 S20: "Eight of voice. Can you open the sunroof?" ("Age of voice" with another first word; also written "8").
    ['eight', 'of', 'voice'], ['8', 'of', 'voice'],
    // Portuguese STT (pt-BR) on "DaVoice" (2026-12-13, expected spellings, not yet seen on a phone): "Ei da voz", "Rei da voz",
    // "Hey, dá voz", "Ei devóis", "Hey Davi". Not "voz" alone: "Voz mais alta" can be a request.
    ['da', 'voz'], ['de', 'voz'], ['dá', 'voz'], ['di', 'voz'], ['davoz'], ['devoz'],
    ['da', 'vóis'], ['de', 'vóis'], ['dá', 'vóis'], ['davóis'], ['devóis'], ['davois'], ['devois'], ['davi'],
  ],
};
/** A first word that counts alone ("Hey, open the window"); "a" or "ok" only count in front of the next word of the phrase. */
const ALONE: Record<string, string[]> = { hey: ['hey', 'hi', 'hay', 'hei', 'ei', 'oi'], hello: ['hello', 'hallo', 'hullo'] };

const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const forms = (phraseWord: string): string[][] => SOUNDS_LIKE[phraseWord] ?? [[phraseWord]];
const alone = (word: string, phraseWord: string) => (ALONE[phraseWord] ?? [phraseWord]).includes(norm(word));
/** A transcript word against a form word: the same word, or "~pattern" (a regular expression for the whole word). */
const fits = (word: string | undefined, formWord: string) =>
  word !== undefined && (formWord.startsWith('~') ? new RegExp(formWord.slice(1)).test(word) : word === formWord);

/** How many words a form takes at words[at..], or -1. The form word "." takes none: a pause (, . ! ? ; :) must follow the word before. */
function formAt(words: string[], pauses: boolean[], at: number, form: string[], first: boolean): number {
  if (!first && form.includes('.')) return -1;
  let n = 0;
  for (const f of form) {
    if (f === '.') {
      if (n === 0 || !pauses[at + n - 1]) return -1;
    } else {
      if (!fits(words[at + n], f)) return -1;
      n += 1;
    }
  }
  return n;
}

/**
 * The transcript without the wake phrase that leads it, so the model never gets it: "Hey DaVoice, open the window" -> "open the
 * window". Also part of the phrase ("DaVoice, lock the car", "The voice, lock the car", "Hey, open the window"), the way
 * recognition mishears it ("Hey the voice", "Hey couch"), and the phrase said twice. Only wake words ("Hey DaVoice.", "The voice",
 * "Hey") -> '' (the request is still to come). Words are compared whole: "Coaching tips", "Heyday", "a car" stay as they are.
 */
export function dropWakePhrase(text: string, wakePhrase: string): string {
  const phrase = wakePhrase.split(/\s+/).map(norm).filter(Boolean);
  const words = [...text.matchAll(/[\p{L}\p{N}']+/gu)].map((m) => ({ w: norm(m[0]), end: (m.index ?? 0) + m[0].length }));
  if (words.length === 0) return '';
  if (phrase.length === 0) return text.trim();
  // a pause after each word: "," "." "!" "?" ";" ":" (or the end of the text)
  const pauses = words.map((x) => /^\s*([,.!?;:]|$)/u.test(text.slice(x.end)));
  let at = 0; // words consumed
  for (let round = 0; round < 3 && at < words.length; round += 1) {
    const taken = leadingPhrase(words.slice(at).map((x) => x.w), pauses.slice(at), phrase, at === 0);
    if (taken === 0) break;
    at += taken;
  }
  if (at === 0) return text.trim();
  if (at >= words.length) return '';
  return text.slice(words[at - 1].end).replace(/^[\s,.!?;:'"“”‘’-]+/u, '').trim();
}

/** How many words phrase[from..] takes at the start of words (each phrase word in one of its forms), or -1. Longest first. */
function matchFrom(words: string[], pauses: boolean[], phrase: string[], first: boolean, from: number, at = 0): number {
  if (from === phrase.length) return at;
  let best = -1;
  for (const form of forms(phrase[from])) {
    const n = formAt(words, pauses, at, form, first && at === 0);
    if (n > 0) best = Math.max(best, matchFrom(words, pauses, phrase, first, from + 1, at + n));
  }
  return best;
}

/** How many leading words are the wake phrase: all of it, its end ("davoice", "the voice"), or its first word alone ("hey"). */
function leadingPhrase(words: string[], pauses: boolean[], phrase: string[], first: boolean): number {
  for (let start = 0; start < phrase.length; start += 1) {
    const taken = matchFrom(words, pauses, phrase, first, start);
    if (taken > 0) return taken;
  }
  if (phrase.length > 1 && alone(words[0], phrase[0])) return 1;
  return 0;
}
