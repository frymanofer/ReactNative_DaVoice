// The weather (src/car/weather.ts): which sentences are weather questions (and which stay with the car / the agent), the place, the
// day, and the replies from a real MET Norway forecast (fixtures/met_sao_paulo.json, compact, fetched 2026-12-08 12:00 UTC).

import { answerWeather, clearWeatherCache, composeWeatherReply, detectWeatherQuestion, kindOf, summarize, type WeatherDeps } from '../src/car/weather';

const forecast = require('./fixtures/met_sao_paulo.json');
const NOW = new Date('2026-12-08T12:00:00Z');
const SP = -180;   // São Paulo, UTC-3

describe('weather questions', () => {
  const yes: Array<[string, string, Partial<ReturnType<typeof detectWeatherQuestion>>]> = [
    ['en', "What's the weather today?", { day: 'today', rain: false, place: null }],
    ['en', "What's the weather like?", { day: 'now', place: null }],
    ['en', "What's the temperature outside?", { day: 'now' }],
    ['en', 'How cold is it outside?', { day: 'now' }],
    ['en', 'Is it going to be hot today?', { day: 'today' }],
    ['en', 'Will it rain tomorrow?', { day: 'tomorrow', rain: true }],
    ['en', 'Do I need an umbrella today?', { day: 'today', rain: true }],
    ['en', "What's the weather like in Berlin?", { place: 'Berlin', day: 'now' }],
    ['en', 'What is the weather in Sao Paulo tomorrow?', { place: 'Sao Paulo', day: 'tomorrow' }],
    ['en', 'Can you check the weather for New York today?', { place: 'New York', day: 'today' }],
    ['en', "What's the weather at my destination?", { destination: true, place: null }],
    ['en', 'Tell me the weather forecast.', { day: 'now' }],
    ['pt-BR', 'Como está o tempo hoje?', { day: 'today', place: null }],
    ['pt-BR', 'Vai chover hoje?', { day: 'today', rain: true }],
    ['pt-BR', 'Qual é a previsão do tempo?', { day: 'now' }],
    ['pt-BR', 'Qual a temperatura lá fora?', { day: 'now' }],
    ['pt-BR', 'Vai fazer calor hoje?', { day: 'today' }],
    ['pt-BR', 'Como está o clima lá fora?', { day: 'now' }],
    ['pt-BR', 'Vai chover amanhã em Salvador?', { day: 'tomorrow', rain: true, place: 'Salvador', placePhrase: 'em Salvador' }],
    ['pt-BR', 'Qual a previsão do tempo para amanhã no Rio de Janeiro?', { day: 'tomorrow', place: 'Rio de Janeiro', placePhrase: 'no Rio de Janeiro' }],
    ['pt-BR', 'Como está o tempo na Bahia?', { day: 'now', place: 'Bahia', placePhrase: 'na Bahia' }],
    ['pt-BR', 'Como vai estar o tempo no destino?', { destination: true }],
  ];
  test.each(yes)('%s "%s"', (lang, text, want) => {
    const ask = detectWeatherQuestion(text, lang);
    expect(ask).not.toBeNull();
    expect(ask).toMatchObject(want as object);
  });

  const no: Array<[string, string]> = [
    ['en', "It's raining, close the windows."],
    ['en', 'Set the temperature to 22 degrees.'],
    ['en', "What's the temperature in here?"],
    ['en', "I'm cold."],
    ['en', 'Turn up the heat, it is cold outside.'],
    ['en', 'Open the sunroof.'],
    ['en', 'Navigate to Berlin.'],
    ['en', "It's raining."],
    ['pt-BR', 'Tá chovendo, fecha as janelas.'],
    ['pt-BR', 'Coloca a temperatura em 22 graus.'],
    ['pt-BR', 'Tá frio, liga o aquecimento.'],
    ['pt-BR', 'Liga o clima.'],
    ['pt-BR', 'Quanto tempo falta para chegar?'],
    ['pt-BR', 'Qual a temperatura no carro?'],
    ['pt-BR', 'Abre o teto solar.'],
    ['de', 'Wie ist das Wetter?'],
  ];
  test.each(no)('not weather: %s "%s"', (lang, text) => {
    expect(detectWeatherQuestion(text, lang)).toBeNull();
  });
});

