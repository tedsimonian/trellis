import {
  containerSchema,
  isBedKind,
  type Container,
  type ContainerKind,
  type GardenSpace,
  type UnitPreferences,
} from '@trellis/domain';

import type { AlreadyFilledAnswer, AlreadyGrowingAnswer } from '../onboarding/answers';
import { bandById, bedVolumeLitres, depthBands, figureOf, lengthBands } from '../onboarding/bands';
import { questionsFor, type Question } from '../onboarding/questions';
import { spaceLabelFor } from '../onboarding/space';

/**
 * One more thing to plant in, described the way setting up describes the first.
 *
 * `garden-containers.html` puts the way in at the foot of the list and states
 * what is behind it: "three questions, with the counter on". They are questions
 * one, two and three of setting up's own five, reused unchanged, because a
 * gardener describing a second bed is answering the same questions about the
 * same kind of thing. The two shade questions are not asked, and that is the
 * whole of the difference: what is beside the bed and what is over it are facts
 * about the place rather than about the container, so they are the space's and
 * are answered on the space's own settings.
 *
 * Nothing here writes a question and nothing here writes a word. `questionsFor`
 * is the one wording of all three, and `spaceLabelFor` is the one phrase a
 * container is called by, so a bed added here and a bed described at setting up
 * cannot come to be named two different ways.
 */

/** What the gardener has said so far about the container being added. */
export interface AddContainerAnswers {
  readonly containerKind: ContainerKind | null;
  /** How many of them, which is the group's own `quantity`. */
  readonly count: number | null;
  /** The identity of the band picked for each dimension. See `bands.ts`. */
  readonly lengthBandId: string | null;
  readonly widthBandId: string | null;
  readonly depthBandId: string | null;
  /** Whether it already holds its fill. */
  readonly alreadyFilled: AlreadyFilledAnswer | null;
  /** Whether anything is already growing in it. */
  readonly alreadyGrowing: AlreadyGrowingAnswer | null;
  /**
   * Which crops the gardener said are already in it.
   *
   * Beside the answer rather than inside it, because they are two facts: one is
   * a question the gardener was asked and the other is the list behind it, and a
   * gardener who says yes and then names nothing has still answered the
   * question. It is empty on every run that answers no, which is what makes the
   * two agree without either being derived from the other.
   */
  readonly growing: readonly string[];
}

/** Nothing said yet, which is where every run of this flow starts. */
export const NOTHING_SAID: AddContainerAnswers = {
  containerKind: null,
  count: null,
  lengthBandId: null,
  widthBandId: null,
  depthBandId: null,
  alreadyFilled: null,
  alreadyGrowing: null,
  growing: [],
};

/**
 * How many questions the counter counts to.
 *
 * Three on every route, because the three it asks are questions one, two and six
 * of the six a space carries and all three are about the container itself: what
 * it is, how big it is and what is in it. Nothing about the place is asked here,
 * and the place is the only thing that ever made a run of these questions
 * shorter. Setting up does not vary either, since the captain's playtest of
 * 5 September 2026 left it a fixed five questions and a choice, so this is no
 * longer the one run of these questions that holds still.
 *
 * It did not move when the second half of question six was built, and that is
 * the ordinal doing its job rather than an oversight: `askedNumber` ranks the
 * distinct ordinals a run asks, and both halves of question six carry ordinal
 * six, so the two screens are one question on the counter exactly as they are on
 * the card that draws them.
 */
export const CONTAINERS_ASK = 3;

/** Which of setting up's six questions belong to the container itself. */
const ABOUT_THE_CONTAINER = [
  'containerKind',
  'count',
  'lengthBandId',
  'widthBandId',
  'depthBandId',
  'alreadyFilled',
  'alreadyGrowing',
] as const;

/**
 * Which answer one of those screens writes.
 *
 * The same key `questionsFor` gives the question, narrowed to the six this flow
 * asks, so a screen and the answer it sets cannot come apart. That narrowing is
 * what lets the screen read the standing answer off this shape at all: the two
 * shade answers are not here, so indexing with a bare `QuestionId` would be
 * indexing with a key this record does not have.
 */
export type ContainerAnswerId = (typeof ABOUT_THE_CONTAINER)[number];

/** One of those screens, keyed on an answer this flow really holds. */
export type ContainerAskScreen = Question & { readonly id: ContainerAnswerId };

/**
 * Whether one of setting up's screens is about the container rather than the place.
 *
 * @param question - The screen.
 * @returns True where this flow asks it.
 */
function aboutTheContainer(question: Question): question is ContainerAskScreen {
  return ABOUT_THE_CONTAINER.some((id) => id === question.id);
}

