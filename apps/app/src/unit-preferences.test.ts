import { describe, expect, it } from 'vitest';

import {
  deviceUnitPreferences,
  regionFromLocale,
  settingValueLabel,
  unitPreferencesFrom,
  unitPreferencesSchema,
} from './unit-preferences';

/** What the amendment gives the United States and Canada. */
const IMPERIAL = { length: 'imperial', temperature: 'fahrenheit' } as const;

/** What it gives everywhere else. */
const METRIC = { length: 'metric', temperature: 'celsius' } as const;

describe('regionFromLocale', () => {
  it('reads the country out of the tags a phone actually reports', () => {
    expect(regionFromLocale('en-US')).toBe('US');
    expect(regionFromLocale('en-CA')).toBe('CA');
    expect(regionFromLocale('ko-KR')).toBe('KR');
  });

  it('skips the language and the script to find the region', () => {
    expect(regionFromLocale('zh-Hant-TW')).toBe('TW');
  });

  it('answers nothing when the tag names no region', () => {
    expect(regionFromLocale('en')).toBeNull();
    expect(regionFromLocale('')).toBeNull();
  });
});

describe('unitPreferencesFrom', () => {
  it('believes a stored choice, including a mixed one', () => {
    const mixed = { length: 'imperial', temperature: 'celsius' };
    expect(unitPreferencesFrom(JSON.stringify(mixed))).toEqual(mixed);
    expect(unitPreferencesFrom(JSON.stringify(METRIC))).toEqual(METRIC);
  });

  it('falls back rather than throwing on a value this version does not speak', () => {
    // Neither of these can come from the app itself. They can come from a hand
    // edited store or from a vocabulary value that has since been dropped, and a
    // settings row is not worth a crash on the first screen.
    expect(unitPreferencesFrom('{"length":"furlongs","temperature":"celsius"}')).toEqual(
      deviceUnitPreferences(),
    );
    expect(unitPreferencesFrom('not json at all')).toEqual(deviceUnitPreferences());
  });

  it('reads nothing stored as no choice made yet', () => {
    expect(unitPreferencesFrom(null)).toEqual(deviceUnitPreferences());
  });
});

describe('deviceUnitPreferences', () => {
  it('answers a pair the catalogue accepts, on whatever machine runs this', () => {
    // Deliberately not pinned to one answer. It reads the region the host
    // reports, so pinning it would pin the test machine's locale; what has to
    // hold is that every region produces a pair the vocabulary knows.
    expect(unitPreferencesSchema.safeParse(deviceUnitPreferences()).success).toBe(true);
    const both = deviceUnitPreferences();
    expect([IMPERIAL.length, METRIC.length]).toContain(both.length);
    expect([IMPERIAL.temperature, METRIC.temperature]).toContain(both.temperature);
  });
});

describe('unitPreferencesSchema', () => {
  it('rejects a stored shape missing one half, because both are required', () => {
    expect(unitPreferencesSchema.safeParse({ length: 'metric' }).success).toBe(false);
    expect(unitPreferencesSchema.safeParse(IMPERIAL).success).toBe(true);
  });
});

describe('settingValueLabel', () => {
  it('states each vocabulary value as the You screen writes it', () => {
    expect(settingValueLabel('metric')).toBe('Metric');
    expect(settingValueLabel('imperial')).toBe('Imperial');
    expect(settingValueLabel('celsius')).toBe('Celsius');
    expect(settingValueLabel('fahrenheit')).toBe('Fahrenheit');
  });
});
