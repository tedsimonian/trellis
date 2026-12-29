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
  plantingIdsWateredBy,
  plantingOnARunOf,
  plantingsHardeningOff,
  stageLookedAtBy,
  stageObservedBy,
} from '@trellis/task-engine';

import type { ShownJob } from './job-history.js';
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

function hardenedWith(space: GardenSpace, facts: PlantFacts, answered: AnsweredJob): GardenSpace {
  const { candidate, on } = answered;
  if (candidate.family !== 'harden_off') return space;
  const named = space.plantings.find((planting) => planting.id === candidate.planting_id);
  const crop = named === undefined ? undefined : facts.crops.get(named.crop_slug);
  if (crop === undefined) return space;
  const hardening = new Set(plantingsHardeningOff(space, crop).map((planting) => planting.id));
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

function answersInOrder(jobs: readonly ShownJob[]): readonly AnsweredJob[] {
  return jobs
    .flatMap(({ candidate, answers }) => answers.map((answer) => ({ candidate, ...answer })))
    .sort((left, right) => left.on.localeCompare(right.on));
}

/**
 * Moves a space's plants on by every answer the gardener gave, oldest first. Each is dated by the
 * page it was given on, so a mark that arrives late from a phone counts for the day of the work.
 */
export function spaceAfterAnswers(
  space: GardenSpace,
  facts: PlantFacts,
  jobs: readonly ShownJob[],
): GardenSpace {
  return answersInOrder(jobs).reduce(
    (standing, answered) => spaceAfterAnswer(standing, facts, answered),
    space,
  );
}
