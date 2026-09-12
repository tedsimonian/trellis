import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  forecastSchema,
  type Forecast,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { seasonFromWire } from '../day/season';
import { METRIC } from '../day/season.test-helper';
import { bookRows } from '../diary/book';
import {
  SEEDED_SEASON,
  type WireSeededDay,
  type WireSeededSeason,
} from '../generated/seeded-season';
import { settledTasks, type AnswerLog } from '../record/answers';

import { withGrowth } from './grown';
import { resettledSeason } from './replan';
import { trimmedSeason } from './trim';
import { answeredOn } from './walk.test-helper';

/**
 * The same garden, come back to five springs running.
 *
 * **The stored season only ever grew.** A rebuild keeps every day behind today
 * and plans forward from it, so a gardener who comes back each spring carries
 * every plan they have ever held: measured here at 1,225 days after five
 * returns, against a storage limit the app cannot raise. This is the shape that
 * measures it, and the shape the trim has to hold flat.
 *
 * Nothing here is a stand-in. The recording is the committed season, the
 * rebuild is `season/replan.ts`, the growth is `season/grown.ts`, and the book
 * is `diary/book.ts`. What each return leaves behind is the season a phone
 * really would have stored that morning.
 */

/**
 * The season recording, which is the same file the other walks are made over.
 *
 * Four levels up from this file is the repository root.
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

/** The whole recording, through the schema rather than as loose JSON. */
const RECORDING: Forecast = forecastSchema.parse(
  JSON.parse(readFileSync(SEASON_RECORDING, 'utf8')),
);

/** The year the recording covers, which every later one is that year shifted. */
const FIRST_YEAR = 2027;

/** How many springs the gardener comes back for, which is the shape measured. */
const RETURNS = 5;

/** How many cards the gardener works through each spring. */
const ANSWERS_A_YEAR = 3;

/** How many plants go into the bed each spring. */
const PLANTS_A_YEAR = 2;

/**
 * How much smaller the trimmed growth has to be to count as having stopped.
 *
 * An order of magnitude, which is the difference between a figure that creeps
 * and one that climbs. Stated as a ratio against the untrimmed growth rather
 * than as a number of bytes, so a change to the curated catalogue or to the
 * recording moves both sides of it together.
 */
const FLAT_ENOUGH = 10;

/** The two crops the bed holds, both of them tender, so both end at the frost. */
const CROPS: readonly string[] = ['basil', 'cherry-tomato'];

/** The seeded space, which is where the location, the climate cell and the crops come from. */
const SEEDED_SPACE = SEEDED_SEASON.spaces[0];

/** The same calendar day, moved a whole number of years. */
function yearsOn(iso: string, by: number): string {
  return `${String(Number(iso.slice(0, 4)) + by)}${iso.slice(4)}`;
}

/**
 * The recording as it would have been recorded in a later year.
 *
 * The same weather on the same calendar days, which is what makes five returns
 * one measurement rather than five different seasons. The recording runs from
 * March to November, so no day of it is ever 29 February and moving the year
 * alone keeps every day on the month and day it was recorded for.
 *
 * @param year - The year to record it for.
 * @returns The forecast.
 */
function recordingFor(year: number): Forecast {
  const by = year - FIRST_YEAR;
  if (by === 0) return RECORDING;
  return {
    ...RECORDING,
    issued_at: yearsOn(RECORDING.issued_at, by),
    days: RECORDING.days.map((day) => ({ ...day, date: yearsOn(day.date, by) })),
  };
}

/** The morning the gardener comes back in one year, which is that year's first day. */
function opensOn(year: number): string {
  return recordingFor(year).days[0]?.date ?? '';
}

/** The last day that year's plan reaches, which is where the season is left. */
function closesOn(year: number): string {
  return recordingFor(year).days.at(-1)?.date ?? '';
}

/** The two plants that go in this spring, sown where they will grow. */
function plantedIn(year: number): readonly Planting[] {
  const on = opensOn(year);
  return CROPS.map((slug) => ({
    id: `planting-${slug}-${String(year)}`,
    container_id: 'the-bed',
    crop_slug: slug,
    quantity: 3,
    source: 'seed' as const,
    status: 'active' as const,
    current_stage_key: 'seedling' as const,
    stage_entered_on: on,
    started_on: on,
    // Sown where they will grow, so nothing waits on a tray being planted out
    // and both plants really are standing in the bed the frost reaches.
    raised_under_cover: false,
    planting_year_index: 1,
    hardening_off_days_done: 0,
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
  }));
}

