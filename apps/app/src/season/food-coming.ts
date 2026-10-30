import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  lastUsableDate,
  type CalendarDay,
  type Planting,
  type PlantingSource,
  type PlantingStatus,
  type TaskFamily,
} from '@trellis/domain';

import { doneJobsFor, readyAbout } from '../model/planting-jobs';
import { settledTasks, type AnswerLog } from '../model/answer-log';
import { addDays, windowDateOf } from '../model/calendar';
import type { Season } from '../model/season';

export interface FoodComing {
  readonly id: string;
  readonly crop: string;
  readonly on: CalendarDay;
}

const ANCHOR_FAMILIES: Readonly<Record<string, readonly TaskFamily[]>> = {
  sowing: ['sow.direct', 'sow.indoor', 'sow.succession'],
  transplant: ['transplant'],
};

const STARTS_AT_ANCHOR: Readonly<Record<string, PlantingSource>> = {
  sowing: 'seed',
  transplant: 'seedling',
};

const OVER: readonly PlantingStatus[] = ['failed', 'removed', 'harvested'];

function earliest(days: readonly CalendarDay[]): CalendarDay | null {
  return days.reduce<CalendarDay | null>(
    (first, day) => (first === null || day < first ? day : first),
    null,
  );
}

function anchorOf(
  season: Season,
  log: AnswerLog,
  today: CalendarDay,
  planting: Planting,
  crop: CropRecord,
  families: readonly TaskFamily[],
): CalendarDay | null {
  const done = doneJobsFor(season, log, planting.id).filter((job) => families.includes(job.family));
  const doneOn = earliest(done.map((job) => job.on));
  if (doneOn !== null) return doneOn;
  const basis = crop.sowing.days_to_maturity_basis;
  if (planting.started_on !== undefined && planting.source === STARTS_AT_ANCHOR[basis]) {
    return planting.started_on;
  }
  const answered = settledTasks(log);
  const planned = season.days.flatMap((day) =>
    day.released
      .filter(
        (candidate) =>
          candidate.planting_id === planting.id &&
          families.includes(candidate.family) &&
          !answered.has(candidate.id) &&
          lastUsableDate(candidate) >= today,
      )
      .map((candidate) => windowDateOf(candidate.window_start)),
  );
  return earliest(planned);
}

function firstPickStillToCome(season: Season, log: AnswerLog, planting: Planting): boolean {
  if (OVER.includes(planting.status)) return false;
  return !doneJobsFor(season, log, planting.id).some(
    (job) => job.family === 'harvest' || job.templateId === 'observe.confirm.harvest',
  );
}

function firstPickOf(
  season: Season,
  log: AnswerLog,
  today: CalendarDay,
  planting: Planting,
  crop: CropRecord,
): CalendarDay | null {
  const families = ANCHOR_FAMILIES[crop.sowing.days_to_maturity_basis];
  if (families === undefined || !firstPickStillToCome(season, log, planting)) return null;
  const anchor = anchorOf(season, log, today, planting, crop, families);
  if (anchor === null) return readyAbout(season, planting.id, today);
  const firstPick = addDays(anchor, crop.sowing.days_to_maturity.min);
  const lastPick =
    firstPick === null ? null : addDays(firstPick, crop.harvest.harvest_window_days.max);
  return lastPick === null || lastPick < today ? null : firstPick;
}

function pickOf(
  season: Season,
  log: AnswerLog,
  today: CalendarDay,
  planting: Planting,
): FoodComing | null {
  const crop = season.crops.get(planting.crop_slug);
  if (crop === undefined) return null;
  const on = firstPickOf(season, log, today, planting, crop);
  return on === null ? null : { id: planting.crop_slug, crop: crop.common_name, on };
}

function soonestPerCrop(picks: readonly FoodComing[]): readonly FoodComing[] {
  const byCrop = new Map<string, FoodComing>();
  for (const pick of picks) {
    const held = byCrop.get(pick.id);
    byCrop.set(pick.id, held === undefined || pick.on < held.on ? pick : held);
  }
  return [...byCrop.values()];
}

export function foodComing(
  season: Season,
  log: AnswerLog,
  today: CalendarDay,
): readonly FoodComing[] {
  const picks = season.spaces
    .flatMap((space) => space.plantings)
    .flatMap((planting) => pickOf(season, log, today, planting) ?? []);
  return [...soonestPerCrop(picks)].sort(
    (left, right) => left.on.localeCompare(right.on) || left.crop.localeCompare(right.crop),
  );
}
