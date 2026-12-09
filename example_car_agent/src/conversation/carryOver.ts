// The recognizer's text that was already sent, carried into the next request (2026-12-09 S20): a request sent on the end-of-speech
// silence leaves Android's recognition session open, so after the reply the microphone's first results start with the OLD sentence
// ("Data voice hit the driver's seat to low Te." 3 s after "Could you say it again?" -> sent again as a new request; the next request
// came as "...seat to low. Hey, Dar Voice heat the driver's seat to medium?"). The recognizer may revise the old last word
// ("The?" -> "Te."). What was sent is cut off the front of the new text; nothing left = nothing new was said.
// Same rules in the Flutter car app (lib/conversation/carry_over.dart, shared fixture __tests__/fixtures/carry_over.json).

const ACCENTS: Record<string, string> = { á: 'a', à: 'a', â: 'a', ã: 'a', é: 'e', ê: 'e', í: 'i', ó: 'o', ô: 'o', õ: 'o', ú: 'u', ü: 'u', ç: 'c' };
const norm = (w: string): string => w.toLowerCase().split('').map((c) => ACCENTS[c] ?? c).join('').replace(/[^a-z0-9]/g, '');

function distance(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return d[b.length];
}
/** The recognizer's revision of the same word ("The" -> "Te"), not a new word. */
const revised = (a: string, b: string): boolean => a === b || distance(a, b) <= Math.max(1, Math.floor(Math.max(a.length, b.length) / 3));

/** [text] without the already-sent [sent] at its front; null = it does not start with it (a new recognition session). */
export function cutCarriedOver(text: string, sent: string): string | null {
  const said = text.trim().split(/\s+/).filter(Boolean);
  const old = sent.trim().split(/\s+/).map(norm).filter(Boolean);
  if (old.length < 2) return null;
  const words = said.map(norm);
  let k = 0;
  while (k < old.length && k < words.length && words[k] === old[k]) k++;
  if (k < old.length - 1) return null;
  let rest = said.slice(k);
  // the last old word revised ("The?" -> "Te.")
  if (k === old.length - 1 && rest.length > 0 && revised(norm(rest[0]), old[k])) rest = rest.slice(1);
  return rest.join(' ');
}

// what was sent last (one recognizer at a time)
let sentText = '';

/** The recognizer's text just went out as a request. */
export function noteSentSpeech(text: string): void {
  sentText = text.trim();
}

/** A new recognizer result without what was already sent ('' = nothing new yet). */
export function withoutCarriedOver(text: string): string {
  if (!sentText || !text) return text;
  const cut = cutCarriedOver(text, sentText);
  if (cut === null) {
    sentText = ''; // a new session: its text is all new
    return text;
  }
  if (cut !== text.trim()) console.log(`[STT] carried over from the last request, cut: "${text}" -> "${cut}"`);
  return cut;
}
