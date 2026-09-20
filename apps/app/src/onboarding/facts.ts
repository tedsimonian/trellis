import type { CropRecord } from '@trellis/crop-schema/pure';
import { CONTAINER_KIND_NAMES, minutesAWeekOf, type UnitPreferences } from '@trellis/domain';

import { answered, sunHoursFrom, type OnboardingAnswers } from '../model/answers';
import { bandById, depthBands, figureOf, lengthIn } from './bands';
import {
  shortlistFor,
  struggleFor,
  type Shortlist,
  type SpaceFacts,
  type Struggle,
} from './shortlist';

function spaceFactsFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  today: Date,
): SpaceFacts | null {
  const given = answered(answers, [
    'place',
    'containerKind',
    'exposure',
    'depthBandId',
    'sunHours',
  ]);
  if (given === null) return null;
  return {
    exposure: given.exposure,
    containers: [
      {
        kind: given.containerKind,
        depthCm: figureOf(bandById(depthBands(units.length), given.depthBandId)),
      },
    ],
    sunHours: sunHoursFrom(given.sunHours),
    climate: given.place.climate,
    today,
  };
}

export function shortlistFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  catalogue: readonly CropRecord[],
  today: Date,
): Shortlist | null {
  const facts = spaceFactsFrom(answers, units, today);
  const given = answered(answers, ['timeInvestment', 'containerKind']);
  if (facts === null || given === null) return null;
  return shortlistFor({
    catalogue,
    facts,
    purpose: 'trying_it',
    minutesAWeek: minutesAWeekOf(given.timeInvestment),
    depthOf: (centimetres) => lengthIn(centimetres, units),
    containerName: CONTAINER_KIND_NAMES[given.containerKind],
  });
}

export function struggleFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  crop: CropRecord,
  today: Date,
): Struggle | null {
  const facts = spaceFactsFrom(answers, units, today);
  const kind = answers.containerKind;
  if (facts === null || kind === null) return null;
  return struggleFor(
    crop,
    facts,
    (centimetres) => lengthIn(centimetres, units),
    CONTAINER_KIND_NAMES[kind],
  );
}
