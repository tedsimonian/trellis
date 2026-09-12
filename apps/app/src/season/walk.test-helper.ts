import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  forecastSchema,
  type Forecast,
  type GardenSpace,
  type Planting,
  type PlantingStatus,
  type StageKey,
  type TimeInvestment,
} from '@trellis/domain';

import { seasonFromWire, type Season } from '../day/season';
import {
  SEEDED_SEASON,
  type WireCandidate,
  type WireSeededSeason,
} from '../generated/seeded-season';
import { settledTasks, type AnswerLog } from '../record/answers';

import { withGrowth } from './grown';
import { observationsFrom, withObservations } from './observed';
import { oneTimeJobsFrom, withOneTimeJobs } from './once';
import {
  resettledSeason,
  resownSeason,
  restagedSeason,
  restockedSeason,
  reshadedSeason,
  rewateredSeason,
  reworkedSeason,
} from './replan';
import { stockingsFrom, withStockings } from './stocked';
import { forecastStillReaches, sowingsFrom, withSowings } from './sown';
import { shadingsFrom, withShadings } from './shaded';
import { wateringsFrom, withWaterings } from './watered';
import { withWorkDone, workDoneFrom } from './worked';

/**
 * A gardener walking a whole season on the phone, for the tests that ask what a
 * bridge is worth.
 *
 * Two of them do. `season/once.test.ts` asks what recording a finished job is
 * worth, and `season/watered.test.ts` asks what recording a watering is worth,
 * and both answer it the same way: walk the committed recording twice, once with
 * every bridge the app mounts and once with the one under test taken out, and
 * compare. One harness rather than two, because two would drift and the second
 * would quietly stop being what the first proves. That is the same argument
 * `season/season.test-helper.ts` already makes about its second bed.
 *
 * Nothing here is a stand-in. Every bridge is the shipped module, the rebuild is
 * `season/replan.ts`, the guard between them is the one `use-season.tsx` makes,
 * and the order is the order `app.tsx` mounts them in.
 */

/**
 * The season recording, which is the same file `day/copy.test.ts` counts on.
 *
 * Four levels up from this file is the repository root. Committed rather than
 * fetched, so every count is reproducible and a re-recording that moved one
 * would fail loudly.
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

/** How long that recording is, which is the season every count is over. */
export const SEASON_DAYS = 245;

/**
 * The week a walk is made under, which is the widest band's own.
 *
 * A one-plant garden wants far less than any band holds, so the cap never bites
 * and a count is the rule's own. See `weeklyReleaseCap`.
 */
const WALK_INVESTMENT: TimeInvestment = TIME_INVESTMENT_BY_WEEKLY_BAND.hour_plus;

/** How many plants stand in the bed, which the committed fixture also states. */
const PLANTS_IN_THE_BED = 3;

/** The whole recording, through the schema rather than as loose JSON. */
export const RECORDING: Forecast = forecastSchema.parse(
  JSON.parse(readFileSync(SEASON_RECORDING, 'utf8')),
);

/** The first day of it, which is the day the plant is chosen and the plan starts. */
export const FIRST_DAY = RECORDING.days[0]?.date ?? '';

/** The seeded space, which is where the location, the climate cell and the crops come from. */
const SEEDED_SPACE = SEEDED_SEASON.spaces[0];

/**
 * One plant in one bed, planned over the whole recording.
 *
 * The committed `data/fixtures/minneapolis-cherry-tomato-alone.yaml` says the
 * same thing to the season simulator; this is that garden in the shape the phone
 * stores, so the two counts are about one garden rather than two.
 *
 * Chosen and `planned` on the recording's own first day, the whole spine runs
 * inside the season: sown indoors, hardened off, planted out, staked, pinched
 * and picked. Standing `active` at a stage instead is how a plan is made to
 * offer one family's card on its very first morning, which is what the claims
 * about a rule itself are made against.
 *
 * @param cropSlug - Which of the seeded garden's crops stands in the bed.
 * @param stage - The stage it stands at, which is where its own spine carries on.
 * @param status - Whether it is only chosen, or already in the ground.
 * @param source - Whether the gardener sows it or buys it as a plant.
 * @returns The plan, as the app would hold it.
 */
