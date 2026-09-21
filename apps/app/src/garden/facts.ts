import type { CropRecord } from '@trellis/crop-schema/pure';
import { CONTAINER_KIND_NAMES, type UnitPreferences } from '@trellis/domain';
import type { ContainerFacts } from '@trellis/task-engine';

import {
  answered,
  sunHoursFrom,
  type ContainerPlan,
  type OnboardingAnswers,
} from '../model/answers';
import { bandById, depthBands, figureOf, lengthIn } from './bands';
import { A_CONTAINER } from './onboarding-copy';
import {
  shortlistFor,
  struggleFor,
  type Shortlist,
  type SpaceFacts,
  type Struggle,
} from './shortlist';

const NO_CONTAINER_YET: readonly ContainerPlan[] = [];

function containersFrom(
  plans: readonly ContainerPlan[],
  units: UnitPreferences,
): readonly ContainerFacts[] {
  return plans.flatMap((plan) =>
    plan.depthBandId === null
      ? []
      : [
          {
            kind: plan.kind,
            depthCm: figureOf(bandById(depthBands(units.length), plan.depthBandId)),
          },
        ],
  );
}

function spaceFactsFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  today: Date,
  plans: readonly ContainerPlan[],
): SpaceFacts | null {
  const given = answered(answers, ['place', 'exposure']);
  if (given === null) return null;
  return {
    exposure: given.exposure,
    containers: containersFrom(plans, units),
    sunHours: answers.sunHours === null ? undefined : sunHoursFrom(answers.sunHours),
    climate: given.place.climate,
    today,
  };
}

function containerNameFrom(plans: readonly ContainerPlan[]): string {
  const kinds = new Set(plans.map((plan) => plan.kind));
  const [only] = [...kinds];
  return kinds.size === 1 && only !== undefined ? CONTAINER_KIND_NAMES[only] : A_CONTAINER;
}

// The crop list is drawn before the container step, so it is given no container rather than the one
// recommended from the very picks it is narrowing: decisions/0017.
export function shortlistFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  catalogue: readonly CropRecord[],
  today: Date,
): Shortlist | null {
  const facts = spaceFactsFrom(answers, units, today, NO_CONTAINER_YET);
  if (facts === null) return null;
  return shortlistFor({
    catalogue,
    facts,
    purpose: 'trying_it',
    minutesAWeek: null,
    depthOf: (centimetres) => lengthIn(centimetres, units),
    containerName: containerNameFrom(NO_CONTAINER_YET),
  });
}

export function struggleFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  crop: CropRecord,
  today: Date,
  plans: readonly ContainerPlan[],
): Struggle | null {
  const facts = spaceFactsFrom(answers, units, today, plans);
  if (facts === null) return null;
  return struggleFor(
    crop,
    facts,
    (centimetres) => lengthIn(centimetres, units),
    containerNameFrom(plans),
  );
}
