import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import { buildDay } from './day';
import { METRIC, candidateOf, seasonOf, type CandidateSpec } from './season.test-helper';

/** The instant a day is being drawn at. Midday, so a job can be past its own deadline. */
function at(date: string, hour = 12): Date {
  return new Date(`${date}T${String(hour).padStart(2, '0')}:00:00.000Z`);
}

/** A season of one day, holding the jobs the test hands it. */
function oneDay(date: string, specs: readonly CandidateSpec[]) {
  return seasonOf([{ date, released: specs.map(candidateOf) }]);
}

/** The four kinds of pressure the design system orders a day by, out of order. */
const MIXED: readonly CandidateSpec[] = [
  { id: 'job-open', from: '2026-08-09', to: '2026-08-25' },
  { id: 'job-late', from: '2026-08-08', to: '2026-08-09T06:00:00.000Z' },
  { id: 'job-closing', from: '2026-08-09', to: '2026-08-14' },
  { id: 'job-weather', from: '2026-08-09', to: '2026-08-10', weather: true },
];

/** Six jobs of one kind, which is two more than a day will ever draw. */
const SIX_JOBS: readonly CandidateSpec[] = ['a', 'b', 'c', 'd', 'e', 'f'].map((letter) => ({
  id: `job-${letter}`,
  from: '2026-08-09',
  to: '2026-08-20',
}));

describe('the four-card cap', () => {
  it('never hands over more cards than the design system draws in a day', () => {
    const day = buildDay(oneDay('2026-08-09', SIX_JOBS), '2026-08-09', at('2026-08-09'), METRIC);

    expect(tokens.renderRule.dayMaxCards).toBe(4);
    expect(day?.tasks).toHaveLength(tokens.renderRule.dayMaxCards);
  });

  it('counts everything it kept back rather than hinting at it', () => {
    const day = buildDay(oneDay('2026-08-09', SIX_JOBS), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.heldBack).toBe(SIX_JOBS.length - tokens.renderRule.dayMaxCards);
  });

  it('holds nothing back on a day that fits', () => {
    const day = buildDay(oneDay('2026-08-09', MIXED), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.tasks).toHaveLength(MIXED.length);
    expect(day?.heldBack).toBe(0);
  });
});

describe('the order a day is worked in', () => {
  it('puts weather first, then late work, then a closing window, then an open one', () => {
    const day = buildDay(oneDay('2026-08-09', MIXED), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.tasks.map((task) => task.id)).toStrictEqual([
      'job-weather',
      'job-late',
      'job-closing',
      'job-open',
    ]);
  });

  it('is the same order whichever order the jobs arrived in', () => {
    const forward = buildDay(oneDay('2026-08-09', MIXED), '2026-08-09', at('2026-08-09'), METRIC);
    const reversed = buildDay(
      oneDay('2026-08-09', [...MIXED].reverse()),
      '2026-08-09',
      at('2026-08-09'),
      METRIC,
    );

    expect(reversed?.tasks.map((task) => task.id)).toStrictEqual(
      forward?.tasks.map((task) => task.id),
    );
  });

  it('is the same order at every hour of the day it was sorted for', () => {
    const season = oneDay('2026-08-09', MIXED);

    const morning = buildDay(season, '2026-08-09', at('2026-08-09', 7), METRIC);
    const evening = buildDay(season, '2026-08-09', at('2026-08-09', 20), METRIC);

    expect(evening?.tasks.map((task) => task.id)).toStrictEqual(
      morning?.tasks.map((task) => task.id),
    );
  });

  it('separates two jobs of the same kind by the harder deadline, then by urgency', () => {
    const specs: readonly CandidateSpec[] = [
      { id: 'job-later', from: '2026-08-09', to: '2026-08-13', urgency: 4 },
      { id: 'job-sooner-quiet', from: '2026-08-09', to: '2026-08-12', urgency: 1 },
      { id: 'job-sooner-loud', from: '2026-08-09', to: '2026-08-12', urgency: 4 },
    ];

    const day = buildDay(oneDay('2026-08-09', specs), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.tasks.map((task) => task.id)).toStrictEqual([
      'job-sooner-loud',
      'job-sooner-quiet',
      'job-later',
    ]);
  });

  it('breaks the last tie on the identifier, so no order depends on input order', () => {
    const specs: readonly CandidateSpec[] = [
      { id: 'job-b', from: '2026-08-09', to: '2026-08-12' },
      { id: 'job-a', from: '2026-08-09', to: '2026-08-12' },
    ];

    const day = buildDay(oneDay('2026-08-09', specs), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.tasks.map((task) => task.id)).toStrictEqual(['job-a', 'job-b']);
  });
});

describe('which jobs a day holds', () => {
  it('carries a job forward from an earlier day while its window is still open', () => {
    const season = seasonOf([
      {
        date: '2026-08-09',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-16' })],
      },
      { date: '2026-08-12', released: [] },
    ]);

    const day = buildDay(season, '2026-08-12', at('2026-08-12'), METRIC);

    expect(day?.tasks.map((task) => task.id)).toStrictEqual(['job-stake']);
  });

  it('drops it once its window has closed', () => {
    const season = seasonOf([
      {
        date: '2026-08-09',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-11' })],
      },
      { date: '2026-08-12', released: [] },
    ]);

    const day = buildDay(season, '2026-08-12', at('2026-08-12'), METRIC);

    expect(day?.tasks).toStrictEqual([]);
  });

  it('shows one card for a job the season released on two days', () => {
    const twice = candidateOf({ id: 'job-stake', from: '2026-08-09', to: '2026-08-16' });
    const season = seasonOf([
      { date: '2026-08-09', released: [twice] },
      { date: '2026-08-10', released: [twice] },
    ]);

    const day = buildDay(season, '2026-08-10', at('2026-08-10'), METRIC);

    expect(day?.tasks).toHaveLength(1);
  });

  it('counts a repeated job once behind the day rather than once a morning', () => {
    // The same watering job, re-issued on two mornings, is one thing the
    // gardener still has to do.
    const season = seasonOf([
      { date: '2026-08-09', released: [] },
      {
        date: '2026-08-10',
        released: [
          candidateOf({
            id: 'job-water-1',
            from: '2026-08-10',
            to: '2026-08-11',
            planting: 'planting-basil',
          }),
        ],
      },
      {
        date: '2026-08-11',
        released: [
          candidateOf({
            id: 'job-water-2',
            from: '2026-08-11',
            to: '2026-08-12',
            planting: 'planting-basil',
          }),
        ],
      },
    ]);

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.tasks).toStrictEqual([]);
    expect(day?.heldBack).toBe(1);
  });

  it('knows nothing about a day the season never had', () => {
    expect(
      buildDay(oneDay('2026-08-09', MIXED), '2026-09-01', at('2026-09-01'), METRIC),
    ).toBeNull();
  });
});

describe('the next dated thing', () => {
  it('names the first later day that has any work, and what leads it', () => {
    const season = seasonOf([
      { date: '2026-08-09', released: [] },
      { date: '2026-08-10', released: [] },
      {
        date: '2026-08-11',
        released: [candidateOf({ id: 'job-stake', from: '2026-08-11', to: '2026-08-18' })],
      },
    ]);

    const day = buildDay(season, '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.next?.date).toBe('2026-08-11');
    expect(day?.next?.headline).toBe('Put a cane in for the tomato');
  });

  it('says nothing when the season ends here', () => {
    const day = buildDay(oneDay('2026-08-09', MIXED), '2026-08-09', at('2026-08-09'), METRIC);

    expect(day?.next).toBeNull();
  });
});
