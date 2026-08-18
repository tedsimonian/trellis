import {
  GREENHOUSE_SUNNY_DAY_FRACTION,
  TASK_FAMILY_VALUES,
  defaultUnitPreferences,
  type ForecastDay,
} from '@trellis/domain';
import { COMPLETION_WORDS_BY_FAMILY } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import {
  THIS_MONTH,
  WEATHER_TAGS,
  WINDOW_NAME_BY_FAMILY,
  afterLine,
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

/** A forecast row with the figures the header states, and nothing decided about it. */
function forecastDay(
  temperatureMax: number,
  precipitation: number,
  temperatureMin = MILD_NIGHT_C,
  sunshine: number | null = null,
): ForecastDay {
  return {
    date: '2026-08-09',
    temperature_min_c: temperatureMin,
    temperature_max_c: temperatureMax,
    precipitation_mm: precipitation,
    precipitation_probability: null,
    soil_temperature_c: null,
    sunshine_fraction: sunshine,
    // Null because no rule reads either yet: the two came back so a threshold
    // can be derived from recordings, and deriving one is a design decision.
    wind_speed_max_kmh: null,
    reference_evapotranspiration_mm: null,
    frost_probability: 0,
    frost_band: 'none',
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
    expect(deadlineKicker(3, 'Thursday', 'Frost')).toBe('Frost before Thursday');
    expect(deadlineKicker(3, 'Wednesday', 'Heat')).toBe('Heat before Wednesday');
  });

  it('states a routine window as a span rather than as a deadline', () => {
    expect(deadlineKicker(5, 'Saturday', null)).toBe('Any day up to Saturday');
  });

  it('drops the weekday inside a day of the deadline, on either kind of job', () => {
    expect(deadlineKicker(0, 'Wednesday', 'Frost')).toBe('Today is the last day');
    expect(deadlineKicker(1, 'Thursday', null)).toBe('Tomorrow is the last day');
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

  it('names the day and the job on the next dated thing', () => {
    expect(nextThingLine('Thursday', 'Thin the radish seedlings')).toBe(
      'Thursday - Thin the radish seedlings',
    );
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
