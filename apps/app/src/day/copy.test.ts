import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
  GREENHOUSE_SUNNY_DAY_FRACTION,
  TASK_FAMILY_VALUES,
  defaultUnitPreferences,
  forecastSchema,
  type ForecastDay,
} from '@trellis/domain';
import { COMPLETION_WORDS_BY_FAMILY } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import {
  THIS_MONTH,
  WEATHER_TAGS,
  WINDOW_NAME_BY_FAMILY,
  afterLine,
  awayLine,
  beforeMonth,
  countWord,
  countedLine,
  dayCountLine,
  daysLeftSentence,
  daysPastSentence,
  daysRange,
  deadlineKicker,
  donePrimaryLabel,
  figureRange,
  finishedSentence,
  jobPrimaryLabel,
  nextThingLine,
  neverKnownWeatherLine,
  offlineLine,
  staleWeatherLine,
  weatherLine,
  whichDayQuestion,
} from './copy';
import { loadSeason } from './season';

/** A gardener reading metric and Celsius, and one reading feet and Fahrenheit. */
const METRIC = defaultUnitPreferences('DE');
const IMPERIAL = defaultUnitPreferences('US');

/** A night warm enough that nothing the header says is about frost. */
const MILD_NIGHT_C = 18;

/**
 * A day windier than light breeze, which is what an ordinary day here is.
 *
 * The default rather than null, so that every test above the wind row states a
 * day the wind has nothing to say about and the still row is reached only where
 * a case asks for it. Force 3 begins at 12 and this is well inside it.
 */
const BREEZY_KMH = 20;

/** The figure `component-surfaces.html` puts the top of light breeze at. */
const STILL_UP_TO_KMH = 11;

/**
 * The season recording the card counted every wind figure on.
 *
 * Four levels up from this file is the repository root, and this is the one
 * recording committed under `data/fixtures/weather/seasons`. The card publishes
 * its counts against this file by name, so the counts are checkable here rather
 * than taken on trust, and a re-recording that moved them would fail loudly.
 */
const SEASON_RECORDING = path.join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  '..',
  'data',
  'fixtures',
  'weather',
  'seasons',
  '44.98_-93.26_2027-03-01.json',
);

/** How long that recording is, which is the denominator under every count below. */
const SEASON_DAYS = 245;

/**
 * Every day of it, through the schema rather than as loose JSON.
 *
 * @returns The recording's forecast rows.
 */
function seasonRecording(): readonly ForecastDay[] {
  return forecastSchema.parse(JSON.parse(readFileSync(SEASON_RECORDING, 'utf8'))).days;
}

/**
 * The sentence the header states for a day, to a gardener reading Celsius.
 *
 * @param day - The forecast row.
 * @returns The whole line, which is what the precedence decides.
 */
function sentenceFor(day: ForecastDay): string {
  return weatherLine(day, METRIC).sentence;
}

/** A forecast row with the figures the header states, and nothing decided about it. */
function forecastDay(
  temperatureMax: number,
  precipitation: number,
  temperatureMin = MILD_NIGHT_C,
  sunshine: number | null = null,
  wind: number | null = BREEZY_KMH,
): ForecastDay {
  return {
    date: '2026-08-09',
    temperature_min_c: temperatureMin,
    temperature_max_c: temperatureMax,
    precipitation_mm: precipitation,
    precipitation_probability: null,
    soil_temperature_c: null,
    sunshine_fraction: sunshine,
    wind_speed_max_kmh: wind,
    // Null because nothing reads it yet: it came back so that a threshold could
    // be derived from recordings, and deriving one is a design decision.
    reference_evapotranspiration_mm: null,
    frost_probability: 0,
    frost_band: 'none',
    temperature_min_source: 'multi_model_median',
    temperature_max_source: 'multi_model_median',
    frost_probability_resolution: 'ensemble',
    frost_member_count: 30,
  };
}

