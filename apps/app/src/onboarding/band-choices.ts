import type { UnitPreferences } from '@trellis/domain';

import { bandLabel, depthBands, lengthBands } from './bands';
import { BAND_JOINER, DEEPER_THAN, LONGER_THAN, UNDER, WIDER_THAN } from './copy';
import type { ChoiceOption, Question } from './questions';

/**
 * The answers one question of step 3 offers, in the gardener's own units.
 *
 * A question answered from a fixed list already carries its answers; one
 * answered from a band table carries the table's name and this is where that
 * becomes a list of words. It is a module of its own rather than a helper inside
 * a screen because two surfaces ask these questions: setting up a space, and
 * adding a container to one that already exists. Two copies would be two
 * wordings of one settled question, which is the drift this system spends most
 * of its rules preventing.
 */

/** What an open end of a band is called, per dimension. */
const OPEN_HIGH = { length: LONGER_THAN, width: WIDER_THAN, depth: DEEPER_THAN } as const;

/**
 * What a question answered by counting offers, which is nothing at all.
 *
 * The counting panel has no list behind it, so there is no answer to draw and
 * no ceiling to narrow. Built once rather than returned as a fresh literal,
 * because it never varies.
 */
const NOTHING_TO_LIST: readonly ChoiceOption[] = [];

/**
 * Those answers.
 *
 * @param question - The question being drawn.
 * @param units - The gardener's two settings, which choose the table and the unit.
 * @returns The answers, in the table's own order.
 */
export function bandChoicesFor(
  question: Question,
  units: UnitPreferences,
): readonly ChoiceOption[] {
  if (question.answered.kind === 'choice') return question.answered.options;
  if (question.answered.kind === 'count') return NOTHING_TO_LIST;
  const { dimension } = question.answered;
  const table = dimension === 'depth' ? depthBands(units.length) : lengthBands(units.length);
  return table.map((band) => ({
    value: band.id,
    label: bandLabel(band, units, UNDER, OPEN_HIGH[dimension], BAND_JOINER),
  }));
}
