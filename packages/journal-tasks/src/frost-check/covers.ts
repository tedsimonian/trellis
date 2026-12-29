import { type CalendarDay, lastUsableDate } from '@trellis/domain';
import { plantingIdsWateredBy } from '@trellis/task-engine';

import { isFrostJob } from '../job-history.js';
import type { StoredGarden, StoredTask } from '../stored-garden.js';

const LAST_PICKING_TEMPLATE = 'frost.protect.last_picking';

type FrostWork = 'protect' | 'pick';

export interface Cover {
  readonly night: CalendarDay;
  readonly plant: string;
  readonly work: FrostWork;
}

export type Covers = ReadonlyMap<string, Cover>;

export function coverKey({ night, plant, work }: Cover): string {
  return `${night}|${plant}|${work}`;
}

export function coversOf(rows: readonly StoredTask[]): Covers {
  return new Map(rows.flatMap(coversAskedBy).map((cover) => [coverKey(cover), cover]));
}

/** Splits one frost job into a cover for each plant it names, whatever card it is written on. */
export function coversAskedBy({ candidate }: StoredTask): readonly Cover[] {
  const night = lastUsableDate(candidate);
  const work = candidate.template_id === LAST_PICKING_TEMPLATE ? 'pick' : 'protect';
  return plantingIdsWateredBy(candidate).map((plant) => ({ night, plant, work }));
}

export function frostRows(garden: StoredGarden): readonly StoredTask[] {
  return garden.tasks.filter((row) => isFrostJob(row.candidate));
}

export function doneRows(garden: StoredGarden): readonly StoredTask[] {
  return frostRows(garden).filter((row) => row.outcome === 'done');
}

/** Lists the frost jobs a gardener sees on a day's page, by the rule the database reads a page by. */
export function rowsOnThePage(garden: StoredGarden, today: CalendarDay): readonly StoredTask[] {
  const done = new Set(doneRows(garden).map((row) => row.job_key));
  return frostRows(garden).filter(
    (row) =>
      row.local_date === today &&
      row.outcome === null &&
      row.withdrawn_reason === null &&
      !done.has(row.job_key),
  );
}

export function saidNotDoneOn(garden: StoredGarden, today: CalendarDay): readonly StoredTask[] {
  return frostRows(garden).filter(
    (row) => row.local_date === today && row.outcome !== null && row.outcome !== 'done',
  );
}
