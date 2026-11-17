import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  formatIsoDate,
  type CalendarDay,
  type ClimateCell,
  type GardenSpace,
  lastUsableDate,
  type Planting,
  type TaskCandidate,
  type TaskFamily,
} from '@trellis/domain';
import {
  frostProtectionOf,
  type HardeningRunShown,
  hardeningRunShownOn,
  hardeningRunLength,
  isFrostCheck,
  isHardeningCheckIn,
  plantingAfterCompletedTask,
  plantingAfterCountedHardeningDays,
  plantingAfterFrostCheck,
  plantingAfterFrostProtection,
  plantingAfterHardeningDay,
  plantingAfterHardeningDays,
  plantingAfterHarvest,
  plantingHardenedOff,
  plantingIdsWateredBy,
  plantingOnARunOf,
  plantingStartingHardeningAgain,
  plantingsHardeningOff,
  type HarvestAnswer,
} from '@trellis/task-engine';

import { cardAsAnswered, type AnsweredCards } from '../model/answered-cards';
import { candidatesById, type Season } from '../model/season';
import type { WireSeededSeason } from '../model/wire-season';
import {
  standingAnswers,
  type AnswerLog,
  type AnswerRecord,
  type Completion,
} from '../model/answer-log';

export interface WorkDone {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly family: TaskFamily;
  readonly templateId: string;
  readonly night: CalendarDay;
  readonly on: CalendarDay;
  readonly answer: HarvestAnswer;
  readonly everyDay: boolean;
  readonly startsAgain: boolean;
  readonly saidCovered: boolean;
  readonly since: CalendarDay;
  readonly daysCounted: number | null;
  readonly shown: HardeningRunShown;
}

function firstHardeningCards(byId: ReadonlyMap<string, TaskCandidate>): ReadonlyMap<string, Date> {
  const first = new Map<string, Date>();
  for (const candidate of byId.values()) {
    if (candidate.family !== 'harden_off') continue;
    for (const plantingId of plantingIdsWateredBy(candidate)) {
      const earliest = first.get(plantingId);
      if (earliest === undefined || candidate.window_start.getTime() < earliest.getTime()) {
        first.set(plantingId, candidate.window_start);
      }
    }
  }
  return first;
}

function daysCountedBy(candidate: TaskCandidate): number | null {
  const counted = candidate.slot_values['missed_days'];
  return isHardeningCheckIn(candidate.template_id) && typeof counted === 'number' ? counted : null;
}

function workBehind(
  candidate: TaskCandidate | undefined,
  firstHardening: ReadonlyMap<string, Date>,
  on: CalendarDay,
  answer: HarvestAnswer,
  everyDay: boolean,
  startsAgain: boolean,
): readonly WorkDone[] {
  if (candidate === undefined) return [];
  const { garden_space_id: spaceId, family } = candidate;
  return plantingIdsBehind(candidate).map((plantingId) => ({
    spaceId,
    plantingId,
    family,
    templateId: candidate.template_id,
    night: lastUsableDate(candidate),
    on,
    answer,
    everyDay,
    startsAgain,
    saidCovered: false,
    since: formatIsoDate(firstHardening.get(plantingId) ?? candidate.window_start),
    daysCounted: daysCountedBy(candidate),
    shown: hardeningRunShownOn(candidate.slot_values),
  }));
}

function plantingIdsBehind(candidate: TaskCandidate): readonly string[] {
  const { family } = candidate;
  return family === 'harvest' || family === 'harden_off' || family === 'frost.protect'
    ? plantingIdsWateredBy(candidate)
    : plantingIdOf(candidate);
}

function plantingIdOf(candidate: TaskCandidate): readonly string[] {
  return candidate.planting_id === null ? [] : [candidate.planting_id];
}

function workBehindDone(
  record: Completion,
  candidate: TaskCandidate | undefined,
  firstHardening: ReadonlyMap<string, Date>,
): readonly WorkDone[] {
  const answer: HarvestAnswer = record.lastOfIt === true ? 'that_was_the_last_of_it' : 'the_usual';
  const { effectiveOn, everyDay } = record;
  const done = workBehind(candidate, firstHardening, effectiveOn, answer, everyDay === true, false);
  return record.covered === true ? done.map((work) => ({ ...work, saidCovered: true })) : done;
}

function workBehindAnswer(
  record: AnswerRecord,
  candidate: TaskCandidate | undefined,
  firstHardening: ReadonlyMap<string, Date>,
): readonly WorkDone[] {
  if (record.answer === 'done') return workBehindDone(record, candidate, firstHardening);
  if (record.answer !== 'declined' || !isHardeningCheckInCard(candidate)) return [];
  return workBehind(candidate, firstHardening, record.answeredOn, 'the_usual', false, true);
}

