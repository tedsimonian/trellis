import type { Task } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  BEHAVIOUR_NAMES,
  dayOffset,
  isWeekend,
  shareFor,
  skipsForTheWeekend,
  willDo,
  type BehaviourName,
} from './behaviour.js';

/**
 * The scripted gardener.
 *
 * The property that matters most here is not any single profile's answer rate.
 * It is that every answer is reproducible from the seed alone: a simulator whose
 * numbers move between runs cannot be used to judge a change to a rule, which is
 * the only reason the tool exists.
 */

/** How many synthetic tasks a share is measured over, large enough for the mean to settle. */
const SAMPLE_SIZE = 2000;

/**
 * How far a measured share may sit from the profile's stated one.
 *
 * At two thousand samples the standard error of a seventy-thirty split is about
 * one point, so three points is comfortably outside the noise and still tight
 * enough to catch a hash that has stopped spreading.
 */
const SHARE_TOLERANCE = 0.03;

/**
 * The room allowed when two independently seeded samples are compared to each
 * other rather than to a fixed mean.
 *
 * Both sides carry their own sampling error, so the difference between them
 * spreads about half as much again as either one does on its own. Double the
 * single-sample tolerance covers that with room to spare and still fails a hash
 * that has stopped splitting near seventy-thirty.
 */
const CROSS_SEED_TOLERANCE = SHARE_TOLERANCE * 2;

/** The share plan section 12.4 states for the realistic gardener. */
const REALISTIC_SHARE = 0.7;

/** A task carrying only the two fields any profile reads, with the rest as scenery. */
function task(id: string, templateId = 'water.outdoor.dry_spell'): Task {
  return {
    id,
    garden_space_id: 'space',
    planting_id: null,
    subject_task_id: null,
    candidate_id: id,
    template_id: templateId,
    slot_values: {},
    crop_version: null,
    headline: 'headline',
    card_body: 'body',
    instructions: 'instructions',
    diary_headline: 'diary headline',
    diary_note: 'diary note',
    success_criterion: 'criterion',
    urgency: 3,
    weather_dependent: false,
    window_start: new Date('2027-05-01T00:00:00Z'),
    window_end: new Date('2027-05-03T00:00:00Z'),
    status: 'pending',
    created_at: new Date('2027-05-01T00:00:00Z'),
  };
}

/** A run of distinct tasks, for measuring a share over. */
function sample(size: number, templateId?: string): readonly Task[] {
  return Array.from({ length: size }, (_, index) => task(`task-${String(index)}`, templateId));
}

/** The share of a sample a profile gets round to. */
function completionShare(name: BehaviourName, seed: string, tasks: readonly Task[]): number {
  return tasks.filter((entry) => willDo(name, seed, entry)).length / tasks.length;
}

describe('the seeded share', () => {
  it('gives the same answer twice for the same seed and key', () => {
    expect(shareFor('trellis', 'task-1')).toBe(shareFor('trellis', 'task-1'));
  });

  it('gives a different answer for a different seed', () => {
    expect(shareFor('trellis', 'task-1')).not.toBe(shareFor('other', 'task-1'));
  });

  it('stays inside zero and one over a large sample', () => {
    for (const entry of sample(SAMPLE_SIZE)) {
      const share = shareFor('trellis', entry.id);
      expect(share).toBeGreaterThanOrEqual(0);
      expect(share).toBeLessThan(1);
    }
  });

  it('spreads evenly enough to split a sample at any threshold', () => {
    const shares = sample(SAMPLE_SIZE).map((entry) => shareFor('trellis', entry.id));
    const below = shares.filter((share) => share < REALISTIC_SHARE).length / shares.length;
    expect(Math.abs(below - REALISTIC_SHARE)).toBeLessThan(SHARE_TOLERANCE);
  });
});