function oneBedPlanned(
  cropSlug: string,
  stage: StageKey,
  status: PlantingStatus,
  source: Planting['source'],
): WireSeededSeason {
  if (SEEDED_SPACE === undefined) throw new Error('The seeded season holds no space.');
  const space: GardenSpace = {
    ...SEEDED_SPACE,
    id: `space-minneapolis-${cropSlug}-alone`,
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
    plantings: [
      {
        id: `planting-${cropSlug}`,
        container_id: 'the-bed',
        crop_slug: cropSlug,
        quantity: PLANTS_IN_THE_BED,
        source,
        status,
        current_stage_key: stage,
        stage_entered_on: FIRST_DAY,
        planting_year_index: 1,
        hardening_off_days_done: 0,
        supply_marks: [],
        jobs_done: [],
        empty_handed_pickings: 0,
      },
    ],
  };
  const chosen: WireSeededSeason = {
    ...SEEDED_SEASON,
    spaces: [space],
    forecast: RECORDING,
    timeInvestment: WALK_INVESTMENT,
    replan: null,
    // No days at all, because a rebuild keeps every day behind the one it is
    // planning from and the seeded artefact's own days are a year earlier. Left
    // in, they would be carried whole into this plan and every card counted
    // would be one the seeded Minneapolis garden released.
    days: [],
  };
  return resettledSeason({
    wire: chosen,
    spaces: chosen.spaces,
    crops: new Map(Object.entries(chosen.crops)),
    forecast: chosen.forecast,
    today: FIRST_DAY,
    // Nobody has answered anything on the morning the garden is set up.
    answered: new Set(),
  });
}

/**
 * One plant the gardener sows, alone in a bed, planned over the whole recording.
 *
 * @param cropSlug - Which of the seeded garden's crops stands in the bed.
 * @param stage - The stage it stands at, which is where its own spine carries on.
 * @param status - Whether it is only chosen, or already in the ground.
 * @returns The plan, as the app would hold it.
 */
export function aloneInABed(
  cropSlug: string,
  stage: StageKey,
  status: PlantingStatus,
): WireSeededSeason {
  return oneBedPlanned(cropSlug, stage, status, 'seed');
}

/**
 * One plant somebody else raised, chosen and not yet collected, alone in a bed.
 *
 * The other beginning `plantings.source` names, and the one no sowing job is
 * ever offered for. It stands at `seedling` because that is where
 * `startingStageFor` parks a bought plant: sowing and germination have already
 * happened to it. The plan is built from that source rather than restated on top
 * of a plan built for a seed, because the plan is what decides which cards the
 * bed is ever offered.
 *
 * @param cropSlug - Which of the seeded garden's crops stands in the bed.
 * @returns The plan, as the app would hold it.
 */
export function boughtAloneInABed(cropSlug: string): WireSeededSeason {
  return oneBedPlanned(cropSlug, 'seedling', 'planned', 'seedling');
}

/** The season as the app draws it, which is what every rule reads. */
export function drawn(wire: WireSeededSeason): Season {
  return seasonFromWire(wire);
}

/** One answer, in the shape the day writes and the task detail view writes. */
export function answeredOn(taskId: string, date: string): AnswerLog[number] {
  return {
    answer: 'done',
    taskId,
    effectiveOn: date,
    answeredOn: date,
    occurredAt: `${date}T09:00:00.000Z`,
    source: 'just-now',
  };
}

/** One bridge of the app, folded and rebuilt exactly as its own store method is. */
type Bridge = (wire: WireSeededSeason, log: AnswerLog, today: string) => WireSeededSeason;

/**
 * One of the app's bridges, as the store runs it.
 *
 * The two steps every `with*` in `use-season.tsx` takes and the guard between
 * them: what the gardener said is written first because it is a fact about a day
 * that has already happened, and the plan is rebuilt second because a rebuild
 * needs weather reaching forward from today. A fold that moved nothing hands the
 * same season back and no rebuild happens at all, which is the ordinary morning.
 *
 * @param read - The rule that reads the answer log against the drawn season.
 * @param write - The fold that puts what it found onto the stored season.
 * @param rebuild - The replay that rebuilds the plan around it.
 * @returns The bridge, ready to be run on a morning.
 */