export function workDoneFrom(
  season: Season,
  log: AnswerLog,
  cards: AnsweredCards,
): readonly WorkDone[] {
  const byId = candidatesById(season);
  const firstHardening = firstHardeningCards(byId);
  return standingAnswers(log).flatMap((record) =>
    workBehindAnswer(record, cardAsAnswered(byId, cards, record.taskId), firstHardening),
  );
}

function isHardeningCheckInCard(candidate: TaskCandidate | undefined): boolean {
  return candidate !== undefined && isHardeningCheckIn(candidate.template_id);
}

function plantingAfterHardeningWork(
  planting: Planting,
  work: WorkDone,
  runLength: number,
): Planting {
  if (!work.everyDay) return plantingAfterHardeningDay(planting, work.on);
  return work.daysCounted === null
    ? plantingAfterHardeningDays(planting, work.on, work.since, runLength)
    : plantingAfterCountedHardeningDays(planting, work.on, work.daysCounted, runLength);
}

function hardenedPlanting(
  planting: Planting,
  crop: CropRecord,
  work: WorkDone,
  runLength: number,
): Planting {
  if (work.startsAgain) return plantingStartingHardeningAgain(planting, work.on);
  if (work.answer === 'that_was_the_last_of_it') {
    const hardened = plantingOnARunOf(
      plantingHardenedOff(planting, work.on, runLength),
      work.shown,
    );
    return plantingAfterCompletedTask(crop, hardened, 'transplant', work.on);
  }
  return plantingOnARunOf(plantingAfterHardeningWork(planting, work, runLength), work.shown);
}

function answersFor(planting: Planting, work: WorkDone): boolean {
  return planting.id === work.plantingId && (planting.started_on ?? work.on) <= work.on;
}

function spaceWith(space: GardenSpace, plantings: Planting[]): GardenSpace {
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

function hardenedSpace(space: GardenSpace, crop: CropRecord, work: WorkDone): GardenSpace {
  const runLength = work.shown.runDays ?? hardeningRunLength(crop);
  const group = new Set(plantingsHardeningOff(space, crop).map((one) => one.id));
  const plantings = space.plantings.map((planting) =>
    group.has(planting.id) && answersFor(planting, work)
      ? hardenedPlanting(planting, crop, work, runLength)
      : planting,
  );
  return spaceWith(space, plantings);
}

function movedPlanting(planting: Planting, crop: CropRecord, work: WorkDone): Planting {
  if (planting.id !== work.plantingId) return planting;
  const moved = plantingAfterCompletedTask(crop, planting, work.family, work.on);
  return work.family === 'harvest' ? plantingAfterHarvest(crop, moved, work.answer) : moved;
}

function protectedSpace(space: GardenSpace, climate: ClimateCell, work: WorkDone): GardenSpace {
  const protection = frostProtectionOf(work.templateId, work.saidCovered);
  if (protection === null) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === work.plantingId
      ? plantingAfterFrostProtection(climate, planting, protection, work.night)
      : planting,
  );
  return spaceWith(space, plantings);
}

function checkedSpace(space: GardenSpace, work: WorkDone): GardenSpace {
  const plantings = space.plantings.map((planting) =>
    planting.id === work.plantingId ? plantingAfterFrostCheck(planting, work.on) : planting,
  );
  return spaceWith(space, plantings);
}

function movedSpace(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  work: WorkDone,
): GardenSpace {
  const named = space.plantings.find((planting) => planting.id === work.plantingId);
  const crop = named === undefined ? undefined : crops.get(named.crop_slug);
  if (crop === undefined) return space;
  if (work.family === 'harden_off') return hardenedSpace(space, crop, work);
  const plantings = space.plantings.map((planting) => movedPlanting(planting, crop, work));
  return spaceWith(space, plantings);
}

function workedSpace(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  climate: ClimateCell,
  work: WorkDone,
): GardenSpace {
  if (space.id !== work.spaceId) return space;
  if (work.family === 'frost.protect') return protectedSpace(space, climate, work);
  if (isFrostCheck(work.templateId)) return checkedSpace(space, work);
  return movedSpace(space, crops, work);
}

export function withWorkDone(wire: WireSeededSeason, work: readonly WorkDone[]): WireSeededSeason {
  const crops = new Map(Object.entries(wire.crops));
  return work.reduce<WireSeededSeason>((carried, one) => {
    const spaces = carried.spaces.map((space) => workedSpace(space, crops, wire.climate, one));
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
