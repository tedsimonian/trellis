import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  CONTAINER_KIND_NAMES,
  type UnitPreferences,
  bandById,
  depthBands,
  figureOf,
} from '@trellis/domain';
import type { ContainerFacts } from '@trellis/task-engine';

import {
  answered,
  greenhouseFrom,
  purposeOf,
  sunHoursFrom,
  type ContainerPlan,
  type OnboardingAnswers,
} from '../../model/onboarding-answers';
import { lengthIn } from '../containers/length-in';
import { indoorLightAnswered } from './light';
import { EITHER_KIND } from '../setup/onboarding-copy';
import {
  containerStruggleFor,
  shortlistFor,
  struggleFor,
  type Shortlist,
  type SpaceFacts,
  type Struggle,
} from './shortlist';

function containersFrom(plan: ContainerPlan, units: UnitPreferences): readonly ContainerFacts[] {
  const { depthBandId } = plan;
  const depthCm =
    depthBandId === null ? undefined : figureOf(bandById(depthBands(units.length), depthBandId));
  return [{ kind: plan.kind, depthCm }];
}

function spaceFactsFrom(
  answers: OnboardingAnswers,
  today: Date,
  containers: readonly ContainerFacts[],
): SpaceFacts | null {
  const given = answered(answers, ['place', 'exposure']);
  if (given === null) return null;
  return {
    exposure: given.exposure,
    greenhouse: greenhouseFrom(answers),
    containers,
    sunHours: answers.sunHours === null ? undefined : sunHoursFrom(answers.sunHours),
    light: indoorLightAnswered(answers),
    climate: given.place.climate,
    today,
  };
}

/**
 * Draws setup's crop list against no container, because the container is recommended afterwards from
 * these same picks, and judging a pick by it would be circular.
 */
export function shortlistFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  catalogue: readonly CropRecord[],
  today: Date,
): Shortlist | null {
  const facts = spaceFactsFrom(answers, today, []);
  if (facts === null) return null;
  return shortlistFor({
    catalogue,
    facts,
    purpose: purposeOf(answers),
    minutesAWeek: null,
    depthOf: (centimetres) => lengthIn(centimetres, units),
    containerName: EITHER_KIND.one,
  });
}

export function containerStruggleFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  crop: CropRecord,
  today: Date,
  plan: ContainerPlan,
): Struggle | null {
  const facts = spaceFactsFrom(answers, today, containersFrom(plan, units));
  if (facts === null) return null;
  return containerStruggleFor(
    crop,
    facts,
    (centimetres) => lengthIn(centimetres, units),
    CONTAINER_KIND_NAMES[plan.kind],
  );
}

export function struggleFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  crop: CropRecord,
  today: Date,
  plan: ContainerPlan,
): Struggle | null {
  const facts = spaceFactsFrom(answers, today, containersFrom(plan, units));
  if (facts === null) return null;
  return struggleFor(
    crop,
    facts,
    (centimetres) => lengthIn(centimetres, units),
    CONTAINER_KIND_NAMES[plan.kind],
  );
}