describe('numbers in a sentence', () => {
  it('spells one to nine and writes ten upward in digits', () => {
    expect(countWord(1)).toBe('one');
    expect(countWord(9)).toBe('nine');
    expect(countWord(10)).toBe('10');
    expect(countWord(23)).toBe('23');
  });

  it('names the last day rather than counting down to zero', () => {
    expect(daysLeftSentence(0)).toBe('Today is the last day');
    expect(daysLeftSentence(-1)).toBe('Today is the last day');
    expect(daysLeftSentence(1)).toBe('Tomorrow is the last day');
  });

  it('states a short window in days and a long one in weeks', () => {
    expect(daysLeftSentence(3)).toBe('3 days left');
    expect(daysLeftSentence(13)).toBe('13 days left');
    expect(daysLeftSentence(14)).toBe('2 weeks');
  });

  it('says a late job is still open rather than that it failed', () => {
    expect(daysPastSentence(1)).toBe('Still open, 1 day past');
    expect(daysPastSentence(4)).toBe('Still open, 4 days past');
  });

  it('names the day the window closed rather than claiming a day that has not passed', () => {
    // The floor said "Still open, 1 day past" within the hour of a window that
    // shut at six in the evening, because nought days had passed and the
    // sentence rounded them up to one.
    expect(daysPastSentence(0)).toBe('Still open, closed today');
  });
});

describe('the counted line', () => {
  it('states the number, because a hidden overview would be a lie', () => {
    const before = beforeMonth('September');
    expect(countedLine(1, before)).toBe('One more thing before September');
    expect(countedLine(4, before)).toBe('Four more things before September');
    expect(countedLine(20, before)).toBe('20 more things before September');
  });

  it('states the other horizon the design system draws', () => {
    expect(countedLine(2, THIS_MONTH)).toBe('Two more things this month');
    expect(countedLine(4, THIS_MONTH)).toBe('Four more things this month');
  });

  it('names the horizon it was handed and never a nearer one', () => {
    const lines = [
      countedLine(2, beforeMonth('January')),
      countedLine(2, beforeMonth('May')),
      countedLine(2, THIS_MONTH),
    ];
    expect(lines[0]).toBe('Two more things before January');
    expect(lines[1]).toBe('Two more things before May');
    for (const line of lines) {
      // The horizon this line used to claim, and the two nearest to it.
      expect(line).not.toContain('this week');
      expect(line).not.toContain('today');
      expect(line).not.toContain('tomorrow');
    }
  });

  it('spells the count one to nine and writes it in digits from ten', () => {
    expect(countedLine(9, THIS_MONTH)).toBe('Nine more things this month');
    expect(countedLine(10, THIS_MONTH)).toBe('10 more things this month');
  });

  it('says nothing when there is genuinely nothing behind it', () => {
    expect(countedLine(0, THIS_MONTH)).toBeNull();
    expect(countedLine(-1, THIS_MONTH)).toBeNull();
  });
});

describe('the primary on a card', () => {
  it('says done inside the window and mark done once it has closed', () => {
    expect(donePrimaryLabel(false)).toBe('Done');
    expect(donePrimaryLabel(true)).toBe('Mark done');
  });
});

describe('the primary on the task detail view', () => {
  it('says the job own words rather than done', () => {
    expect(jobPrimaryLabel('sow.direct')).toBe('I have sown them');
    expect(jobPrimaryLabel('water.outdoor')).toBe('I have watered it');
    expect(jobPrimaryLabel('pot_on')).toBe('I have potted it on');
  });

  it('reads the same entry the rest of the product asks its question from', () => {
    for (const family of TASK_FAMILY_VALUES) {
      const words = COMPLETION_WORDS_BY_FAMILY[family];
      expect(jobPrimaryLabel(family)).toBe(`I have ${words.claimed}`);
      expect(whichDayQuestion(family)).toContain(words.asked);
    }
  });

  it('never says done, on any job the catalogue can produce', () => {
    for (const family of TASK_FAMILY_VALUES) {
      expect(jobPrimaryLabel(family).toLowerCase()).not.toContain('done');
    }
  });
});

describe('the finished day', () => {
  it('says the day is over and leaves the tally to the count line', () => {
    expect(finishedSentence(0)).toBe('That is everything for today.');
  });

  it('owns up to what it kept back, with the number', () => {
    expect(finishedSentence(5)).toBe(
      'That is everything for today. I have kept five more back for tomorrow.',
    );
  });
});

describe('the count line over the stage', () => {
  it('names the position in the day and the size of it, in words', () => {
    expect(dayCountLine(0, 3)).toBe('The first of three');
    expect(dayCountLine(1, 3)).toBe('The second of three');
    expect(dayCountLine(2, 3)).toBe('The third of three');
  });

  it('has a sentence of its own for a day holding one job', () => {
    expect(dayCountLine(0, 1)).toBe('The only one today');
    expect(dayCountLine(1, 1)).toBe('Nothing left today');
  });

  it('states the tally once every job has been answered', () => {
    expect(dayCountLine(3, 3)).toBe('All three done');
  });

  it('says there is nothing on a day with nothing on it', () => {
    expect(dayCountLine(0, 0)).toBe('Nothing today');
  });

  it('falls back to digits past the ordinals it spells', () => {
    expect(dayCountLine(9, 12)).toBe('10 of 12');
  });
});

