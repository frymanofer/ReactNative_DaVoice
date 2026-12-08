// The weather (2026-12-08, user: "Add a get_weather tool with MET Norway"). Answered by the app, like the questions about the car
// (stateAnswers.ts): the core's command scope sends weather questions to the remote assistant before the model sees them, and a new tool
// in the model's list would change its prompt (new pre-warmed states). So the app recognizes a weather question (English, Brazilian
// Portuguese), finds the place and asks MET Norway; the model never sees the question.
//
// Place: a city the driver names ("in Berlin", "em Salvador") -> OpenStreetMap's Nominatim; "at my destination" -> the car's navigation
// destination; otherwise the phone's APPROXIMATE location (asked the first time, coarse only; rounded to 2 decimals, about 1 km, before
// it leaves the phone).
// Data: MET Norway Locationforecast 2.0 (https://api.met.no, CC BY 4.0; their terms: an identifying User-Agent, at most 4 decimals,
// respect Expires). Place search: Nominatim (© OpenStreetMap contributors, ODbL; at most 1 request a second, identifying User-Agent).
// Pure parts (detectWeatherQuestion, composeWeatherReply) are tested without the app (__tests__/weather.test.ts).

export type WeatherDay = 'now' | 'today' | 'tomorrow';
export interface WeatherAsk {
  day: WeatherDay;
  /** "Will it rain?", "Do I need an umbrella?": answered yes / no first. */
  rain: boolean;
  /** The place as the driver said it, or null (the phone's location). */
  place: string | null;
  /** "at my destination": the car's navigation destination. */
  destination: boolean;
  /** pt: the place with the driver's own preposition ("no Rio de Janeiro", "na Bahia"), or null ("em <place>"). */
  placePhrase?: string | null;
}
type Lang = 'en' | 'pt';

const USER_AGENT = 'DaVoiceCarAgent/1.0 https://davoice.io';
const MET_URL = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const TIMEOUT_MS = 8000;

function langOf(language: string): Lang | null {
  return language === 'en' ? 'en' : language === 'pt-BR' ? 'pt' : null;
}

/** Lower case, no accents, letters and digits only. */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// ---- recognizing a weather question ----