/** The bed, holding whatever the garden has accumulated. */
function bedHolding(plantings: readonly Planting[]): GardenSpace {
  if (SEEDED_SPACE === undefined) throw new Error('The seeded season holds no space.');
  return {
    ...SEEDED_SPACE,
    id: 'space-one-bed',
    name: 'The one bed',
    containers: [
      {
        id: 'the-bed',
        kind: 'raised_bed',
        label: 'the bed',
        depth_cm: 40,
        volume_l: 900,
        growing_medium: 'raised_bed_mix',
        quantity: 1,
      },
    ],
    plantings: [...plantings],
  };
}

/** The season a gardener opens the app on before they have described anything. */
const NOTHING_YET: WireSeededSeason = {
  ...SEEDED_SEASON,
  spaces: [bedHolding([])],
  forecast: { ...RECORDING, days: [] },
  timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.hour_plus,
  replan: null,
  days: [],
};

/** What one spring left behind, on both the plan the app stores and the one it used to. */
interface Return {
  /** The spring it is. */
  readonly year: number;
  /** The season as the app stores it now. */
  readonly wire: WireSeededSeason;
  /** How many bytes that season takes in device storage. */
  readonly bytes: number;
  /** How many plan days it holds. */
  readonly days: number;
  /** How many bytes it would have taken with nothing ever trimmed. */
  readonly untrimmedBytes: number;
  /** How many plan days that would have been. */
  readonly untrimmedDays: number;
  /** Every entry the diary holds that evening, by identifier. */
  readonly entries: readonly string[];
  /** The jobs an answer had closed by then, which is what a trim keeps. */
  readonly answered: ReadonlySet<string>;
}

/** How many bytes a season takes, which is what `SeasonProvider` writes. */
function bytesOf(wire: WireSeededSeason): number {
  return JSON.stringify(wire).length;
}

/**
 * The season as it would have been stored with nothing ever trimmed.
 *
 * Reconstructed rather than measured through a second code path, because the
 * trim runs inside `rebuiltSeason` and there is deliberately no way to turn it
 * off. It is the accumulation `rebuiltSeason` made before the trim existed:
 * every day and every weather row behind today, kept from the last time, with
 * this rebuild's own days and rows after it.
 *
 * @param was - The untrimmed season the last return left, or null on the first.
 * @param is - The season this return really produced.
 * @param today - The morning this return was planned from.
 * @returns The season that would have been stored.
 */
function neverTrimmed(
  was: WireSeededSeason | null,
  is: WireSeededSeason,
  today: string,
): WireSeededSeason {
  if (was === null) return is;
  const days: readonly WireSeededDay[] = [
    ...was.days.filter((day) => day.date < today),
    ...is.days.filter((day) => day.date >= today),
  ];
  const rows = [
    ...was.forecast.days.filter((day) => day.date < today),
    ...is.forecast.days.filter((day) => day.date >= today),
  ];
  return { ...is, forecast: { ...is.forecast, days: rows }, days };
}

/** Every diary entry a season and an answer log come to, by identifier. */
function entriesOf(wire: WireSeededSeason, log: AnswerLog, today: string): readonly string[] {
  return bookRows(seasonFromWire(wire), log, today, METRIC)
    .filter((row) => row.kind === 'entry' || row.kind === 'failure')
    .map((row) => row.entry.id);
}

/** The plan rebuilt around whatever the garden and the answer log now say. */
function replanned(wire: WireSeededSeason, log: AnswerLog, today: string): WireSeededSeason {
  return resettledSeason({
    wire,
    spaces: wire.spaces,
    crops: new Map(Object.entries(wire.crops)),
    forecast: wire.forecast,
    today,
    answered: settledTasks(log),
  });
}

/** The first few cards a plan offers from today, and the day each falls on. */
function firstCards(
  wire: WireSeededSeason,
  today: string,
  howMany: number,
): readonly { readonly id: string; readonly date: string }[] {
  return wire.days
    .filter((day) => day.date >= today)
    .flatMap((day) => day.released.map((card) => ({ id: card.id, date: day.date })))
    .slice(0, howMany);
}

/**
 * Five springs, walked one after another.
 *
 * Each one is the same four things a real return is: the gardener sows this
 * year's plants, the plan is rebuilt from that morning against this year's
 * weather, they work through the first few cards, and the season runs on to the
 * frost that ends what they sowed.
 */
