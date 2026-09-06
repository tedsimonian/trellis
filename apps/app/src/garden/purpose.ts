import type { GardenSpace, SpacePurpose } from '@trellis/domain';

import {
  BOTH,
  FLOWERS_TO_LOOK_AT,
  JUST_WANT_TO_TRY_IT,
  SOMETHING_TO_EAT,
} from '../onboarding/copy';
import { WHAT_THIS_BED_IS_FOR } from './copy';

/**
 * What a space is for, as the gardener answered it and as they change it.
 *
 * `garden-plot.html` puts the answer on a row at the foot of the space rather
 * than in the You tab, and the reason is the whole of this module: purpose is
 * stored on the space, and the shortlist it decides is computed for that space,
 * so it is a fact about one bed and it is changed on that bed.
 *
 * The four answers are the four setting up asked, in the order it asked them,
 * "because a gardener changing an answer should meet the question they
 * answered". They are declared
 * once here and read by both surfaces, since two tables of one closed question
 * is how the two come to disagree about what a bed can be for.
 *
 * Nothing here decides anything the engine reads. The design system is explicit
 * that "purpose is read by the crop shortlist and by nothing else", which is why
 * changing this answer moves no task, no planting and no diary entry: what it
 * changes is which plants are suggested when the gardener adds one to this bed.
 */

/** One of the four answers, in the words the gardener is offered. */
export interface PurposeAnswer {
  readonly value: SpacePurpose;
  readonly label: string;
}

/**
 * The four answers, in the order `scenario-onboarding.html` draws them.
 *
 * A tuple of the four rather than a `Record` keyed on the enumeration, because
 * the order is part of the question and a record has none.
 */
export const PURPOSE_ANSWERS: readonly PurposeAnswer[] = [
  { value: 'food', label: SOMETHING_TO_EAT },
  { value: 'flowers', label: FLOWERS_TO_LOOK_AT },
  { value: 'both', label: BOTH },
  { value: 'trying_it', label: JUST_WANT_TO_TRY_IT },
];

/**
 * What one answer is called, in the gardener's own words.
 *
 * @param purpose - The stored answer.
 * @returns The words it was offered as, or null where the catalogue has gained
 *          a value this table has not. A row cannot state an answer it has no
 *          words for, and inventing one would be the product naming a purpose
 *          the design system never wrote.
 */
export function purposeLabel(purpose: SpacePurpose): string | null {
  return PURPOSE_ANSWERS.find((answer) => answer.value === purpose)?.label ?? null;
}

/** The row at the foot of a space, or nothing where the space names no purpose. */
export interface PurposeRow {
  /** The standing answer, which is the row's own heading. */
  readonly label: string;
  /** What the answer is, under it. */
  readonly caption: string;
}

/**
 * The purpose row a space draws, or null where there is none to draw.
 *
 * Null on two counts, and both are the same refusal. `purpose` is optional on
 * the schema, because a space built before the question existed was never
 * asked; and a value with no words in `PURPOSE_ANSWERS` cannot be stated
 * either. In both cases the row is absent rather than guessing at a standing
 * answer, which is the same rule the shortlist is held to.
 *
 * @param space - The space being looked at.
 * @returns The row, or null.
 */
export function purposeRow(space: GardenSpace): PurposeRow | null {
  if (space.purpose === undefined) return null;
  const label = purposeLabel(space.purpose);
  return label === null ? null : { label, caption: WHAT_THIS_BED_IS_FOR };
}