describe('who does what', () => {
  it('has the diligent gardener answer everything', () => {
    expect(completionShare('diligent', 'trellis', sample(SAMPLE_SIZE))).toBe(1);
  });

  it('has the absent gardener answer nothing', () => {
    expect(completionShare('absent', 'trellis', sample(SAMPLE_SIZE))).toBe(0);
  });

  it('has the realistic gardener answer about seventy percent of what they are handed', () => {
    const measured = completionShare('realistic', 'trellis', sample(SAMPLE_SIZE));
    expect(Math.abs(measured - REALISTIC_SHARE)).toBeLessThan(SHARE_TOLERANCE);
  });

  it('moves who answers when the seed moves, and not how many', () => {
    const tasks = sample(SAMPLE_SIZE);
    const first = tasks.filter((entry) => willDo('realistic', 'seed-a', entry)).map((e) => e.id);
    const second = tasks.filter((entry) => willDo('realistic', 'seed-b', entry)).map((e) => e.id);

    expect(first).not.toEqual(second);
    expect(Math.abs(first.length - second.length) / tasks.length).toBeLessThan(
      CROSS_SEED_TOLERANCE,
    );
  });
});

describe('the greenhouse pair', () => {
  /** The family the two greenhouse profiles disagree about, and only that family. */
  const READING = 'greenhouse.read.min_max';

  it('answers every reading request, or none of them', () => {
    const tasks = sample(SAMPLE_SIZE, READING);
    expect(completionShare('reports_readings', 'trellis', tasks)).toBe(1);
    expect(completionShare('never_reports', 'trellis', tasks)).toBe(0);
  });

  it('leaves every other family alone, so the two runs differ in one thing', () => {
    const tasks = sample(SAMPLE_SIZE);
    expect(completionShare('reports_readings', 'trellis', tasks)).toBe(
      completionShare('never_reports', 'trellis', tasks),
    );
  });
});

describe('which day of the window', () => {
  /** A window long enough that an offset has somewhere to land. */
  const WINDOW_DAYS = 5;

  it('has the diligent gardener do it the day it appears', () => {
    for (const entry of sample(100)) {
      expect(dayOffset('diligent', 'trellis', entry, WINDOW_DAYS)).toBe(0);
    }
  });

  it('never chooses a day outside the window', () => {
    for (const entry of sample(SAMPLE_SIZE)) {
      const offset = dayOffset('realistic', 'trellis', entry, WINDOW_DAYS);
      expect(offset).toBeGreaterThanOrEqual(0);
      expect(offset).toBeLessThan(WINDOW_DAYS);
    }
  });

  it('lands on the first day of a window that is only one day long', () => {
    for (const entry of sample(100)) {
      expect(dayOffset('realistic', 'trellis', entry, 1)).toBe(0);
    }
  });

  it('spreads across the window rather than piling onto one day', () => {
    const chosen = new Set(
      sample(SAMPLE_SIZE).map((entry) => dayOffset('realistic', 'trellis', entry, WINDOW_DAYS)),
    );
    expect(chosen.size).toBe(WINDOW_DAYS);
  });
});

describe('the weekend', () => {
  /** A Saturday and the Monday after it, in the fixture season. */
  const SATURDAY = new Date('2027-05-01T00:00:00Z');
  const MONDAY = new Date('2027-05-03T00:00:00Z');

  it('knows which days are which', () => {
    expect(isWeekend(SATURDAY)).toBe(true);
    expect(isWeekend(new Date('2027-05-02T00:00:00Z'))).toBe(true);
    expect(isWeekend(MONDAY)).toBe(false);
  });

  it('lets the realistic gardener skip a watering job at a weekend', () => {
    expect(skipsForTheWeekend('realistic', task('a', 'water.outdoor.dry_spell'), SATURDAY)).toBe(
      true,
    );
    expect(skipsForTheWeekend('realistic', task('a', 'water.outdoor.dry_spell'), MONDAY)).toBe(
      false,
    );
  });

  it('skips watering and nothing else', () => {
    expect(skipsForTheWeekend('realistic', task('a', 'harvest.pick_ready'), SATURDAY)).toBe(false);
  });

  it('never skips for a profile that has already decided', () => {
    const watering = task('a', 'water.outdoor.dry_spell');
    expect(skipsForTheWeekend('diligent', watering, SATURDAY)).toBe(false);
    expect(skipsForTheWeekend('absent', watering, SATURDAY)).toBe(false);
  });
});

describe('the profile list', () => {
  it('holds the three the plan names and the greenhouse pair it adds', () => {
    expect([...BEHAVIOUR_NAMES]).toEqual([
      'diligent',
      'realistic',
      'absent',
      'reports_readings',
      'never_reports',
    ]);
  });
});
