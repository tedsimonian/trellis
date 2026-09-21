import type { UnitPreferences } from '@trellis/domain';

import { bandById, bandLabel, depthBands, lengthBands } from './bands';
import { BAND_JOINER, DEEPER_THAN, LONGER_THAN, UNDER, WIDER_THAN } from './onboarding-copy';
import type { ChoiceOption, Dimension, Question } from './questions';

const OPEN_HIGH = { length: LONGER_THAN, width: WIDER_THAN, depth: DEEPER_THAN } as const;

const NOTHING_TO_LIST: readonly ChoiceOption[] = [];

export function bandOptionsFor(
  dimension: Dimension,
  units: UnitPreferences,
): readonly ChoiceOption[] {
  const table = dimension === 'depth' ? depthBands(units.length) : lengthBands(units.length);
  return table.map((band) => ({
    value: band.id,
    label: bandLabel(band, units, UNDER, OPEN_HIGH[dimension], BAND_JOINER),
  }));
}

export function depthWordsFor(bandId: string, units: UnitPreferences): string {
  return bandLabel(
    bandById(depthBands(units.length), bandId),
    units,
    UNDER,
    OPEN_HIGH.depth,
    BAND_JOINER,
  );
}

export function bandChoicesFor(
  question: Question,
  units: UnitPreferences,
): readonly ChoiceOption[] {
  if (question.answered.kind === 'choice') return question.answered.options;
  if (question.answered.kind === 'count') return NOTHING_TO_LIST;
  return bandOptionsFor(question.answered.dimension, units);
}
