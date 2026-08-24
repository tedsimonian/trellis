import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import type { AccountCity } from './city';
import {
  NO_CHANGE,
  backFromStep,
  reduceChangeCity,
  type ChangeCityState,
} from './change-city';

/**
 * Walking between the two screens `screens-your-city.html` draws.
 *
 * The flow is the location question the product already asks, and a give-back
 * that states what a change would do before it is taken. What this file holds
 * is that back works from every screen and that nothing is answered until the
 * last press, which is the same pair of claims setting up's own reducer keeps.
 */

/** The city the finder answered with, its cell already guarded. */
const FOUND: AccountCity = {
  location: { ...loadSeason().spaces[0].location, label: 'Portland, OR' },
  climate: loadSeason().climate,
  climateWarning: null,
};

/** Two places one typed name matched, which is what sends the flow to the list. */
const MATCHES = [FOUND.location, { ...FOUND.location, label: 'Portland, ME' }] as const;

/** The flow standing on the give-back, which is where a change can be taken. */
const ON_THE_GIVE_BACK: ChangeCityState = reduceChangeCity(NO_CHANGE, {
  type: 'found',
  city: FOUND,
});

describe('where the flow opens', () => {
  it('opens on the question, with nothing found and nothing typed', () => {
    expect(NO_CHANGE.step).toBe('live');
    expect(NO_CHANGE.found).toBeNull();
    expect(NO_CHANGE.town).toBe('');
    expect(NO_CHANGE.phase.kind).toBe('asking');
  });
});

describe('what each answer moves', () => {
  it('holds the working state while the finder is out', () => {
    expect(reduceChangeCity(NO_CHANGE, { type: 'working' }).phase.kind).toBe('working');
  });

  it('says what went wrong without leaving the screen it went wrong on', () => {
    const failed = reduceChangeCity(NO_CHANGE, { type: 'failed', message: 'nope' });

    expect(failed.phase).toStrictEqual({ kind: 'failed', message: 'nope' });
    expect(failed.step).toBe('live');
  });

  it('offers the typed route, which is a first-class path and not a fallback', () => {
    expect(reduceChangeCity(NO_CHANGE, { type: 'typeATown' }).step).toBe('town');
  });

  it('keeps what has been typed, so the field is the gardener’s own', () => {
    expect(reduceChangeCity(NO_CHANGE, { type: 'setTown', town: 'Port' }).town).toBe('Port');
  });

  it('opens the list where one name matched more than one place', () => {
    const matched = reduceChangeCity(NO_CHANGE, { type: 'matches', matches: MATCHES });

    expect(matched.step).toBe('town');
    expect(matched.matches).toStrictEqual(MATCHES);
  });

  it('stands on the give-back once a city is found, and drops the list behind it', () => {
    const matched = reduceChangeCity(NO_CHANGE, { type: 'matches', matches: MATCHES });
    const found = reduceChangeCity(matched, { type: 'found', city: FOUND });

    expect(found.step).toBe('found');
    expect(found.found).toBe(FOUND);
    // Coming back to the question opens it on the field rather than on a list
    // the gardener has already chosen from.
    expect(found.matches).toStrictEqual([]);
  });
});

describe('back', () => {
  it('leaves the flow from the question, and lands on it from everywhere else', () => {
    expect(backFromStep('live')).toBeNull();
    expect(backFromStep('town')).toBe('live');
    expect(backFromStep('found')).toBe('live');
  });

  it('takes the found city away, so nothing is carried past the screen that showed it', () => {
    const back = reduceChangeCity(ON_THE_GIVE_BACK, { type: 'back' });

    expect(back.step).toBe('live');
    expect(back.found).toBeNull();
  });

  it('changes nothing at the question, because there is nothing behind it', () => {
    expect(reduceChangeCity(NO_CHANGE, { type: 'back' })).toBe(NO_CHANGE);
  });
});
