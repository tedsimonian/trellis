import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  CalendarDay,
  Planting,
  PlantingSource,
  PlantingStatus,
  TaskCandidate,
  TaskFamily,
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

export interface FoodComingInput {
  readonly season: Season;
  readonly log: AnswerLog;
  readonly today: CalendarDay;
  readonly at: Date;
}

function openCardsFor(
  input: FoodComingInput,
  planting: Planting,
  wanted: (candidate: TaskCandidate) => boolean,
): readonly TaskCandidate[] {
  const answered = settledTasks(input.log);
  return input.season.days.flatMap((day) =>
    day.released.filter(
      (candidate) =>
        candidate.planting_id === planting.id &&
        wanted(candidate) &&
        !answered.has(candidate.id) &&
        candidate.window_end > input.at,
    ),
  );
}

function isHarvestCard(candidate: TaskCandidate): boolean {
  return candidate.family === 'harvest' || candidate.template_id === 'observe.confirm.harvest';
}

function earliest(days: readonly CalendarDay[]): CalendarDay | null {
  return days.reduce<CalendarDay | null>(
    (first, day) => (first === null || day < first ? day : first),
    null,
  );
}

function anchorOf(
  input: FoodComingInput,
  planting: Planting,
  crop: CropRecord,
  families: readonly TaskFamily[],
): CalendarDay | null {
  const done = doneJobsFor(input.season, input.log, planting.id).filter((job) =>
    families.includes(job.family),
  );
  const doneOn = earliest(done.map((job) => job.on));
  if (doneOn !== null) return doneOn;
  const basis = crop.sowing.days_to_maturity_basis;
  if (planting.started_on !== undefined && planting.source === STARTS_AT_ANCHOR[basis]) {
    return planting.started_on;
  }
  const planned = openCardsFor(input, planting, (candidate) => families.includes(candidate.family));
  return earliest(planned.map((candidate) => windowDateOf(candidate.window_start)));
}

function firstPickStillToCome(input: FoodComingInput, planting: Planting): boolean {
  if (OVER.includes(planting.status)) return false;
  return !doneJobsFor(input.season, input.log, planting.id).some(
    (job) => job.family === 'harvest' || job.templateId === 'observe.confirm.harvest',
  );
}

function harvestHasBegun(input: FoodComingInput, planting: Planting): boolean {
  return input.season.days.some((day) =>
    day.released.some(
      (candidate) =>
        candidate.planting_id === planting.id &&
        isHarvestCard(candidate) &&
        candidate.window_start <= input.at,
    ),
  );
}

function readyFrom(input: FoodComingInput, planting: Planting): CalendarDay | null {
  const next = readyAbout(input.season, planting.id, input.today);
  if (!harvestHasBegun(input, planting)) return next;
  const open = openCardsFor(input, planting, isHarvestCard).length > 0;
  return open || next !== null ? input.today : null;
}

function pickAfter(
  input: FoodComingInput,
  anchor: CalendarDay,
  crop: CropRecord,
): CalendarDay | null {
  const firstPick = addDays(anchor, crop.sowing.days_to_maturity.min);
  const lastPick =
    firstPick === null ? null : addDays(firstPick, crop.harvest.harvest_window_days.max);
  return lastPick === null || lastPick < input.today ? null : firstPick;
}

function harvestIsOpen(input: FoodComingInput, planting: Planting): boolean {
  const open = openCardsFor(
    input,
    planting,
    (candidate) => isHarvestCard(candidate) && candidate.window_start <= input.at,
  );
  return open.length > 0;
}

function firstPickOf(
  input: FoodComingInput,
  planting: Planting,
  crop: CropRecord,
): CalendarDay | null {
  const families = ANCHOR_FAMILIES[crop.sowing.days_to_maturity_basis];
  if (families === undefined) return null;
  const anchor = anchorOf(input, planting, crop, families);
  return anchor === null ? readyFrom(input, planting) : pickAfter(input, anchor, crop);
}

function pickIfComing(
  input: FoodComingInput,
  planting: Planting,
  crop: CropRecord,
): CalendarDay | null {
  if (!firstPickStillToCome(input, planting)) return null;
  return harvestIsOpen(input, planting) ? input.today : firstPickOf(input, planting, crop);
}

function pickOf(input: FoodComingInput, planting: Planting): FoodComing | null {
  const crop = input.season.crops.get(planting.crop_slug);
  if (crop === undefined) return null;
  const on = pickIfComing(input, planting, crop);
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

export function foodComing(input: FoodComingInput): readonly FoodComing[] {
  const picks = input.season.spaces
    .flatMap((space) => space.plantings)
    .flatMap((planting) => pickOf(input, planting) ?? []);
  return [...soonestPerCrop(picks)].sort(
    (left, right) => left.on.localeCompare(right.on) || left.crop.localeCompare(right.crop),
  );
}
