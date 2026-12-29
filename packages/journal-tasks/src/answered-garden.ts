import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  type ClimateCell,
  type GardenSpace,
  lastUsableDate,
  type Planting,
  type TaskCandidate,
} from '@trellis/domain';
import {
  type AskedForTheNight,
  endedByARecordedNight,
  frostProtectionOf,
  hardeningRunShownOn,
  plantingAfterCompletedTask,
  plantingAfterFrostProtection,
  plantingAfterHardeningDay,
  plantingAfterHarvest,
  plantingAfterLookSaidNotYet,
  plantingAfterObservation,
  plantingAfterOneTimeJob,
  plantingAfterShading,
  plantingAfterSowing,
  plantingAfterWatering,
  plantingEndedByTheCold,
  plantingIdsWateredBy,
  plantingOnARunOf,
  type RecordedNight,
  stageLookedAtBy,
  stageObservedBy,
} from '@trellis/task-engine';

import { isFrostJob, type ShownJob, wasDone } from './job-history.js';
import type { AnswerOutcome } from './stored-garden.js';

export interface PlantFacts {
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
}

interface AnsweredJob {
  readonly candidate: TaskCandidate;
  readonly outcome: AnswerOutcome;
  readonly on: CalendarDay;
}

type Settle = (planting: Planting, crop: CropRecord) => Planting;

function mapPlantings(space: GardenSpace, facts: PlantFacts, settle: Settle): GardenSpace {
  return {
    ...space,
    plantings: space.plantings.map((planting) => {
      const crop = facts.crops.get(planting.crop_slug);
      return crop === undefined ? planting : settle(planting, crop);
    }),
  };
}

function plantingAfterItsOwnJob(
  crop: CropRecord,
  planting: Planting,
  { candidate, on }: AnsweredJob,
): Planting {
  const { family, template_id: templateId } = candidate;
  const stageSeen = stageObservedBy(templateId);
  const seen =
    stageSeen === null ? planting : plantingAfterObservation(crop, planting, stageSeen, on);
  const sown = plantingAfterSowing(crop, seen, family, on);
  const worked = plantingAfterCompletedTask(crop, sown, family, on);
  const picked = family === 'harvest' ? plantingAfterHarvest(crop, worked, 'the_usual') : worked;
  return plantingAfterOneTimeJob(picked, templateId, on);
}

function plantingAfterSharedJob(
  climate: ClimateCell,
  planting: Planting,
  { candidate, on }: AnsweredJob,
): Planting {
  const { family } = candidate;
  const watered = plantingAfterWatering(planting, family, on);
  const shaded = plantingAfterShading(watered, family, lastUsableDate(candidate));
  const protection = frostProtectionOf(candidate.template_id);
  return protection === null
    ? shaded
    : plantingAfterFrostProtection(climate, shaded, protection, lastUsableDate(candidate));
}

/**
 * Counts a day of hardening off for every plant the job named. The names come from the job and not
 * from each plant's stage, which has not been moved on to the day of the answer yet.
 */
function hardenedWith(space: GardenSpace, facts: PlantFacts, answered: AnsweredJob): GardenSpace {
  const { candidate, on } = answered;
  if (candidate.family !== 'harden_off') return space;
  const hardening = new Set(plantingIdsWateredBy(candidate));
  const run = hardeningRunShownOn(candidate.slot_values);
  return mapPlantings(space, facts, (planting) =>
    hardening.has(planting.id)
      ? plantingOnARunOf(plantingAfterHardeningDay(planting, on), run)
      : planting,
  );
}

function spaceAfterDone(space: GardenSpace, facts: PlantFacts, answered: AnsweredJob): GardenSpace {
  const named = new Set(plantingIdsWateredBy(answered.candidate));
  const hardened = hardenedWith(space, facts, answered);
  return mapPlantings(hardened, facts, (planting, crop) => {
    if (!named.has(planting.id)) return planting;
    const worked = plantingAfterItsOwnJob(crop, planting, answered);
    return plantingAfterSharedJob(facts.climate, worked, answered);
  });
}

function spaceAfterNotSeen(
  space: GardenSpace,
  facts: PlantFacts,
  { candidate, on }: AnsweredJob,
): GardenSpace {
  const stage = stageLookedAtBy(candidate.template_id);
  if (stage === null) return space;
  return mapPlantings(space, facts, (planting, crop) =>
    planting.id === candidate.planting_id
      ? plantingAfterLookSaidNotYet(crop, planting, stage, on)
      : planting,
  );
}

function spaceAfterAnswer(
  space: GardenSpace,
  facts: PlantFacts,
  answered: AnsweredJob,
): GardenSpace {
  if (answered.candidate.garden_space_id !== space.id) return space;
  if (answered.outcome === 'done') return spaceAfterDone(space, facts, answered);
  return answered.outcome === 'not-today' ? space : spaceAfterNotSeen(space, facts, answered);
}

type Happening =
  | { readonly on: CalendarDay; readonly answered: AnsweredJob }
  | { readonly on: CalendarDay; readonly night: RecordedNight };

export interface GardenPast {
  readonly jobs: readonly ShownJob[];
  readonly coldNights: readonly RecordedNight[];
}

/** Puts a day's answers before the night that follows it, so a cover put on that day counts. */
function happeningsInOrder({ jobs, coldNights }: GardenPast): readonly Happening[] {
  const answers = jobs.flatMap(({ candidate, answers: given }) =>
    given.map((answer) => ({ on: answer.on, answered: { candidate, ...answer } })),
  );
  const nights = coldNights.map((night) => ({ on: night.evening, night }));
  return [...answers, ...nights].sort((left, right) => left.on.localeCompare(right.on));
}

function askedForTheNight(
  jobs: readonly ShownJob[],
  planting: Planting,
  evening: CalendarDay,
): AskedForTheNight {
  const about = jobs.filter(
    ({ candidate }) =>
      isFrostJob(candidate) &&
      lastUsableDate(candidate) === evening &&
      plantingIdsWateredBy(candidate).includes(planting.id),
  );
  const protects = ({ candidate }: ShownJob) => frostProtectionOf(candidate.template_id) !== null;
  if (about.some((job) => protects(job) && wasDone(job))) return 'protected';
  return about.length > 0 && !about.some(protects) ? 'last_picking' : 'nothing';
}

function spaceAfterNight(
  space: GardenSpace,
  { crops, climate }: PlantFacts,
  { jobs, night }: { readonly jobs: readonly ShownJob[]; readonly night: RecordedNight },
): GardenSpace {
  const plantings = space.plantings.map((planting) => {
    const crop = crops.get(planting.crop_slug);
    if (crop === undefined || night.evening < planting.stage_entered_on) return planting;
    const asked = askedForTheNight(jobs, planting, night.evening);
    return endedByARecordedNight({ space, crop, planting }, { night, climate, asked })
      ? plantingEndedByTheCold(crop, planting, night.evening)
      : planting;
  });
  return { ...space, plantings };
}

/**
 * Moves a space's plants on by every answer the gardener gave and every cold night that has passed,
 * oldest first. Each answer is dated by the page it was given on, so a mark that arrives late from
 * a phone counts for the day of the work.
 */
export function spaceAfterThePast(
  space: GardenSpace,
  facts: PlantFacts,
  past: GardenPast,
): GardenSpace {
  return happeningsInOrder(past).reduce(
    (standing, happening) =>
      'answered' in happening
        ? spaceAfterAnswer(standing, facts, happening.answered)
        : spaceAfterNight(standing, facts, { jobs: past.jobs, night: happening.night }),
    space,
  );
}
