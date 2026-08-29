import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { indexCropsBySlug, type CropRecord } from '@trellis/crop-schema';
import {
  defaultUnitPreferences,
  forecastSchema,
  type Forecast,
  type GardenSpace,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFiles, loadValidatedCrops } from '@trellis/garden-loader';
import { simulateSeason, type SeasonResult } from '@trellis/simulate-season';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import type { Arm } from './arms.js';
import {
  CANDIDATES,
  DAYS,
  HELD,
  heldIn,
  outcomeIn,
  outcomeOf,
  REJECTED,
  rejectedIn,
  RELEASED,
  releasedIn,
  type Ledger,
} from './ledger.js';

/**
 * Running the arms this repository quotes, and counting what came out.
 *
 * Nothing here decides anything about the engine. It calls the same
 * `simulateSeason` the command line calls, with the flags each arm states, and
 * flattens the result onto the keys a citation is hung off. The command line
 * reads its flags from `process.argv` and this reads them off the arm, which is
 * the only difference between the two.
 */

/** Reads a season recording out of the committed fixtures. */
async function loadRecording(name: string): Promise<Forecast> {
  const file = path.join(SEASON_FIXTURE_DIR, name);
  return forecastSchema.parse(JSON.parse(await readFile(file, 'utf8')));
}

/**
 * Everything every arm shares, read once.
 *
 * The catalogue is the expensive read and every arm wants the same one, so a
 * run of fifteen arms loads and lints it once rather than fifteen times. That
 * is the whole reason this is a generator rather than fifteen invocations of
 * the command line.
 */
export interface MeasuringWorld {
  readonly crops: readonly CropRecord[];
  readonly recordings: ReadonlyMap<string, Forecast>;
}

/**
 * Reads the curated world every arm plans against.
 *
 * @param arms - The arms about to be measured, which name the recordings.
 * @returns The catalogue and one copy of each named recording.
 */
export async function readWorld(arms: readonly Arm[]): Promise<MeasuringWorld> {
  const crops = await loadValidatedCrops();
  const names = [...new Set(arms.map((arm) => arm.recording))].sort();
  const recordings = new Map<string, Forecast>();
  for (const name of names) recordings.set(name, await loadRecording(name));
  return { crops, recordings };
}

/** Counts values onto figure keys, in the one place every tally below reads. */
function tally<T>(items: readonly T[], key: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return counts;
}

/** The four resolutions the ledger records, plus what was still open. */
const OUTCOMES = ['completed', 'expired', 'superseded', 'withdrawn'] as const;

/** The two of them a fresher pass reaches, which are counted per family too. */
const OUTCOMES_BY_FAMILY = ['superseded', 'withdrawn'] as const;

/**
 * Flattens one run onto the keys a citation is hung off.
 *
 * Every counted block the report prints is here and nothing else is: the
 * report's own ranked lists are capped at eight rows, and a cap is exactly what
 * would let a figure move without this noticing. So each block is written whole,
 * in key order, and a family that produced nothing is absent rather than
 * written as a zero, which is the same distinction the report's silent list
 * makes.
 *
 * @param result - What the run produced.
 * @returns The ledger.
 */
export function ledgerOf(result: SeasonResult): Ledger {
  const { resolutions } = result;
  const ledger: Record<string, number> = {
    [DAYS]: result.days.length,
    [RELEASED]: resolutions.length,
    [CANDIDATES]: result.candidates,
    [REJECTED]: result.rejections.length,
    [HELD]: result.held.length,
  };

  for (const [family, count] of tally(resolutions, (entry) => entry.family)) {
    ledger[releasedIn(family as never)] = count;
  }
  for (const [family, count] of tally(result.rejections, (entry) => entry.family)) {
    ledger[rejectedIn(family as never)] = count;
  }
  for (const [family, count] of tally(result.held, (entry) => entry.family)) {
    ledger[heldIn(family as never)] = count;
  }

  for (const outcome of OUTCOMES) {
    const settled = resolutions.filter((entry) => entry.outcome === outcome);
    ledger[outcomeOf(outcome)] = settled.length;
    if (!(OUTCOMES_BY_FAMILY as readonly string[]).includes(outcome)) continue;
    for (const [family, count] of tally(settled, (entry) => entry.family)) {
      ledger[outcomeIn(outcome, family as never)] = count;
    }
  }
  // An engine expiry and a gardener's are opposite readings of one count, which
  // is the whole reason section 5.10 splits them, so the split is recorded.
  const expired = resolutions.filter((entry) => entry.outcome === 'expired');
  ledger[outcomeOf('expired:engine')] = expired.filter((e) => e.actor === 'engine').length;
  ledger[outcomeOf('expired:user')] = expired.filter((e) => e.actor === 'user').length;
  ledger[outcomeOf('open')] = resolutions.filter((entry) => entry.outcome === null).length;

  return Object.fromEntries(Object.entries(ledger).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * Runs one arm and counts what came out.
 *
 * The units are the garden's own country default and never a flag, because no
 * figure this repository quotes is a rendered sentence: every one of them is a
 * count, and a count does not change with a unit setting. Stating a flag that
 * cannot move the answer would suggest it could.
 *
 * @param arm - The arm to run.
 * @param world - The catalogue and recordings, read once for every arm.
 * @returns The ledger.
 * @throws {Error} When the arm names a recording that was not read.
 */
export async function measureArm(arm: Arm, world: MeasuringWorld): Promise<Ledger> {
  const spaces = await loadSpaceFiles(arm.spaces);
  const recording = world.recordings.get(arm.recording);
  if (recording === undefined) {
    throw new Error(`Arm ${arm.id} names the recording ${arm.recording}, which was not read.`);
  }
  const account: GardenSpace = spaces[0];
  const firstDay = recording.days[0]?.date ?? '';
  const { cell: climate } = await loadGuardedCell(account, firstDay);

  return ledgerOf(
    simulateSeason({
      spaces,
      crops: indexCropsBySlug(world.crops),
      climate,
      recording,
      units: defaultUnitPreferences(account.location.country),
      timeBudget: arm.timeBudget,
      behaviour: arm.behaviour,
      seed: arm.seed,
    }),
  );
}