const CUE: Record<Lang, RegExp> = {
  en: /\b(weather|forecast|rain|raining|rainy|snow|snowing|umbrella|sunny|thunderstorms?|storms?|drizzle|hail)\b/,
  pt: /\b(previsao do tempo|previsao|clima|chuva|chover|chovendo|chuvoso|guarda chuva|neve|nevar|nevando|ensolarado|tempestade|trovoadas?|granizo|garoa|como (esta|ta|vai (estar|ficar)|fica) o tempo|o tempo (hoje|amanha|agora|la fora|em|no|na)|(vai (ter|fazer)|tem|faz) sol)\b/,
};
// a temperature word only with an outside / day word or a named place: "Is it going to be hot today?", "Qual a temperatura lá fora?"
const TEMP: Record<Lang, RegExp> = {
  en: /\b(temperature|degrees|hot|cold|warm|freezing|chilly)\b/,
  pt: /\b(temperatura|graus|calor|frio|quente|gelado|esfriar|esquentar)\b/,
};
const OUT: Record<Lang, RegExp> = {
  en: /\b(outside|out there|outdoors|today|tomorrow|tonight|this (morning|afternoon|evening))\b/,
  pt: /\b(la fora|hoje|amanha|de noite|a noite|a tarde|de manha|esta noite)\b/,
};
// a question or a request (a statement such as "it's raining" is not asked)
const ASKS: Record<Lang, RegExp> = {
  en: /^(what|whats|how|hows|will|is|are|does|do|did|can|could|would|should|tell|check|give|show|get|any|look|find|need|i need|i wonder)\b/,
  pt: /^(como|qual|quais|quanto|quantos|quantas|vai|sera|tem|esta|ta|me (diz|fala|conta|da)|ve|veja|verifica|confere|olha|preciso|devo|posso|pode)\b/,
};
// a car command with a car thing ("It's raining, close the windows", "tá frio, liga o aquecimento"): the agent's
const COMMAND: Record<Lang, RegExp> = {
  en: /\b(open|close|shut|lock|unlock|turn|switch|set|raise|lower|roll|start|play|put|increase|decrease|crank|navigate|drive)\b/,
  pt: /\b(abr\w*|fech\w*|liga|ligar|desliga\w*|coloca\w*|poe|bota|aumenta\w*|diminui\w*|baixa\w*|sobe|subir|levanta\w*|trava\w*|destrava\w*|toca|navega\w*|esquenta|aquece\w*|ajusta\w*|muda\w*)\b/,
};
const CAR_THING: Record<Lang, RegExp> = {
  en: /\b(windows?|sunroof|roof|doors?|wipers?|defrost\w*|seats?|ac|a c|air|fan|heater|heating|climate|music|radio|volume|trunk|car|lights?|cabin)\b/,
  pt: /\b(janelas?|vidros?|teto|portas?|limpador\w*|desembaca\w*|bancos?|ar|ventilador|ventilacao|aquecimento|clima|musica|radio|som|volume|porta malas|carro|luz|luzes)\b/,
};
const RAIN: Record<Lang, RegExp> = {
  en: /\b(rain|raining|rainy|umbrella|drizzle|showers?)\b/,
  pt: /\b(chuva|chover|chovendo|chuvoso|guarda chuva|garoa)\b/,
};
const GENERAL: Record<Lang, RegExp> = {
  en: /\b(weather|forecast|temperature|degrees)\b/,
  pt: /\b(previsao|tempo|clima|temperatura|graus)\b/,
};
const DESTINATION: Record<Lang, RegExp> = {
  en: /\b(my destination|the destination|where i m going|where we re going|where i am going|where we are going)\b/,
  pt: /\b(no destino|meu destino|onde (eu )?(vou|estou indo)|onde (a gente|nos) (vai|vamos|esta indo))\b/,
};
const TOMORROW: Record<Lang, RegExp> = { en: /\btomorrow\b/, pt: /\bamanha\b/ };
const TODAY: Record<Lang, RegExp> = {
  en: /\b(today|tonight|this (morning|afternoon|evening))\b/,
  pt: /\b(hoje|esta noite|de noite|a noite|a tarde)\b/,
};

// "in Berlin" / "em Salvador": up to four words after the preposition, without the day words after them
const PLACE: Record<Lang, RegExp> = {
  en: /\b(?:in|at|for|near)\s+((?:[\p{L}][\p{L}'’.-]*)(?:\s+[\p{L}][\p{L}'’.-]*){0,3})/iu,
  pt: /(?:^|\s)(em|no|na|nos|nas|para|pra|pro)\s+((?:[\p{L}][\p{L}'’.-]*)(?:\s+[\p{L}][\p{L}'’.-]*){0,3})/iu,
};
const PLACE_TAIL: Record<Lang, RegExp> = {
  en: /\s+(today|tomorrow|tonight|now|right now|this (morning|afternoon|evening|week)|please|later|at the moment)\b.*$/i,
  pt: /\s+(hoje|amanh[ãa]|agora|esta noite|de noite|à noite|a noite|à tarde|a tarde|de manh[ãa]|por favor|mais tarde)\b.*$/i,
};
// what follows the preposition but is not a place: "in here", "for tomorrow", "pra mim", "no carro", "lá fora"
const NOT_PLACE: Record<Lang, RegExp> = {
  en: /^(here|there|the car|my car|this car|the cabin|outside|the morning|the afternoon|the evening|the moment|a bit|a while|my area|the area|my city|my town|my location|me|us|you|today|tomorrow|tonight|now|the next|the weekend|this|that|it|my destination|the destination|where|the week|next)\b/,
  pt: /^(aqui|ali|la|o carro|meu carro|este carro|esse carro|mim|nos|voce|hoje|amanha|agora|a noite|noite|a tarde|tarde|manha|o destino|meu destino|destino|minha cidade|minha regiao|minha area|a rua|rua|o fim de semana|semana|a semana|isso|isto|onde|o tempo|tempo|chuva|chover|o clima)\b/,
};

