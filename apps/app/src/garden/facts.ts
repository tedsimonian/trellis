import type { CropRecord } from '@trellis/crop-schema/pure';
import { CONTAINER_KIND_NAMES, minutesAWeekOf, type UnitPreferences } from '@trellis/domain';
import type { ContainerFacts } from '@trellis/task-engine';

import { answered, sunHoursFrom, type OnboardingAnswers } from '../model/answers';
import { bandById, depthBands, figureOf, lengthIn } from './bands';
import { A_CONTAINER } from './onboarding-copy';
import {
  shortlistFor,
  struggleFor,
  type Shortlist,
  type SpaceFacts,
  type Struggle,
} from './shortlist';

function containersFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
): readonly ContainerFacts[] {
  const given = answered(answers, ['containerKind', 'depthBandId']);
  if (given === null) return [];
  return [
    {
      kind: given.containerKind,
      depthCm: figureOf(bandById(depthBands(units.length), given.depthBandId)),
    },
  ];
}

function spaceFactsFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  today: Date,
): SpaceFacts | null {
  const given = answered(answers, ['place', 'exposure']);
  if (given === null) return null;
  return {
    exposure: given.exposure,
    containers: containersFrom(answers, units),
    sunHours: answers.sunHours === null ? undefined : sunHoursFrom(answers.sunHours),
    climate: given.place.climate,
    today,
  };
}

function containerNameFrom(answers: OnboardingAnswers): string {
  const kind = answers.containerKind;
  return kind === null ? A_CONTAINER : CONTAINER_KIND_NAMES[kind];
}

export function shortlistFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  catalogue: readonly CropRecord[],
  today: Date,
): Shortlist | null {
  const facts = spaceFactsFrom(answers, units, today);
  if (facts === null) return null;
  return shortlistFor({
    catalogue,
    facts,
    purpose: 'trying_it',
    minutesAWeek: answers.timeInvestment === null ? null : minutesAWeekOf(answers.timeInvestment),
    depthOf: (centimetres) => lengthIn(centimetres, units),
    containerName: containerNameFrom(answers),
  });
}

export function struggleFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  crop: CropRecord,
  today: Date,
): Struggle | null {
  const facts = spaceFactsFrom(answers, units, today);
  if (facts === null) return null;
  return struggleFor(
    crop,
    facts,
    (centimetres) => lengthIn(centimetres, units),
    containerNameFrom(answers),
  );
}