describe('the forecast', () => {
  test('symbol codes', () => {
    expect(kindOf('lightrainshowers_day')).toBe('lightrainshowers');
    expect(kindOf('heavysnowshowersandthunder_night')).toBe('thunder');
    expect(kindOf('partlycloudy_polartwilight')).toBe('partlycloudy');
    expect(kindOf('lightssleetshowers_day')).toBe('sleet');
  });

  test('now / today / tomorrow from the São Paulo fixture', () => {
    const now = summarize(forecast, 'now', NOW, SP)!;
    expect(now.temp).toBe(22);
    const today = summarize(forecast, 'today', NOW, SP)!;
    const tomorrow = summarize(forecast, 'tomorrow', NOW, SP)!;
    for (const s of [now, today, tomorrow]) {
      expect(s.min).toBeLessThanOrEqual(s.max);
      expect(s.max).toBeLessThan(45);
      expect(s.min).toBeGreaterThan(0);
    }
    // the fixture has rain showers this afternoon (2.2 mm in the next 6 hours)
    expect(today.wet).toBe(true);
  });

  test('replies, English and Brazilian Portuguese', () => {
    const s = { temp: 22, min: 18, max: 27, kind: 'cloudy' as const, wet: false };
    const wet = { ...s, kind: 'lightrain' as const, wet: true };
    expect(composeWeatherReply({ day: 'now', rain: false, place: null, destination: false }, s, 'en', null)).toBe("Right now it's 22 degrees and cloudy.");
    expect(composeWeatherReply({ day: 'tomorrow', rain: false, place: 'Berlin', destination: false }, wet, 'en', 'Berlin'))
      .toBe('Tomorrow in Berlin it will be between 18 and 27 degrees, with light rain.');
    expect(composeWeatherReply({ day: 'today', rain: true, place: null, destination: false }, s, 'en', null))
      .toBe('No, no rain is expected today. Today it will be between 18 and 27 degrees and cloudy.');
    expect(composeWeatherReply({ day: 'now', rain: false, place: null, destination: false }, s, 'pt-BR', null)).toBe('Agora está fazendo 22 graus, e o tempo está nublado.');
    expect(composeWeatherReply({ day: 'today', rain: false, place: null, destination: false }, s, 'pt-BR', null))
      .toBe('Hoje a temperatura vai ficar entre 18 e 27 graus, e o tempo vai ficar nublado.');
    expect(composeWeatherReply({ day: 'now', rain: false, place: 'Rio de Janeiro', placePhrase: 'no Rio de Janeiro', destination: false }, s, 'pt-BR', 'Rio de Janeiro'))
      .toBe('Agora está fazendo 22 graus no Rio de Janeiro, e o tempo está nublado.');
    expect(composeWeatherReply({ day: 'tomorrow', rain: true, place: 'Salvador', destination: false }, wet, 'pt-BR', 'Salvador'))
      .toBe('Sim, a previsão é de chuva para amanhã em Salvador. Amanhã em Salvador a temperatura vai ficar entre 18 e 27 graus, com chuva fraca.');
  });
});

describe('getting it', () => {
  beforeEach(() => clearWeatherCache());
  const deps = (over: Partial<WeatherDeps> = {}): WeatherDeps & { urls: string[] } => {
    const urls: string[] = [];
    return {
      urls,
      fetchJson: async (url: string) => {
        urls.push(url);
        if (url.includes('nominatim')) return url.includes('Nowhereville') ? [] : [{ lat: '-12.97', lon: '-38.50' }];
        return forecast;
      },
      position: async () => ({ lat: -23.5512, lon: -46.6334 }),
      now: () => NOW,
      deviceOffsetMinutes: () => SP,
      ...over,
    };
  };

  test('here: the phone position, rounded to 2 decimals before it is sent', async () => {
    const d = deps();
    const reply = await answerWeather({ day: 'now', rain: false, place: null, destination: false }, 'en', { destination: null }, d);
    expect(reply).toMatch(/^Right now it's 22 degrees/);
    expect(d.urls[0]).toContain('lat=-23.55&lon=-46.63');
    expect(d.urls[0]).toContain('api.met.no/weatherapi/locationforecast/2.0/compact');
  });

  test('a named place is looked up; an unknown one is asked again', async () => {
    const d = deps();
    const reply = await answerWeather({ day: 'tomorrow', rain: false, place: 'Salvador', destination: false }, 'pt-BR', { destination: null }, d);
    expect(reply).toMatch(/^Amanhã em Salvador a temperatura vai ficar entre \d+ e \d+ graus, com /);
    expect(d.urls[0]).toContain('nominatim.openstreetmap.org/search?q=Salvador');
    expect(await answerWeather({ day: 'now', rain: false, place: 'Nowhereville', destination: false }, 'en', { destination: null }, deps()))
      .toBe("I couldn't find a place called Nowhereville. Could you say the city again?");
  });

  test('no permission, no position, no destination, offline', async () => {
    const ask = { day: 'now' as const, rain: false, place: null, destination: false };
    expect(await answerWeather(ask, 'en', { destination: null }, deps({ position: async () => 'denied' }))).toMatch(/^I need your location/);
    expect(await answerWeather(ask, 'pt-BR', { destination: null }, deps({ position: async () => null }))).toMatch(/^Não consegui pegar a sua localização/);
    expect(await answerWeather({ ...ask, destination: true }, 'en', { destination: null }, deps())).toMatch(/^There's no destination set/);
    expect(await answerWeather(ask, 'en', { destination: null }, deps({ fetchJson: async () => { throw new Error('offline'); } })))
      .toBe("I couldn't get the weather right now. Please try again in a moment.");
  });
});