function placeIn(userText: string, lang: Lang): { place: string; prep: string } | null {
  // every "in X" / "em X" in turn: "a previsão para amanhã no Rio de Janeiro" -> not "amanhã", then "Rio de Janeiro"
  const text = userText.replace(/[?!.,;:]+/g, ' ');
  const all = new RegExp(PLACE[lang].source, 'giu');
  for (let m = all.exec(text); m; m = all.exec(text)) {
    const raw = lang === 'pt' ? m[2] : m[1];
    const place = raw.replace(PLACE_TAIL[lang], '').trim();
    // pt: "no Rio", "na Bahia" keep their article; "em", "para", "pra", "pro" -> "em"
    const prep = lang === 'pt' && /^(no|na|nos|nas)$/i.test(m[1]) ? m[1].toLowerCase() : lang === 'pt' ? 'em' : 'in';
    if (place && !NOT_PLACE[lang].test(fold(place))) return { place, prep };
    all.lastIndex = m.index + 1;   // the next preposition may sit inside this match ("para amanhã no Rio")
  }
  return null;
}

/** A weather question, or null (anything else: the car's or the agent's). */
export function detectWeatherQuestion(userText: string, language: string): WeatherAsk | null {
  const lang = langOf(language);
  if (!lang) return null;
  const f = fold(userText);
  if (!f) return null;
  if (COMMAND[lang].test(f) && CAR_THING[lang].test(f)) return null;
  // a temperature word about the cabin ("the temperature in here", "no carro") is the car's
  if (/\b(in here|inside|in the car|no carro|aqui dentro|dentro do carro)\b/.test(f)) return null;
  const found = placeIn(userText, lang);
  const place = found?.place ?? null;
  const destination = DESTINATION[lang].test(f);
  const cue = CUE[lang].test(f) || (TEMP[lang].test(f) && (OUT[lang].test(f) || !!place || destination));
  if (!cue) return null;
  const asks = userText.includes('?') || ASKS[lang].test(f) || GENERAL[lang].test(f);
  if (!asks) return null;
  const day: WeatherDay = TOMORROW[lang].test(f) ? 'tomorrow' : TODAY[lang].test(f) ? 'today' : 'now';
  const rain = RAIN[lang].test(f) && !GENERAL[lang].test(f);
  return { day, rain, place: destination ? null : place, destination, placePhrase: !destination && found && lang === 'pt' ? `${found.prep} ${found.place}` : null };
}

// ---- the forecast ----

interface Series {
  time: string;
  data: {
    instant: { details: { air_temperature?: number } };
    next_1_hours?: { summary: { symbol_code: string }; details?: { precipitation_amount?: number } };
    next_6_hours?: { summary: { symbol_code: string }; details?: { precipitation_amount?: number } };
    next_12_hours?: { summary: { symbol_code: string } };
  };
}
export interface Forecast { properties: { timeseries: Series[] } }

type Kind = 'clearsky' | 'fair' | 'partlycloudy' | 'cloudy' | 'fog' | 'lightrain' | 'rain' | 'heavyrain' | 'lightrainshowers' | 'rainshowers'
  | 'heavyrainshowers' | 'sleet' | 'lightsnow' | 'snow' | 'heavysnow' | 'thunder';

