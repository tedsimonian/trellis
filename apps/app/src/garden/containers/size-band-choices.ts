import { PLANTER_SIZES, type PlanterSize, type UnitPreferences } from '@trellis/domain';

import { bandLabel, depthBands, lengthBands } from './size-bands';
import {
  BAND_JOINER,
  DEEPER_THAN,
  LONGER_THAN,
  planterSizeLabel,
  UNDER,
  WIDER_THAN,
} from '../setup/onboarding-copy';
import type { ChoiceOption, Dimension, Question } from '../questions';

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

export function planterSizeOptions(
  units: UnitPreferences,
): readonly { readonly value: PlanterSize; readonly label: string }[] {
  return PLANTER_SIZES.map((size) => ({ value: size, label: planterSizeLabel(size, units) }));
}

export function bandChoicesFor(
  question: Question,
  units: UnitPreferences,
): readonly ChoiceOption[] {
  if (question.answered.kind === 'choice') return question.answered.options;
  if (question.answered.kind === 'count') return NOTHING_TO_LIST;
  if (question.answered.kind === 'planter') return planterSizeOptions(units);
  return bandOptionsFor(question.answered.dimension, units);
}
