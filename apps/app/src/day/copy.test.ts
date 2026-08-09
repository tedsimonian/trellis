import { defaultUnitPreferences, type ForecastDay } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  countWord,
  countedLine,
  daysLeftSentence,
  daysPastSentence,
  finishedSentence,
  nextThingLine,
  offlineLine,
  staleWeatherLine,
  weatherLine,
} from './copy';

/** A gardener reading metric and Celsius, and one reading feet and Fahrenheit. */
const METRIC = defaultUnitPreferences('DE');
const IMPERIAL = defaultUnitPreferences('US');

/** A forecast row with the two figures the header states, and nothing decided about it. */
function forecastDay(temperatureMax: number, precipitation: number): ForecastDay {
  return {
    date: '2026-08-09',
    temperature_min_c: 18,
    temperature_max_c: temperatureMax,
    precipitation_mm: precipitation,
    precipitation_probability: null,
    soil_temperature_c: null,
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
    expect(countedLine(1)).toBe('One more thing this week');
    expect(countedLine(4)).toBe('four more things this week');
    expect(countedLine(12)).toBe('12 more things this week');
  });

  it('says nothing when there is genuinely nothing behind it', () => {
    expect(countedLine(0)).toBeNull();
  });
});

describe('the finished day', () => {
  it('counts what was done and says nothing else needs the gardener', () => {
    expect(finishedSentence(3, 0)).toBe('three done, and nothing else needs you today.');
  });

  it('owns up to what it kept back, with the number', () => {
    expect(finishedSentence(2, 5)).toBe('two done, and I have kept five more back for tomorrow.');
  });
});

describe('the header weather', () => {
  it('states the day high in whichever scale the gardener reads', () => {
    expect(weatherLine(forecastDay(29.6, 0), METRIC)).toBe('30°C');
    expect(weatherLine(forecastDay(29.6, 0), IMPERIAL)).toBe('85°F');
  });

  it('names rain only once there is enough of it to matter', () => {
    expect(weatherLine(forecastDay(22, 0.1), METRIC)).toBe('22°C');
    expect(weatherLine(forecastDay(22, 4), METRIC)).toBe('22°C, rain');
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