/** MET's symbol code ("lightrainshowers_day", "heavysnowshowersandthunder_night") as one of the kinds the replies name. */
export function kindOf(symbol: string): Kind {
  const s = symbol.replace(/_(day|night|polartwilight)$/, '');
  if (s.includes('thunder')) return 'thunder';
  if (s.includes('sleet')) return 'sleet';
  if (s.includes('snow')) return s.startsWith('heavy') ? 'heavysnow' : s.startsWith('light') ? 'lightsnow' : 'snow';
  if (s.includes('rainshowers')) return s.startsWith('heavy') ? 'heavyrainshowers' : s.startsWith('light') ? 'lightrainshowers' : 'rainshowers';
  if (s.includes('rain')) return s.startsWith('heavy') ? 'heavyrain' : s.startsWith('light') ? 'lightrain' : 'rain';
  if (s === 'clearsky' || s === 'fair' || s === 'partlycloudy' || s === 'cloudy' || s === 'fog') return s;
  return 'cloudy';
}
const WET = new Set<Kind>(['lightrain', 'rain', 'heavyrain', 'lightrainshowers', 'rainshowers', 'heavyrainshowers', 'sleet', 'lightsnow', 'snow', 'heavysnow', 'thunder']);
// the strongest is named when it rains at all
const SEVERITY: Kind[] = ['thunder', 'heavyrain', 'heavysnow', 'heavyrainshowers', 'snow', 'sleet', 'rain', 'rainshowers', 'lightsnow', 'lightrain',
  'lightrainshowers', 'fog', 'cloudy', 'partlycloudy', 'fair', 'clearsky'];

const COND: Record<Lang, Record<Kind, string>> = {
  en: {
    clearsky: ', with clear skies', fair: ', with mostly clear skies', partlycloudy: ' and partly cloudy', cloudy: ' and cloudy', fog: ', with fog',
    lightrain: ', with light rain', rain: ', with rain', heavyrain: ', with heavy rain', lightrainshowers: ', with light showers',
    rainshowers: ', with showers', heavyrainshowers: ', with heavy showers', sleet: ', with sleet', lightsnow: ', with light snow',
    snow: ', with snow', heavysnow: ', with heavy snow', thunder: ', with thunderstorms',
  },
  pt: {
    // 2026-12-08 TTS check (brv3, Rich, 5x + faster-whisper): "céu" was heard as "seu" and "com trovoadas" as one word; these pass 5/5
    clearsky: ', sem nenhuma nuvem', fair: ', com poucas nuvens', partlycloudy: ', e o tempo está parcialmente nublado', cloudy: ', e o tempo está nublado',
    fog: ', com neblina', lightrain: ', com chuva fraca', rain: ', com chuva', heavyrain: ', com chuva forte',
    lightrainshowers: ', com pancadas de chuva fracas', rainshowers: ', com pancadas de chuva', heavyrainshowers: ', com pancadas de chuva fortes',
    sleet: ', com chuva e neve', lightsnow: ', com neve fraca', snow: ', com neve', heavysnow: ', com neve forte', thunder: ', com chuva e trovoadas',
  },
};
// pt "today" / "tomorrow": the cloudy ones in the future tense (", com o tempo nublado" was 4/5 in that sentence)
const COND_PT_LATER: Partial<Record<Kind, string>> = { partlycloudy: ', e o tempo vai ficar parcialmente nublado', cloudy: ', e o tempo vai ficar nublado' };

export interface Summary { temp: number; min: number; max: number; kind: Kind; wet: boolean }

/**
 * The forecast for `day` at the place's local time (`offsetMinutes` east of UTC): the temperature now, the lowest and highest in the
 * period, what the sky does (the strongest rain or snow if any, else the most common sky) and whether rain or snow is expected.
 */
