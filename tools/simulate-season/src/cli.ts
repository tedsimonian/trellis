import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { argument, required } from '@trellis/config';
import { indexCropsBySlug } from '@trellis/crop-schema';
import { TASK_FAMILY_VALUES, forecastSchema, type Forecast } from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFile,
  loadValidatedCrops,
  timeBudgetFrom,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { BEHAVIOUR_NAMES, type BehaviourName } from './behaviour.js';
import { reportLines, silentFamilies } from './report.js';
import { simulateSeason } from './simulate.js';

/**
 * A whole season, replayed against real archived weather with a scripted
 * gardener in it.
 *
 *   pnpm simulate:season --space fixtures/minneapolis-raised-bed.yaml \
 *     --recording 44.98_-93.26_2027-03-01.json --behaviour realistic
 *
 * Plan section 12.4. Three things make it work and all three are properties of
 * the engine rather than of this file: the clock is injected rather than read,
 * the archived weather is real rather than synthesised, and the gardener is
 * scripted rather than assumed.
 *
 * It reads a committed season recording rather than the network, so it runs
 * offline and gives the same answer twice. Make one with:
 *
 *   pnpm weather:record -- --latitude 44.98 --longitude -93.26 \
 *     --timezone America/Chicago --now 2026-08-12 \
 *     --observed-from 2025-03-01 --replay-as 2027-03-01 --days 245
 */

/** The seed a run uses when none is given, so a bare command is still repeatable. */
const DEFAULT_SEED = 'trellis';

/** The profile in force, refused loudly rather than defaulted silently. */
function behaviourFrom(): BehaviourName {
  const given = argument('behaviour') ?? 'realistic';
  if (!(BEHAVIOUR_NAMES as readonly string[]).includes(given)) {
    throw new Error(`Unknown behaviour ${given}. One of: ${BEHAVIOUR_NAMES.join(', ')}.`);
  }
  return given as BehaviourName;
}

/** Reads the season recording named on the command line. */
async function loadRecording(name: string): Promise<Forecast> {
  const file = path.isAbsolute(name) ? name : path.join(SEASON_FIXTURE_DIR, name);
  return forecastSchema.parse(JSON.parse(await readFile(file, 'utf8')));
}

const space = await loadSpaceFile(required('space'));
const records = await loadValidatedCrops();
const recording = await loadRecording(required('recording'));
// The first day of the run is what a derive hint should suggest, because that
// is the day a missing cell would first be needed.
const firstDay = argument('from') ?? recording.days[0]?.date ?? '';
const { cell: climate, warning: climateWarning } = await loadGuardedCell(space, firstDay);
const behaviour = behaviourFrom();
const seed = argument('seed') ?? DEFAULT_SEED;

const result = simulateSeason({
  space,
  crops: indexCropsBySlug(records),
  climate,
  recording,
  units: unitPreferencesFrom(space),
  timeBudget: timeBudgetFrom(),
  behaviour,
  seed,
  from: argument('from'),
  to: argument('to'),
});

if (climateWarning !== null) {
  console.log(climateWarning);
  console.log('');
}
for (const line of reportLines(result, { behaviour, seed, provenance: recording.provenance })) {
  console.log(line);
}

// The families that said nothing all season. Usually the more interesting list
// of the two: a family that never fires across two hundred days is either
// correct about this garden or broken, and only a person can tell which.
const silent = silentFamilies(result, TASK_FAMILY_VALUES);
console.log('');
console.log(`silent all season: ${silent.length === 0 ? 'nothing' : silent.join(', ')}`);
