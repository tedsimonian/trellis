import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { argument, argumentList, required } from '@trellis/config';
import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  TASK_FAMILY_VALUES,
  calendarDay,
  forecastSchema,
  type CalendarDay,
  type Forecast,
} from '@trellis/domain';
import {
  loadGuardedCell,
  loadSpaceFiles,
  loadValidatedCrops,
  timeBudgetFrom,
  unitPreferencesFrom,
} from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

import { BEHAVIOUR_NAMES, type BehaviourName } from './behaviour.js';
import { reportLines, silentFamilies } from './report.js';
import { simulateSeason, type SeasonResult } from './simulate.js';

const DEFAULT_SEED = 'trellis';

function dayArgument(name: string): CalendarDay | undefined {
  const given = argument(name);
  return given === undefined ? undefined : calendarDay(given);
}

function behaviourFrom(): BehaviourName {
  const given = argument('behaviour') ?? 'realistic';
  if (!(BEHAVIOUR_NAMES as readonly string[]).includes(given)) {
    throw new Error(`Unknown behaviour ${given}. One of: ${BEHAVIOUR_NAMES.join(', ')}.`);
  }
  return given as BehaviourName;
}

async function loadRecording(name: string): Promise<Forecast> {
  const file = path.isAbsolute(name) ? name : path.join(SEASON_FIXTURE_DIR, name);
  return forecastSchema.parse(JSON.parse(await readFile(file, 'utf8')));
}

const SUCCESS = 0;

function firstDayOf(recording: Forecast): CalendarDay {
  const given = dayArgument('from') ?? recording.days[0]?.date;
  if (given === undefined) {
    throw new Error(
      'The recording holds no days, so there is no first day to derive a climate cell for.',
    );
  }
  return given;
}

function printReport(
  result: SeasonResult,
  header: { readonly behaviour: BehaviourName; readonly seed: string; readonly provenance: string },
  climateWarning: string | null,
): void {
  if (climateWarning !== null) {
    console.log(climateWarning);
    console.log('');
  }
  for (const line of reportLines(result, header)) console.log(line);

  const silent = silentFamilies(result, TASK_FAMILY_VALUES);
  console.log('');
  console.log(`silent all season: ${silent.length === 0 ? 'nothing' : silent.join(', ')}`);
}

export async function run(): Promise<number> {
  const spaces = await loadSpaceFiles(argumentList('space'));
  const [account] = spaces;
  const records = await loadValidatedCrops();
  const recording = await loadRecording(required('recording'));
  const { cell: climate, warning } = await loadGuardedCell(account, firstDayOf(recording));
  const behaviour = behaviourFrom();
  const seed = argument('seed') ?? DEFAULT_SEED;

  const result = simulateSeason({
    spaces,
    crops: indexCropsBySlug(records),
    climate,
    recording,
    units: unitPreferencesFrom(account),
    timeBudget: timeBudgetFrom(),
    behaviour,
    seed,
    from: dayArgument('from'),
    to: dayArgument('to'),
  });

  printReport(result, { behaviour, seed, provenance: recording.provenance }, warning);
  return SUCCESS;
}
