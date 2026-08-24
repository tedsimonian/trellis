import type { GardenSpace } from '@trellis/domain';

import { shadeLevelFrom, type AboveAnswer, type BesideAnswer } from '../onboarding/answers';
import { questionsFor, type Question } from '../onboarding/questions';

import { THINGS_GROW_AND_FENCES_GO_UP } from './copy';

/**
 * The one fact on the settings screen that moves, and the two screens it is
 * corrected on.
 *
 * `garden-space-settings.html`: "the screen behind it asks no new question: it
 * is questions three and four of the four questions, with the step counter
 * taken off and the standing answers marked". So nothing here writes a
 * question: `questionsFor` is the one place those two are worded, and this
 * takes them out of it.
 *
 * **The hours are worked out and never asked.** Six hours is assumed on every
 * route setting up takes, so what the gardener corrects is the two facts the
 * figure is worked out from: what is beside the bed and what is over it.
 *
 * **Under glass there is only the first.** The four questions already drop
 * question four under cover, because a greenhouse is by definition covered, and
 * `shadeLevelFrom` reads a null answer there as the roof being the greenhouse
 * rather than as an answer nobody gave.
 *
 * **Nothing is marked, and that is a fact about what the product stores rather
 * than a departure taken lightly.** `garden_spaces.shade_level` is the heavier
 * of the two answers, so neither can be read back out of it: `open` and
 * `not_sure` are both `none`, and a stored `partial` could have come from either
 * screen. Marking a representative answer would be the product telling the
 * gardener what they said. The departure from the card is raised in
 * `docs/design-requests/2026-08-24-what-a-space-lets-you-change.md`.
 */

/** Which of the two screens is being drawn. */
export type SunQuestion = 'beside' | 'above';

/** One of the two screens, as it is drawn. */
export interface SunScreen {
  /** Which one it is, which decides what a press writes. */
  readonly ask: SunQuestion;
  /** The question, in the words setting up asks it in. */
  readonly title: string;
  /** The line under it. */
  readonly body: string | null;
  /** The answers, in the card's order. */
  readonly options: readonly { readonly value: string; readonly label: string }[];
  /** The line under the answers, which is the reason this screen exists. */
  readonly note: string;
}

/**
 * Which of the two screens a space asks, in the order they are asked.
 *
 * Read off `questionsFor` rather than asked of the exposure a second time,
 * because that list is where the rule already lives: question four is dropped
 * under cover, and a second reading of which places are covered would be free
 * to disagree with it.
 *
 * @param space - The space being corrected.
 * @returns One screen under cover, two in the open.
 */
export function sunQuestionsFor(space: GardenSpace): readonly SunQuestion[] {
  const asked = questionsAsked(space);
  return SUN_QUESTIONS.filter((ask) => asked.some((question) => question.id === ask));
}

/**
 * The screens step 3 would show for this space.
 *
 * The container kind is the space's own first one, because `questionsFor` builds
 * its list from an answer the gardener is part way through giving and cannot
 * reach the two sun questions until it has one. Neither of those two reads it:
 * only the size screens do. A space with nothing in it asks nothing, which is
 * not reachable, because a space with nothing to plant in is not a space.
 *
 * @param space - The space being corrected.
 * @returns The screens.
 */
function questionsAsked(space: GardenSpace): readonly Question[] {
  const kind = space.containers[0]?.kind;
  return kind === undefined ? [] : questionsFor(space.exposure, kind);
}

/** The two, in the order the four questions ask them. */
const SUN_QUESTIONS: readonly SunQuestion[] = ['beside', 'above'];

/** The one screen of step 3 that asks this, read off the four questions. */
function questionAsked(space: GardenSpace, ask: SunQuestion): Question | undefined {
  return questionsAsked(space).find((question) => question.id === ask);
}

/**
 * One of the two screens, or null where this space does not ask it.
 *
 * Null rather than an empty screen, so a route that reaches question four on a
 * greenhouse states the absence rather than drawing a question with no answers
 * under it.
 *
 * @param space - The space being corrected.
 * @param ask - Which of the two.
 * @returns The screen, or null.
 */
export function sunScreen(space: GardenSpace, ask: SunQuestion): SunScreen | null {
  if (!sunQuestionsFor(space).includes(ask)) return null;
  const question = questionAsked(space, ask);
  if (question?.answered.kind !== 'choice') return null;
  return {
    ask,
    title: question.title,
    body: question.body,
    options: question.answered.options,
    note: THINGS_GROW_AND_FENCES_GO_UP,
  };
}

/**
 * What the two answers make of the sun, which is the figure the row states.
 *
 * `shadeLevelFrom` is the one derivation and this does not restate it. The hours
 * are the assumption setting up already makes on every route, read off the space
 * rather than written again, so a bed keeps the figure it was planned against
 * and only the word changes.
 *
 * @param space - The space being corrected.
 * @param beside - What is beside it.
 * @param above - What is over it, or null under cover.
 * @returns The two answers the account is told.
 */
export function sunAnswer(
  space: GardenSpace,
  beside: BesideAnswer,
  above: AboveAnswer | null,
): { readonly hours: number; readonly shade: ReturnType<typeof shadeLevelFrom> } {
  return { hours: space.sun_hours_estimate, shade: shadeLevelFrom(beside, above) };
}