function bridging<T>(
  read: (season: Season, log: AnswerLog) => T,
  write: (wire: WireSeededSeason, found: T) => WireSeededSeason,
  rebuild: (input: Parameters<typeof resettledSeason>[0]) => WireSeededSeason,
): Bridge {
  return (wire, log, today) => {
    const written = write(wire, read(seasonFromWire(wire), log));
    if (written === wire || !forecastStillReaches(written, today)) return written;
    return rebuild({
      wire: written,
      spaces: written.spaces,
      crops: new Map(Object.entries(written.crops)),
      forecast: written.forecast,
      today,
      // The same reading `SeasonProvider` hands a rebuild, so a walk cannot
      // replace a card this scripted gardener has already answered.
      answered: settledTasks(log),
    });
  };
}

/** What each bridge is called here, which is what a walk leaves out by name. */
export type BridgeName =
  'sowing' | 'stocking' | 'observation' | 'work' | 'settling' | 'watering' | 'shading';

/**
 * Every bridge, in the order `app.tsx` mounts them.
 *
 * The order is the app's own and is kept rather than reasoned about again here:
 * `record/use-new-answers.ts` runs each of these once per new answer log, and a
 * walk that ran them in another order would be measuring an app nobody ships.
 */
const BRIDGES: readonly (readonly [BridgeName, Bridge])[] = [
  ['sowing', bridging(sowingsFrom, withSowings, resownSeason)],
  ['stocking', bridging(stockingsFrom, withStockings, restockedSeason)],
  ['observation', bridging(observationsFrom, withObservations, restagedSeason)],
  ['work', bridging(workDoneFrom, withWorkDone, reworkedSeason)],
  ['settling', bridging(oneTimeJobsFrom, withOneTimeJobs, resettledSeason)],
  ['watering', bridging(wateringsFrom, withWaterings, rewateredSeason)],
  ['shading', bridging(shadingsFrom, withShadings, reshadedSeason)],
];

/**
 * The app as it ships, or the app with one bridge taken out.
 *
 * Taking one out is how a walk measures what that bridge is worth: the two
 * seasons differ in exactly one answer reaching the garden, so every count that
 * moves between them moved because of it.
 *
 * @param without - The bridge to leave out, or null for the app as it ships.
 * @returns The bridges to run each morning, in the app's own order.
 */
function appBridges(without: BridgeName | null): readonly Bridge[] {
  return BRIDGES.filter(([name]) => name !== without).map(([, bridge]) => bridge);
}

/** One card, the day it was handed over, and the plan it was handed out of. */
export interface Morning {
  readonly card: WireCandidate;
  readonly date: string;
  readonly plan: WireSeededSeason;
}

/** What a whole season on the phone came to. */
export interface Walk {
  /** How many cards of each family the gardener was handed, in all. */
  readonly handed: ReadonlyMap<string, number>;
  /**
   * The same, split by the plant each card was about.
   *
   * Keyed on the family and the plant together, because most of what these
   * counts are about is one plant rather than one garden: a bed that sows a
   * fresh batch every fortnight is thinned once for each batch, and a count over
   * the whole garden could not tell that from a batch being thinned every
   * fortnight.
   */
  readonly perPlant: ReadonlyMap<string, number>;
  /**
   * Every day a card of each family and plant was handed over, oldest first.
   *
   * Kept because a count alone cannot say whether two cards were a fortnight
   * apart or two mornings running, and the gap is the whole of what a cadence
   * means.
   */
  readonly daysPerPlant: ReadonlyMap<string, readonly string[]>;
  /**
   * The first card of each family, and the plan the gardener held that morning.
   *
   * Kept as the walk goes rather than read off the season it ended on, because a
   * rebuild rewrites the day it plans from as well as the days after it: an
   * acquisition answered on a morning is gone from that morning by the evening,
   * which is the whole point of answering it.
   */
  readonly firstSeen: ReadonlyMap<string, Morning>;
  /** The garden the season ended on, which is what the records were written to. */
  readonly wire: WireSeededSeason;
}

/**
 * A diligent gardener walking every morning of the season and answering all of it.
 *
 * The same gardener `tools/simulate-season --behaviour diligent` walks with, on
 * the phone instead of in the engine: every card the day holds is answered Done
 * on the day it was released, and the plan the next morning is drawn off the
 * season those answers produced. Counting the days of the plan built once at the
 * start would count a plan nobody ever held.
 *
 * @param start - The plan the gardener opens the app on.
 * @param without - The bridge to leave out, or null for the app as it ships.
 * @returns Every count, and the garden the season ended on.
 */
