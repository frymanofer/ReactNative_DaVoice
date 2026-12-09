// Which way the driver wants the volume, from their own words (2026-12-09 phone: "The volume is too high..." -> the model called
// set_volume {action: "up"}, twice, 15 -> 18). set_volume corrects an "up" / "down" that contradicts a clear complaint or request.
// Only clear phrases count; a sentence with words for both ways (or none) leaves the model's choice alone. Same rules in the Flutter
// car app (lib/car/volume_words.dart, shared fixture __tests__/fixtures/volume_direction.json).

// lower case, no accents, single spaces
const fold = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'").replace(/\s+/g, ' ');

const SOUND = "(?:(?:the|o|a|esse|essa|this|that) )?(?:volume|sound|music|radio|it|this|that|som|musica)";
const DOWN = [
  `too (?:loud|high)`,
  `(?:so|very|really|way) loud`,
  `(?:hurts?|hurting) my ears`,
  `quieter`,
  `softer`,
  `(?:turn|bring|put) ${SOUND} down`,
  `(?:turn|bring) down ${SOUND}`,
  `(?:lower|reduce|decrease) ${SOUND}`,
  `volume down`,
  `(?:muito|bem|tao) alt[oa]`,
  `alt[oa] demais`,
  `(?:abaixa|abaixe|abaixar|diminui|diminua|diminuir|reduz|reduza)`,
  `(?:baixa|baixe) ${SOUND}`,
  `mais baix[oa]`,
  `estourando`,
];
const UP = [
  `too (?:low|quiet|soft)`,
  `(?:can't|cannot|can not|don't|do not) hear`,
  `(?:barely|hardly) hear`,
  `louder`,
  `(?:turn|crank|pump|bring) ${SOUND} up`,
  `(?:turn|crank|pump) up ${SOUND}`,
  `(?:raise|increase|boost) ${SOUND}`,
  `volume up`,
  `(?:muito|bem|tao) baix[oa]`,
  `baix[oa] demais`,
  `(?:aumenta|aumente|aumentar|sobe|suba|subir)`,
  `mais alt[oa]`,
  `nao (?:to|estou|consigo|da pra|da para) ouvi(?:ndo|r)`,
];
const any = (parts: string[]) => new RegExp(`(?<![a-z])(?:${parts.join('|')})(?![a-z])`);
const DOWN_RE = any(DOWN);
const UP_RE = any(UP);

/** 'up' / 'down' when the words ask clearly for one way, else null. */
export function volumeDirection(userText: string): 'up' | 'down' | null {
  const t = fold(userText);
  const down = DOWN_RE.test(t), up = UP_RE.test(t);
  return down === up ? null : down ? 'down' : 'up';
}