/**
 * The screens this flow shows, in order.
 *
 * The list grows as the gardener answers, exactly as setting up's does: question
 * two cannot be built until question one has said what the container is, so
 * until then it is the two screens that depend on nothing.
 *
 * The exposure is the space's own, which is what decides which containers are
 * offered: a windowsill is offered the three things that fit on a sill and a
 * greenhouse the four things that stand on the ground.
 *
 * @param space - The space the container is joining.
 * @param answers - What has been said so far.
 * @returns The screens, in the order they are asked.
 */
export function addContainerQuestions(
  space: GardenSpace,
  answers: AddContainerAnswers,
): readonly ContainerAskScreen[] {
  return questionsFor(space.exposure, answers.containerKind).filter(aboutTheContainer);
}

/**
 * Whether every question this run will ask has been answered.
 *
 * @param space - The space the container is joining.
 * @param answers - What has been said.
 * @returns True where the run is finished.
 */
export function containerIsDescribed(space: GardenSpace, answers: AddContainerAnswers): boolean {
  return (
    answers.containerKind !== null &&
    addContainerQuestions(space, answers).every((question) => answers[question.id] !== null)
  );
}

/**
 * The container those answers describe, or null while any of them is missing.
 *
 * The volume is derived rather than asked, and only for a bed, which is the same
 * rule setting up keeps and for the same reason: a bed's volume is a box the
 * product can multiply out, and a pot's is not.
 *
 * @param space - The space the container is joining, which mints the identity.
 * @param answers - What the gardener said.
 * @param units - Their two settings, which choose the band table.
 * @returns The container, or null.
 */
export function containerFrom(
  space: GardenSpace,
  answers: AddContainerAnswers,
  units: UnitPreferences,
): Container | null {
  const { containerKind, count, depthBandId, alreadyFilled } = answers;
  if (containerKind === null || count === null || depthBandId === null) return null;
  if (alreadyFilled === null) return null;
  const label = spaceLabelFor(containerKind, count).toLowerCase();
  return containerSchema.parse({
    id: nextContainerId(space),
    kind: containerKind,
    label,
    quantity: count,
    already_filled: alreadyFilled === 'yes',
    ...depthOf(depthBandId, units),
    ...sidesOf(containerKind, answers, units),
  });
}

/**
 * How deep it is: the band the gardener pressed, and the figure it means.
 *
 * The pair rather than the figure alone, everywhere a container is written. The
 * figure is derived from the band, so a container keeping only the figure is a
 * container nothing can correct when the derivation moves; see
 * `container-size.ts`.
 *
 * @param depthBandId - The band the gardener pressed.
 * @param units - Their two settings, which choose the table.
 * @returns The two keys.
 */
function depthOf(depthBandId: string, units: UnitPreferences): Readonly<Record<string, unknown>> {
  const band = bandById(depthBands(units.length), depthBandId);
  return { depth_cm: figureOf(band), depth_band: band.id };
}

/**
 * The length, the width, their bands and the volume, or none of the five.
 *
 * @param kind - What the container is.
 * @param answers - What the gardener said.
 * @param units - Their two settings.
 * @returns The five keys, or an empty object.
 */
function sidesOf(
  kind: ContainerKind,
  answers: AddContainerAnswers,
  units: UnitPreferences,
): Readonly<Record<string, unknown>> {
  const { lengthBandId, widthBandId, depthBandId } = answers;
  if (!isBedKind(kind) || lengthBandId === null || widthBandId === null || depthBandId === null) {
    return {};
  }
  const lengths = lengthBands(units.length);
  const long = bandById(lengths, lengthBandId);
  const wide = bandById(lengths, widthBandId);
  const lengthCm = figureOf(long);
  const widthCm = figureOf(wide);
  const depthCm = figureOf(bandById(depthBands(units.length), depthBandId));
  return {
    length_cm: lengthCm,
    length_band: long.id,
    width_cm: widthCm,
    width_band: wide.id,
    volume_l: bedVolumeLitres(lengthCm, widthCm, depthCm),
  };
}

/**
 * An identity nothing in the space already answers to.
 *
 * The account mints its own and the device writes down what the row turned out
 * to be called, exactly as it does for a planting, so this is the name the
 * container has until that write lands rather than a claim about the account. It
 * counts up past whatever is taken rather than counting the containers, because
 * a bed that has had one taken out would otherwise mint the identity that one
 * had.
 *
 * @param space - The space the container is joining.
 * @returns The identity.
 */
function nextContainerId(space: GardenSpace): string {
  const taken = new Set(space.containers.map((container) => container.id));
  let ordinal = space.containers.length + 1;
  while (taken.has(`${space.id}-container-${String(ordinal)}`)) ordinal += 1;
  return `${space.id}-container-${String(ordinal)}`;
}