describe('the after line under the card', () => {
  it('counts what is still behind this job, in digits', () => {
    expect(afterLine(2)).toBe('2 more after this');
    expect(afterLine(1)).toBe('1 more after this');
  });

  it('says so when there is nothing behind it', () => {
    expect(afterLine(0)).toBe('The last one');
  });
});

describe('the kicker over a card', () => {
  it('names the weather that closes the window, and the day', () => {
    // Frost and heat share one hue, so the words are the only thing that can
    // say which. "Before Thursday" left that to the glyph.
    expect(deadlineKicker(3, 'Thursday', 'Frost')).toBe('Frost, up to Thursday');
    expect(deadlineKicker(3, 'Wednesday', 'Heat')).toBe('Heat, up to Wednesday');
  });

  it('reads the weather day inclusively, because that day is the frost itself', () => {
    // `lastUsableDate` is the last day the job can still be done, and on a frost
    // card it is the night of the frost. "Frost before Saturday" therefore sat
    // over a headline reading "Cover the tomato on Saturday night".
    const weathers = ['Frost', 'Heat'];
    const slacks = [1, 2, 3, 5, 13];
    const written = weathers.flatMap((weather) =>
      slacks.map((days) => deadlineKicker(days, 'Saturday', weather)),
    );

    expect(written.filter((phrase) => phrase.includes(' before '))).toEqual([]);
    expect(new Set(written)).toEqual(new Set(['Frost, up to Saturday', 'Heat, up to Saturday']));
  });

  it('states a routine window as a span rather than as a deadline', () => {
    expect(deadlineKicker(5, 'Saturday', null)).toBe('Any day up to Saturday');
  });

  it('drops the weekday inside a day of the deadline on a job with no weather', () => {
    expect(deadlineKicker(0, 'Wednesday', null)).toBe('Today is the last day');
    expect(deadlineKicker(1, 'Thursday', null)).toBe('Tomorrow is the last day');
  });

  it('keeps the weather word on the last day, where the weekday goes', () => {
    // A frost window spends its last day at nought slack, so this was every
    // frost card the product had ever drawn: rust-free but wordless, with the
    // flake carrying the whole difference between frost and heat.
    expect(deadlineKicker(0, 'Wednesday', 'Frost')).toBe('Frost, last day for it');
    expect(deadlineKicker(0, 'Wednesday', 'Heat')).toBe('Heat, last day for it');
  });

  it('still names the weekday on a weather job while a day remains', () => {
    expect(deadlineKicker(1, 'Thursday', 'Frost')).toBe('Frost, up to Thursday');
  });

  it('names weeks once a weekday would be ambiguous', () => {
    expect(deadlineKicker(15, 'Saturday', null)).toBe('Any time within two weeks');
  });
});

describe('a figure on the task detail view', () => {
  it('states both ends of a published range', () => {
    expect(figureRange('2 cm', '5 cm')).toBe('2 cm to 5 cm');
    expect(daysRange(25, 30)).toBe('25 to 30 days');
  });

  it('collapses a range whose ends meet', () => {
    expect(figureRange('13 mm', '13 mm')).toBe('13 mm');
    expect(daysRange(30, 30)).toBe('30 days');
  });
});

