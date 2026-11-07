import { HARVEST_OBSERVATION_TEMPLATE } from '@trellis/task-engine';
import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  CalendarDay,
  Planting,
  PlantingSource,
  PlantingStatus,
  StageKey,
  TaskCandidate,
  TaskFamily,
} from '@trellis/domain';

import { firstFoodOn } from '../day/stage-line';
import { doneJobsFor, readyAbout } from '../model/planting-jobs';
import { settledTasks, type AnswerLog } from '../model/answer-log';
import { addCalendarDays, windowDateOf } from '../model/calendar';
import { seasonPosition, type Season } from '../model/season';

export interface FoodComing {
  readonly id: string;
  readonly crop: string;
  readonly on: CalendarDay;
}

const SOWING: readonly TaskFamily[] = ['sow.direct', 'sow.indoor', 'sow.succession'];

const PLANTING_OUT: readonly TaskFamily[] = ['transplant'];

const PAST_ITS_START: readonly StageKey[] = ['flowering', 'fruiting', 'harvest'];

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
  return candidate.family === 'harvest' || candidate.template_id === HARVEST_OBSERVATION_TEMPLATE;
}

function earliest(days: readonly CalendarDay[]): CalendarDay | null {
  return days.reduce<CalendarDay | null>(
    (first, day) => (first === null || day < first ? day : first),
    null,
  );
}

function doneOn(
  input: FoodComingInput,
  planting: Planting,
  families: readonly TaskFamily[],
): CalendarDay | null {
  const done = doneJobsFor(input.season, input.log, planting.id).filter((job) =>
    families.includes(job.family),
  );
  return earliest(done.map((job) => job.on));
}

function startedAs(planting: Planting, source: PlantingSource): CalendarDay | null {
  if (planting.source !== source || PAST_ITS_START.includes(planting.current_stage_key)) {
    return null;
  }
  return planting.started_on ?? null;
}

function plannedOn(
  input: FoodComingInput,
  planting: Planting,
  families: readonly TaskFamily[],
): CalendarDay | null {
  const planned = openCardsFor(input, planting, (candidate) => families.includes(candidate.family));
  const first = earliest(planned.map((candidate) => windowDateOf(candidate.window_start)));
  return first !== null && first < input.today ? input.today : first;
}

function firstPickStillToCome(input: FoodComingInput, planting: Planting): boolean {
  if (OVER.includes(planting.status)) return false;
  return !doneJobsFor(input.season, input.log, planting.id).some(
    (job) => job.family === 'harvest' || job.templateId === HARVEST_OBSERVATION_TEMPLATE,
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

function stillPickable(
  input: FoodComingInput,
  firstPick: CalendarDay,
  crop: CropRecord,
): CalendarDay | null {
  const lastPick = addCalendarDays(firstPick, crop.harvest.harvest_window_days.max);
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
  const sown =
    doneOn(input, planting, SOWING) ??
    startedAs(planting, 'seed') ??
    plannedOn(input, planting, SOWING);
  const plantedOut = doneOn(input, planting, PLANTING_OUT) ?? startedAs(planting, 'seedling');
  const firstPick =
    firstFoodOn(crop, sown, plantedOut) ??
    firstFoodOn(crop, null, plannedOn(input, planting, PLANTING_OUT));
  return firstPick === null ? readyFrom(input, planting) : stillPickable(input, firstPick, crop);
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
  if (seasonPosition(input.season, input.today).daysLeft <= 0) return [];
  const picks = input.season.spaces
    .flatMap((space) => space.plantings)
    .flatMap((planting) => pickOf(input, planting) ?? []);
  return [...soonestPerCrop(picks)].sort(
    (left, right) => left.on.localeCompare(right.on) || left.crop.localeCompare(right.crop),
  );
}