export function summarize(forecast: Forecast, day: WeatherDay, now: Date, offsetMinutes: number): Summary | null {
  const series = forecast?.properties?.timeseries ?? [];
  if (series.length === 0) return null;
  const local = (d: Date) => new Date(d.getTime() + offsetMinutes * 60000);
  const nowLocal = local(now);
  const dayStart = Date.UTC(nowLocal.getUTCFullYear(), nowLocal.getUTCMonth(), nowLocal.getUTCDate()) - offsetMinutes * 60000;
  const from = day === 'tomorrow' ? dayStart + 86400000 : day === 'today' ? now.getTime() - 3600000 : now.getTime() - 3600000;
  const to = day === 'tomorrow' ? dayStart + 2 * 86400000 : day === 'today' ? dayStart + 86400000 : now.getTime() + 3 * 3600000;
  let inPeriod = series.filter((s) => {
    const t = Date.parse(s.time);
    return t >= from && t < to;
  });
  // late at night "today" has (almost) nothing left: the next hours instead
  if (inPeriod.length < 2 && day === 'today') inPeriod = series.filter((s) => Date.parse(s.time) >= now.getTime() - 3600000).slice(0, 4);
  if (inPeriod.length === 0) inPeriod = series.slice(0, 1);
  const temps = inPeriod.map((s) => s.data.instant.details.air_temperature).filter((t): t is number => typeof t === 'number');
  const first = series.find((s) => Date.parse(s.time) >= now.getTime() - 3600000) ?? series[0];
  const tempNow = first.data.instant.details.air_temperature ?? temps[0] ?? 0;
  const kinds: Kind[] = [];
  let precipitation = 0;
  for (const s of inPeriod) {
    const next = s.data.next_1_hours ?? s.data.next_6_hours;
    if (!next) continue;
    kinds.push(kindOf(next.summary.symbol_code));
    precipitation += next.details?.precipitation_amount ?? 0;
  }
  if (kinds.length === 0) kinds.push(kindOf(first.data.next_6_hours?.summary.symbol_code ?? first.data.next_12_hours?.summary.symbol_code ?? 'cloudy'));
  const wetKinds = kinds.filter((k) => WET.has(k));
  // a trace of rain in one hour isn't "rain expected": at least 0.5 mm in the period, or wet symbols for two hours
  const wet = wetKinds.length > 0 && (precipitation >= 0.5 || wetKinds.length >= 2);
  let kind: Kind;
  if (wet) kind = SEVERITY.find((k) => wetKinds.includes(k)) ?? wetKinds[0];
  else {
    const dry = kinds.filter((k) => !WET.has(k));
    const counts = new Map<Kind, number>();
    for (const k of dry.length ? dry : kinds) counts.set(k, (counts.get(k) ?? 0) + 1);
    kind = [...counts.entries()].sort((a, b) => b[1] - a[1] || SEVERITY.indexOf(a[0]) - SEVERITY.indexOf(b[0]))[0][0];
    if (WET.has(kind)) kind = 'cloudy';
  }
  return { temp: Math.round(tempNow), min: Math.round(Math.min(...(temps.length ? temps : [tempNow]))), max: Math.round(Math.max(...(temps.length ? temps : [tempNow]))), kind, wet };
}

// ---- what the driver hears ----
// pt-BR (temporary rule, until the pt-BR voice model is fixed): every sentence about six words or more, synthesized and understood 5/5.

const MESSAGES: Record<Lang, Record<'noPermission' | 'noLocation' | 'failed' | 'noDestination', string>> = {
  en: {
    noPermission: 'I need your location to check the weather here. You can also name a city.',
    noLocation: "I couldn't get your location right now. You can also name a city.",
    failed: "I couldn't get the weather right now. Please try again in a moment.",
    noDestination: "There's no destination set right now, so I can't check the weather there.",
  },
  pt: {
    noPermission: 'Preciso da sua localização para ver o tempo aqui. Você também pode dizer o nome de uma cidade.',
    noLocation: 'Não consegui pegar a sua localização agora. Você também pode dizer o nome de uma cidade.',
    failed: 'Não consegui ver a previsão do tempo agora. Tente de novo daqui a pouco.',
    noDestination: 'Não tem nenhum destino definido agora, então não consigo ver o tempo lá.',
  },
};
export function weatherMessage(language: string, key: keyof (typeof MESSAGES)['en']): string {
  return MESSAGES[langOf(language) ?? 'en'][key];
}
export function placeNotFound(language: string, place: string): string {
  return langOf(language) === 'pt'
    ? `Não encontrei nenhum lugar chamado ${place}. Pode repetir o nome da cidade?`
    : `I couldn't find a place called ${place}. Could you say the city again?`;
}

const FILLERS: Record<Lang, string[]> = {
  en: ['Let me check the latest forecast.', 'Let me see what the weather looks like.'],
  pt: ['Deixa eu ver a previsão mais recente.', 'Boa pergunta, vou olhar o tempo para você.'],
};
let fillerVariant = 0;
/** Said while the forecast is fetched (never the same twice in a row). */
export function weatherFiller(language: string): string {
  const list = FILLERS[langOf(language) ?? 'en'];
  return list[fillerVariant++ % list.length];
}