function fiveReturns(): readonly Return[] {
  const returns: Return[] = [];
  let wire = NOTHING_YET;
  let untrimmed: WireSeededSeason | null = null;
  let log: AnswerLog = [];

  for (let at = 0; at < RETURNS; at += 1) {
    const year = FIRST_YEAR + at;
    const today = opensOn(year);
    const standing = wire.spaces[0]?.plantings ?? [];
    wire = {
      ...wire,
      spaces: [bedHolding([...standing, ...plantedIn(year)])],
      forecast: recordingFor(year),
    };
    wire = replanned(wire, log, today);
    log = [
      ...log,
      ...firstCards(wire, today, ANSWERS_A_YEAR).map((card) => answeredOn(card.id, card.date)),
    ];
    wire = replanned(wire, log, today);
    wire = withGrowth(wire, closesOn(year));

    untrimmed = neverTrimmed(untrimmed, wire, today);
    returns.push({
      year,
      wire,
      bytes: bytesOf(wire),
      days: wire.days.length,
      untrimmedBytes: bytesOf(untrimmed),
      untrimmedDays: untrimmed.days.length,
      entries: entriesOf(wire, log, closesOn(year)),
      answered: settledTasks(log),
    });
  }
  return returns;
}

/** The five springs, walked once for every claim below. */
const RETURNED = fiveReturns();

/**
 * One of the five springs, refusing one the walk never reached.
 *
 * Stated as a failure rather than as a guard on every claim below, because a
 * walk that stopped short is a broken measurement rather than a case a test
 * should quietly pass over.
 *
 * @param at - Which spring, counting from nought.
 * @returns What that spring left behind.
 */
function springOf(at: number): Return {
  const spring = RETURNED[at];
  if (spring === undefined) throw new Error(`The walk never reached spring ${String(at)}.`);
  return spring;
}

/** The first of them, which is the spring the garden was described in. */
const FIRST = springOf(0);

/** The last of them, which is the season a fifth-year gardener is carrying. */
const FIFTH = springOf(RETURNS - 1);

describe('the same garden, come back to five springs running', () => {
  it('stops growing, where it used to grow by a whole season every year', () => {
    // The measurement the brief was written from. Untrimmed, the stored season
    // grows by a whole plan a year and never gives one back: 245 days and
    // 393,117 bytes in the first spring, 1,225 days and 1,725,769 bytes in the
    // fifth. Trimmed, the same fifth spring holds 249 days and 405,261 bytes,
    // which is 12,144 bytes of growth over four returns against 1,332,652.
    expect(FIFTH.untrimmedDays).toBe(FIRST.untrimmedDays * RETURNS);
    expect(FIFTH.bytes - FIRST.bytes).toBeLessThan(
      (FIFTH.untrimmedBytes - FIRST.untrimmedBytes) / FLAT_ENOUGH,
    );
    // Five springs trimmed cost less than two springs did untrimmed.
    expect(FIFTH.bytes).toBeLessThan(springOf(1).untrimmedBytes);
  });

  it('holds one season, and grows only by the days an answer was given on', () => {
    // What is left of a season that has ended is the record the diary is written
    // from, which is one day for each morning the gardener answered something.
    // Everything else about that year is gone, so a spring holds its own plan
    // and a handful of days rather than every plan there has ever been.
    RETURNED.forEach((spring, at) => {
      expect(spring.days).toBeGreaterThanOrEqual(RECORDING.days.length);
      expect(spring.days).toBeLessThanOrEqual(RECORDING.days.length + at * ANSWERS_A_YEAR);
    });
  });

  it('loses no diary entry doing it', () => {
    // The captain's own reason for trimming the plan rather than the book: the
    // diary is what the gardener made and cannot be regenerated. Every entry
    // ever written is still in the book in the fifth spring.
    let was: readonly string[] = [];
    for (const spring of RETURNED) {
      for (const id of was) expect(spring.entries).toContain(id);
      expect(spring.entries.length).toBeGreaterThan(was.length);
      was = spring.entries;
    }
  });

  it('files everything the gardener answered and everything the frost ended', () => {
    // Three cards worked through and two plants lost to the frost, every spring,
    // which is twenty-five entries by the fifth.
    expect(FIFTH.entries).toHaveLength(RETURNS * (ANSWERS_A_YEAR + PLANTS_A_YEAR));
  });

  it('is a no-op run over the season it has already trimmed', () => {
    // Storage that has been trimmed is trimmed: the same object back, which is
    // what stops `SeasonProvider` writing a season that did not change.
    const again = trimmedSeason({
      wire: FIFTH.wire,
      today: opensOn(FIRST_YEAR + RETURNS - 1),
      answered: FIFTH.answered,
    });

    expect(again).toBe(FIFTH.wire);
  });
});