describe('the header weather', () => {
  it('states the day high in whichever scale the gardener reads', () => {
    expect(weatherLine(forecastDay(29.6, 0), METRIC).sentence).toBe('30°C');
    expect(weatherLine(forecastDay(29.6, 0), IMPERIAL).sentence).toBe('85°F');
  });

  it('says nothing about the sky where the source published no share of it', () => {
    // Shape 4. A missing measurement is a drawn state rather than a gap
    // somebody fills with a hedging word.
    expect(weatherLine(forecastDay(22, 0, MILD_NIGHT_C, null), METRIC).sentence).toBe('22°C');
  });

  it('names the sky in three words and never in a fourth', () => {
    // Shape 3, and the ladder the card publishes: half and above is bright, an
    // eighth and under is overcast, and everything between is the broken cloud.
    expect(weatherLine(forecastDay(14, 0, MILD_NIGHT_C, 0.92), METRIC).sentence).toBe(
      '14°C, bright',
    );
    expect(weatherLine(forecastDay(14, 0, MILD_NIGHT_C, 0.3), METRIC).sentence).toBe(
      '14°C, cloudy',
    );
    expect(weatherLine(forecastDay(14, 0, MILD_NIGHT_C, 0.05), METRIC).sentence).toBe(
      '14°C, overcast',
    );
  });

  it('reads each threshold at the figure itself, in the direction the card states it', () => {
    // Bright is half and above, and overcast is under an eighth, so a day
    // sitting on either figure takes the word above it.
    expect(weatherLine(forecastDay(14, 0, MILD_NIGHT_C, 0.5), METRIC).sentence).toBe(
      '14°C, bright',
    );
    expect(weatherLine(forecastDay(14, 0, MILD_NIGHT_C, 0.4999), METRIC).sentence).toBe(
      '14°C, cloudy',
    );
    expect(weatherLine(forecastDay(14, 0, MILD_NIGHT_C, 0.125), METRIC).sentence).toBe(
      '14°C, cloudy',
    );
    expect(weatherLine(forecastDay(14, 0, MILD_NIGHT_C, 0.1249), METRIC).sentence).toBe(
      '14°C, overcast',
    );
  });

  it('calls a day bright on the same share the greenhouse rule calls it bright on', () => {
    // The card asks for one number behind one word rather than two, so the
    // header reads the ventilation rule's own figure off the same field.
    const day = forecastDay(14, 0, MILD_NIGHT_C, GREENHOUSE_SUNNY_DAY_FRACTION);

    expect(weatherLine(day, METRIC).sentence).toBe('14°C, bright');
  });

  it('names rain only once there is enough of it to be rain', () => {
    // Shape 2. One millimetre, because 0.2 is a trace a gardener standing in it
    // would not call rain.
    expect(weatherLine(forecastDay(22, 1), METRIC).sentence).toBe('22°C, rain');
    expect(weatherLine(forecastDay(22, 4), METRIC).sentence).toBe('22°C, rain');
  });

  it('gives the sky back to a day whose rain is only a trace', () => {
    // The 37 days a season that sit between the old figure and the new one. At
    // 0.2 this day said rain and hid the sky; it now says what the sky did.
    expect(weatherLine(forecastDay(22, 0.4, MILD_NIGHT_C, 0.9), METRIC).sentence).toBe(
      '22°C, bright',
    );
    expect(weatherLine(forecastDay(22, 0.4, MILD_NIGHT_C, null), METRIC).sentence).toBe('22°C');
  });

  it('drops the sky on a day that reaches the rain figure, rather than naming both', () => {
    // Rain replaces the sky and never competes with it: there is one second half
    // and never two, on a day that was sunny in the afternoon and wet at night.
    expect(weatherLine(forecastDay(22, 12, MILD_NIGHT_C, 0.92), METRIC).sentence).toBe(
      '22°C, rain',
    );
  });

  it('names a still day at the figure itself, and gives it back to the sky one above', () => {
    // Shape 3, at or below 11, which is the top of light breeze on the Beaufort
    // scale. Force 3 begins at 12 and nobody calls that a still day.
    expect(
      weatherLine(forecastDay(14, 0, MILD_NIGHT_C, 0.92, STILL_UP_TO_KMH), METRIC).sentence,
    ).toBe('14°C, still');
    expect(
      weatherLine(forecastDay(14, 0, MILD_NIGHT_C, 0.92, STILL_UP_TO_KMH + 1), METRIC).sentence,
    ).toBe('14°C, bright');
  });

  it('never makes a still day out of a wind reading that is missing', () => {
    // Silence is not calm. The variable is absent from every recording made
    // before 18 August 2026, and a permissive reading of that absence would turn
    // every one of those days calm.
    expect(weatherLine(forecastDay(14, 0, MILD_NIGHT_C, 0.92, null), METRIC).sentence).toBe(
      '14°C, bright',
    );
    expect(weatherLine(forecastDay(14, 0, MILD_NIGHT_C, null, null), METRIC).sentence).toBe('14°C');
  });

  it('drops the sky on a still day rather than naming both', () => {
    // Still outranks the sky and replaces it, which it has to: every day of the
    // committed recording carries a published share, so a wind word under the
    // sky would be reached on no day of the season at all.
    for (const share of [0.92, 0.3, 0.05]) {
      expect(weatherLine(forecastDay(14, 0, MILD_NIGHT_C, share, 6), METRIC).sentence).toBe(
        '14°C, still',
      );
    }
  });

  it('says the rain and not the wind on a day that is both', () => {
    // Rain is row 2 and the wind is row 3, so the first match is the whole line.
    expect(weatherLine(forecastDay(14, 4, MILD_NIGHT_C, 0.92, 6), METRIC).sentence).toBe(
      '14°C, rain',
    );
  });

  it('says the frost and not the wind on a night that is both', () => {
    // Row 1 is the whole line whatever the four rows under it would have said.
    expect(weatherLine(forecastDay(1, 0, -2, 0.92, 6), METRIC).sentence).toBe(
      'Frost, a low around -2°C',
    );
  });

  it('draws still on 28 days of the committed season recording, and no others', () => {
    // The card's own arithmetic against the recording it counted: 34 of the 245
    // days meet the threshold, a frost speaks for two of them and rain for four,
    // so the word is drawn on 28.
    const days = seasonRecording();
    const calm = days.filter(
      (day) => day.wind_speed_max_kmh !== null && day.wind_speed_max_kmh <= STILL_UP_TO_KMH,
    );

    expect(days).toHaveLength(SEASON_DAYS);
    expect(calm).toHaveLength(34);
    expect(calm.filter((day) => sentenceFor(day).startsWith('Frost'))).toHaveLength(2);
    expect(calm.filter((day) => sentenceFor(day).endsWith(', rain'))).toHaveLength(4);
    expect(days.filter((day) => sentenceFor(day).endsWith(', still'))).toHaveLength(28);
  });

  it('costs the word bright on every one of those 28 days', () => {
    // What the shape is paid for, which the card states outright: a calm day over
    // a continent is a high-pressure day. Taking the wind figure away is enough
    // to get each of them back, which is the missing-reading rule stated over
    // real weather rather than over a fixture.
    const still = seasonRecording().filter((day) => sentenceFor(day).endsWith(', still'));

    expect(still).toHaveLength(28);
    for (const day of still) {
      expect(sentenceFor({ ...day, wind_speed_max_kmh: null })).toMatch(/, bright$/u);
    }
  });

  it('names frost in words, before the figure, in both scales', () => {
    const night = forecastDay(4, 0, -2);

    expect(weatherLine(night, METRIC).sentence).toBe('Frost, a low around -2°C');
    expect(weatherLine(night, IMPERIAL).sentence).toBe('Frost, a low around 28°F');
  });

  it('marks the same night as a frost whichever scale it is read in', () => {
    const night = forecastDay(4, 0, -2);

    expect(weatherLine(night, METRIC).frost).toBe(true);
    expect(weatherLine(night, IMPERIAL).frost).toBe(true);
  });

  it('counts a night at exactly the threshold as a frost, and one above it as none', () => {
    expect(weatherLine(forecastDay(6, 0, 0), METRIC).sentence).toBe('Frost, a low around 0°C');
    expect(weatherLine(forecastDay(6, 0, 0.4), METRIC).frost).toBe(false);
  });

  it('is the frost sentence and nothing else on a day that also rained and shone', () => {
    // Shape 1 is the whole line. The frost sentence carried ", rain" after it
    // until 17 August 2026, which was two second halves on one line.
    expect(weatherLine(forecastDay(1, 4, -1, 0.9), METRIC).sentence).toBe(
      'Frost, a low around -1°C',
    );
  });

  it('states a whole line on every day the committed recording covers', () => {
    // The other half of this file's own defect. Every shape above was correct
    // and the app still drew nothing, because the recording behind the seeded
    // season had run out and the one before it carried no share of the sky at
    // all. The words are not asserted here, because they are the recording's to
    // decide and it moves: what is asserted is that each day states a
    // temperature and that the sky is a measurement the recording carries.
    const season = loadSeason();

    expect(season.forecast.days.length).toBeGreaterThan(0);
    for (const day of season.forecast.days) {
      expect(weatherLine(day, IMPERIAL).sentence).toMatch(/\d+°F/);
      expect(day.sunshine_fraction).not.toBeNull();
    }
  });
});