/** The reply: "Right now it's 22 degrees and cloudy." / "Amanhã em Berlim a temperatura vai ficar entre 2 e 6 graus, com chuva fraca." */
export function composeWeatherReply(ask: WeatherAsk, summary: Summary, language: string, placeName: string | null): string {
  const lang = langOf(language) ?? 'en';
  const cond = (lang === 'pt' && ask.day !== 'now' ? COND_PT_LATER[summary.kind] : undefined) ?? COND[lang][summary.kind];
  if (lang === 'pt') {
    const em = placeName ? ` ${ask.placePhrase && ask.place === placeName ? ask.placePhrase : `em ${placeName}`}` : '';
    const when = ask.day === 'tomorrow' ? 'para amanhã' : ask.day === 'today' ? 'para hoje' : 'nas próximas horas';
    const rain = ask.rain
      ? summary.wet ? `Sim, a previsão é de chuva ${when}${em}. ` : `Não, a previsão não indica chuva ${when}${em}. `
      : '';
    const main = ask.day === 'now'
      ? `Agora está fazendo ${summary.temp} graus${em}${cond}.`
      : `${ask.day === 'tomorrow' ? 'Amanhã' : 'Hoje'}${em} a temperatura vai ficar entre ${summary.min} e ${summary.max} graus${cond}.`;
    return rain + main;
  }
  const inPlace = placeName ? ` in ${placeName}` : '';
  const when = ask.day === 'tomorrow' ? 'tomorrow' : ask.day === 'today' ? 'today' : 'in the next few hours';
  const rain = ask.rain ? (summary.wet ? `Yes, rain is expected ${when}${inPlace}. ` : `No, no rain is expected ${when}${inPlace}. `) : '';
  const main = ask.day === 'now'
    ? `Right now it's ${summary.temp} degrees${inPlace}${cond}.`
    : `${ask.day === 'tomorrow' ? 'Tomorrow' : 'Today'}${inPlace} it will be between ${summary.min} and ${summary.max} degrees${cond}.`;
  return rain + main;
}

// ---- getting it (network, location) ----

