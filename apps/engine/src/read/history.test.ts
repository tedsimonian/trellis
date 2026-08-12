import { describe, expect, it } from 'vitest';

import { historyFrom, type Completion } from './history.js';

/**
 * What a planting has already had done to it, derived from the completion log
 * rather than defaulted, because the answer is already in the database.
 */

const PLANTING = 'planting-1';
const OTHER = 'planting-2';

function completion(overrides: Partial<Completion> = {}): Completion {
  return { plantingId: PLANTING, family: 'water.outdoor', day: '2027-04-14', ...overrides };
}

describe('historyFrom', () => {
  it('has nothing to say about a garden with no completions', () => {
    const history = historyFrom([]);
    expect(history.lastWateredOn.size).toBe(0);
    expect(history.hardeningOffDaysDone.size).toBe(0);
  });

  it('takes the latest watering day, whatever order the rows arrive in', () => {
    const history = historyFrom([
      completion({ day: '2027-04-16' }),
      completion({ day: '2027-04-12' }),
    ]);
    expect(history.lastWateredOn.get(PLANTING)).toBe('2027-04-16');
  });

  it('counts every watering family as watering', () => {
    const history = historyFrom([
      completion({ family: 'water.indoor', day: '2027-04-15' }),
      completion({ family: 'water.greenhouse', plantingId: OTHER, day: '2027-04-15' }),
    ]);
    expect(history.lastWateredOn.get(PLANTING)).toBe('2027-04-15');
    expect(history.lastWateredOn.get(OTHER)).toBe('2027-04-15');
  });

  it('does not count a job that is not watering', () => {
    const history = historyFrom([completion({ family: 'harvest' })]);
    expect(history.lastWateredOn.size).toBe(0);
  });

  it('counts the hardening-off run rather than dating it', () => {
    const history = historyFrom([
      completion({ family: 'harden_off', day: '2027-04-12' }),
      completion({ family: 'harden_off', day: '2027-04-13' }),
      completion({ family: 'harden_off', day: '2027-04-15' }),
    ]);
    // Three confirmed days, and the gap on the fourteenth is not skipped over.
    expect(history.hardeningOffDaysDone.get(PLANTING)).toBe(3);
    expect(history.lastHardenedOffOn.get(PLANTING)).toBe('2027-04-15');
  });

  it('keeps one planting history out of another', () => {
    const history = historyFrom([
      completion({ day: '2027-04-16' }),
      completion({ plantingId: OTHER, day: '2027-04-10' }),
    ]);
    expect(history.lastWateredOn.get(PLANTING)).toBe('2027-04-16');
    expect(history.lastWateredOn.get(OTHER)).toBe('2027-04-10');
  });
});