describe('what the app says when it could not check', () => {
  it('never says error, never shows a code, and always dates what it knows', () => {
    const stale = staleWeatherLine('Sunday');
    const offline = offlineLine('Sunday');

    for (const line of [stale, offline]) {
      expect(line).toContain('Sunday');
      expect(line.toLowerCase()).not.toContain('error');
      expect(line.toLowerCase()).not.toContain('failed');
      expect(line).not.toMatch(/\d{3}/u);
    }
  });

  it('states the weather it has never checked in the words the card publishes', () => {
    // Transcribed rather than composed, and the one weather sentence with no day
    // in it, because a garden the app has never had a forecast for has no day
    // the app last knew something.
    expect(neverKnownWeatherLine()).toBe(
      'I have never been able to check the weather here. Nothing on this day is read off a forecast.',
    );
  });

  it('never says error and shows no code on that one either', () => {
    const line = neverKnownWeatherLine();

    expect(line.toLowerCase()).not.toContain('error');
    expect(line.toLowerCase()).not.toContain('failed');
    expect(line).not.toMatch(/\d/u);
  });

  it('names the day and the job on the next dated thing', () => {
    expect(nextThingLine('Thursday', 'Thin the radish seedlings')).toBe(
      'Thursday - Thin the radish seedlings',
    );
  });
});