export interface WeatherDeps {
  fetchJson: (url: string) => Promise<unknown>;
  /** The phone's approximate position, 'denied' (no permission) or null (not available). */
  position: () => Promise<{ lat: number; lon: number } | 'denied' | null>;
  now: () => Date;
  /** The phone's own offset from UTC in minutes (east positive). */
  deviceOffsetMinutes: () => number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const forecastCache = new Map<string, { until: number; data: Forecast }>();
const placeCache = new Map<string, { lat: number; lon: number; name: string } | null>();

/** For tests: forget the cached forecasts and places. */
export function clearWeatherCache(): void {
  forecastCache.clear();
  placeCache.clear();
}

async function findPlace(deps: WeatherDeps, place: string, lang: Lang) {
  const key = `${lang}|${fold(place)}`;
  if (placeCache.has(key)) return placeCache.get(key) ?? null;
  const url = `${NOMINATIM_URL}?q=${encodeURIComponent(place)}&format=jsonv2&limit=1&accept-language=${lang === 'pt' ? 'pt-BR' : 'en'}`;
  const found = (await deps.fetchJson(url)) as Array<{ lat: string; lon: string; name?: string }>;
  const hit = Array.isArray(found) && found[0] ? { lat: Number(found[0].lat), lon: Number(found[0].lon), name: place } : null;
  placeCache.set(key, hit && Number.isFinite(hit.lat) && Number.isFinite(hit.lon) ? hit : null);
  return placeCache.get(key) ?? null;
}

async function forecastAt(deps: WeatherDeps, lat: number, lon: number): Promise<Forecast> {
  const key = `${round2(lat)},${round2(lon)}`;
  const cached = forecastCache.get(key);
  if (cached && cached.until > deps.now().getTime()) return cached.data;
  const data = (await deps.fetchJson(`${MET_URL}?lat=${round2(lat)}&lon=${round2(lon)}`)) as Forecast;
  // MET updates about once an hour; 10 minutes keeps repeated questions off their servers
  forecastCache.set(key, { until: deps.now().getTime() + 10 * 60000, data });
  return data;
}

/** The whole answer for `ask` (never throws: a failure is said as a sentence). */
export async function answerWeather(ask: WeatherAsk, language: string, car: { destination: string | null }, deps: WeatherDeps = defaultDeps()): Promise<string> {
  const lang = langOf(language) ?? 'en';
  try {
    let where: { lat: number; lon: number } | null = null;
    let placeName: string | null = null;
    let offset: number;
    const named = ask.destination ? car.destination : ask.place;
    if (ask.destination && !car.destination) return weatherMessage(language, 'noDestination');
    if (named) {
      const found = await findPlace(deps, named, lang);
      if (!found) return placeNotFound(language, named);
      where = found;
      placeName = named;
      // the place's own day: its time zone from the longitude (close enough for "today" / "tomorrow")
      offset = Math.round(found.lon / 15) * 60;
    } else {
      const here = await deps.position();
      if (here === 'denied') return weatherMessage(language, 'noPermission');
      if (!here) return weatherMessage(language, 'noLocation');
      where = here;
      offset = deps.deviceOffsetMinutes();
    }
    const summary = summarize(await forecastAt(deps, where.lat, where.lon), ask.day, deps.now(), offset);
    if (!summary) return weatherMessage(language, 'failed');
    const reply = composeWeatherReply(ask, summary, language, placeName);
    console.log(`[Weather] ${ask.day}${ask.rain ? ' rain' : ''} ${placeName ? `"${placeName}"` : 'here'} -> ${reply}`);
    return reply;
  } catch (error) {
    console.log('[Weather] failed:', String((error as Error)?.message ?? error));
    return weatherMessage(language, 'failed');
  }
}

async function fetchJsonWithTimeout(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' }, signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function defaultDeps(): WeatherDeps {
  return {
    fetchJson: fetchJsonWithTimeout,
    position: approximatePosition,
    now: () => new Date(),
    deviceOffsetMinutes: () => -new Date().getTimezoneOffset(),
  };
}

/** The phone's approximate position: coarse permission only, asked the first time it is needed. */
async function approximatePosition(): Promise<{ lat: number; lon: number } | 'denied' | null> {
  // required lazily: the tests never load the native module
  const { PermissionsAndroid, Platform } = require('react-native') as typeof import('react-native');
  const Geolocation = require('@react-native-community/geolocation').default;
  if (Platform.OS === 'android') {
    const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION);
    if (granted !== PermissionsAndroid.RESULTS.GRANTED) return 'denied';
    Geolocation.setRNConfiguration({ skipPermissionRequests: true, locationProvider: 'android' });
  } else {
    // the permission first, waiting for the user's answer (no timeout); only then the position with its own timeout. Before
    // (2026-12-08) getCurrentPosition asked itself, and its 8 s timeout ran while "Allow While Using App" was still on screen.
    Geolocation.setRNConfiguration({ skipPermissionRequests: true, authorizationLevel: 'whenInUse' });
    const allowed = await new Promise<boolean>((resolve) => Geolocation.requestAuthorization(() => resolve(true), () => resolve(false)));
    if (!allowed) return 'denied';
  }
  return new Promise((resolve) => {
    Geolocation.getCurrentPosition(
      (p: { coords: { latitude: number; longitude: number } }) => resolve({ lat: round2(p.coords.latitude), lon: round2(p.coords.longitude) }),
      (error: { code: number; message: string }) => {
        console.log('[Weather] location not available:', error?.code, error?.message);
        resolve(error?.code === 1 ? 'denied' : null);   // 1 = PERMISSION_DENIED
      },
      { enableHighAccuracy: false, timeout: TIMEOUT_MS, maximumAge: 30 * 60000 },
    );
  });
}