export function walked(start: WireSeededSeason, without: BridgeName | null): Walk {
  const bridges = appBridges(without);
  const handed = new Map<string, number>();
  const perPlant = new Map<string, number>();
  const daysPerPlant = new Map<string, string[]>();
  const firstSeen = new Map<string, Morning>();
  let wire = start;
  let log: AnswerLog = [];
  // Indexed rather than iterated, because the plan is rebuilt inside the loop
  // and the array walked is the one the last morning produced.
  let at = 0;
  while (at < wire.days.length) {
    const day = wire.days[at];
    at += 1;
    if (day === undefined) break;
    if (day.released.length === 0) continue;
    for (const card of day.released) {
      handed.set(card.family, (handed.get(card.family) ?? 0) + 1);
      const plant = `${card.family}|${card.planting_id ?? 'the whole space'}`;
      perPlant.set(plant, (perPlant.get(plant) ?? 0) + 1);
      daysPerPlant.set(plant, [...(daysPerPlant.get(plant) ?? []), day.date]);
      if (!firstSeen.has(card.family))
        firstSeen.set(card.family, { card, date: day.date, plan: wire });
    }
    log = [...log, ...day.released.map((card) => answeredOn(card.id, day.date))];
    const answered = bridges.reduce((carried, run) => run(carried, log, day.date), wire);
    wire = withGrowth(answered, day.date);
  }
  return { handed, perPlant, daysPerPlant, firstSeen, wire };
}

/** The most cards of one family any single plant of a walked garden was handed. */
export function mostToOnePlant(walk: Walk, family: string): number {
  const counts = [...walk.perPlant.entries()]
    .filter(([key]) => key.startsWith(`${family}|`))
    .map(([, count]) => count);
  return counts.length === 0 ? 0 : Math.max(...counts);
}

/** How many cards of one family a walk handed over, which is nought where it handed none. */
export function cardsOf(walk: Walk, family: string): number {
  return walk.handed.get(family) ?? 0;
}

/**
 * The shortest gap between two cards of one family handed to the same plant.
 *
 * In days, and `null` where no plant was ever handed two. This is what a cadence
 * is measured against: one is a card handed over the morning after the last one
 * was answered.
 *
 * @param walk - The season as it was walked.
 * @param family - The family to measure.
 * @returns The shortest gap in days, or null.
 */
export function shortestGapForOnePlant(walk: Walk, family: string): number | null {
  const gaps: number[] = [];
  for (const [key, days] of walk.daysPerPlant) {
    if (!key.startsWith(`${family}|`)) continue;
    for (let at = 1; at < days.length; at += 1) gaps.push(daysBetween(days[at - 1], days[at]));
  }
  return gaps.length === 0 ? null : Math.min(...gaps);
}

/** Whole days between two calendar dates, either of which may be missing. */
function daysBetween(from: string | undefined, to: string | undefined): number {
  return Math.round(
    (Date.parse(`${to ?? ''}T00:00:00Z`) - Date.parse(`${from ?? ''}T00:00:00Z`)) / 86_400_000,
  );
}

/** Where the one plant of a walked garden stood when the season ended. */
export function stageOf(walk: Walk): string | undefined {
  return walk.wire.spaces[0]?.plantings[0]?.current_stage_key;
}

/** The first card of one family a plan offers, and the morning it was offered on. */
export function firstCardOf(
  wire: WireSeededSeason,
  family: string,
): WireCandidate & { date: string } {
  for (const day of wire.days) {
    const card = day.released.find((one) => one.family === family);
    if (card !== undefined) return { ...card, date: day.date };
  }
  throw new Error(`This plan offers no ${family} job, which would make every claim vacuous.`);
}

/** The identity a second plant is given, which every twin count is made on. */
export const TWIN = 'planting-the-twin';

/** The same bed with a second plant of the same crop standing beside the first. */
export function aTwinIn(wire: WireSeededSeason): WireSeededSeason {
  const spaces = wire.spaces.map((space) => {
    const first = space.plantings[0];
    if (first === undefined) return space;
    return { ...space, plantings: [...space.plantings, { ...first, id: TWIN }] };
  });
  return { ...wire, spaces };
}

/** One plant of a stored season, by identity. */
export function plantingIn(
  wire: WireSeededSeason,
  plantingId: string,
): WireSeededSeason['spaces'][number]['plantings'][number] {
  const planting = wire.spaces
    .flatMap((space) => space.plantings)
    .find((held) => held.id === plantingId);
  if (planting === undefined) throw new Error(`This garden holds no ${plantingId}.`);
  return planting;
}