describe('what the app says about the gardener having been away', () => {
  /** The one bed the sentence names, which is `scenario-coming-back.html`'s own. */
  const BACK_BEDS = { kind: 'space', name: 'back beds' } as const;

  it('states the bed and the count where nothing has gone wrong', () => {
    // The card's own specimen, with one departure: it draws "eleven days" and
    // `voice-rules.html` rule 3 publishes a word up to nine and digits from ten.
    // The rule wins, and the difference is raised in the design request.
    expect(awayLine({ kind: 'nothing_ended', place: BACK_BEDS, days: 11 })).toBe(
      'Your back beds have been on their own for 11 days. Nothing has gone wrong.',
    );
  });

  it('states the garden where there is more than one bed', () => {
    expect(awayLine({ kind: 'nothing_ended', place: { kind: 'garden' }, days: 9 })).toBe(
      'Your garden has been on its own for nine days. Nothing has gone wrong.',
    );
  });

  it('names the plant and the day instead, where something did end', () => {
    expect(
      awayLine({
        kind: 'something_ended',
        place: BACK_BEDS,
        days: 11,
        ending: { crop: 'basil', on: '2026-10-06' },
      }),
    ).toBe(
      'Your back beds have been on their own for 11 days. ' +
        'The basil did not make it through the frost on 6 October.',
    );
  });

  it('names a month rather than counting days once a season has turned', () => {
    expect(awayLine({ kind: 'season_turned', place: BACK_BEDS, since: '2026-08-09' })).toBe(
      'Your back beds have been on their own since August. ' +
        'That season is over and it is all in your diary.',
    );
  });

  it('never says error, never shows a code, and never counts past a season', () => {
    const lines = [
      awayLine({ kind: 'nothing_ended', place: BACK_BEDS, days: 11 }),
      awayLine({ kind: 'season_turned', place: { kind: 'garden' }, since: '2026-08-09' }),
    ];

    for (const line of lines) {
      expect(line.toLowerCase()).not.toContain('error');
      expect(line.toLowerCase()).not.toContain('failed');
      expect(line).not.toContain('—');
      expect(line).not.toMatch(/\d{3}/u);
    }
  });
});

describe('the word for a window', () => {
  it('names every job type, because a bar with no word at its trailing end draws half a legend', () => {
    for (const family of TASK_FAMILY_VALUES) {
      expect(WINDOW_NAME_BY_FAMILY[family].length).toBeGreaterThan(0);
    }
  });

  it('takes the design system own words for the two it publishes', () => {
    // `timeline-task-detail.html` draws `Sowing window` at this end of the
    // legend, and `timeline-window-bar.html` draws `Frost`.
    expect(WINDOW_NAME_BY_FAMILY['sow.direct']).toBe('Sowing window');
    expect(WINDOW_NAME_BY_FAMILY['frost.protect']).toBe('Frost');
  });

  it('is sentence case, which is the whole of what separates the legend step from label', () => {
    for (const family of TASK_FAMILY_VALUES) {
      const name = WINDOW_NAME_BY_FAMILY[family];

      expect(name).not.toBe(name.toUpperCase());
      expect(name[0]).toBe(name[0]?.toUpperCase());
    }
  });

  it('is the same word a weather job is given anywhere else it is named', () => {
    for (const [family, word] of Object.entries(WEATHER_TAGS)) {
      expect(word).toBe(WINDOW_NAME_BY_FAMILY[family as keyof typeof WINDOW_NAME_BY_FAMILY]);
    }
  });
});
