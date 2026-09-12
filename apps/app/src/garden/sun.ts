import type { GardenSpace, ShadeLevel } from '@trellis/domain';

import {
  shadeLevelFrom,
  sunHoursAnswerFor,
  sunHoursFrom,
  type AboveAnswer,
  type BesideAnswer,
  type SunHoursAnswer,
} from '../onboarding/answers';
import { questionsFor, type Question } from '../onboarding/questions';

import type { Ask } from './ask';
import { THINGS_GROW_AND_FENCES_GO_UP } from './copy';

/**
 * The one fact on the settings screen that moves, and the screens it is
 * corrected on.
 *
 * `garden-space-settings.html`: "the screen behind it asks no new question: it
 * is questions three and four of the four questions, with the step counter
 * taken off and the standing answers marked". Those are the card's own ordinals
 * and the sun question has since moved them, but the rule is untouched: nothing
 * here writes a question, `questionsFor` is the one place they are worded, and
 * this takes them out of it.
 *
 * **There are three of them now, and the first is the figure itself.** The card
 * was written when six hours was assumed on every route setting up takes, so
 * the only thing a gardener could correct was the two facts about what stands
 * around the bed. The captain settled on 25 August 2026 that the hours are
 * asked instead, so the run opens on that question and the other two follow it
 * in the order the six questions ask them. Setting up asks the hours as a step
 * of its own and has asked neither of the other two since the captain's playtest
 * of 5 September 2026, so this run is the one place they are answered. That is
 * why the row is a way in to this at all: it says how much sun the bed gets, and
 * it now lands on the question that says so.
 *
 * **Under glass there are two.** The six questions already drop question five
 * under cover, because a greenhouse is by definition covered, and
 * `shadeLevelFrom` reads a null answer there as the roof being the greenhouse
 * rather than as an answer nobody gave.
 *
 * **Only the first screen marks its standing answer.**
 * `garden_spaces.sun_hours_estimate` is the figure a band was turned into, and
 * `sunHoursAnswerFor` reads the band back out of it, so the answer that stands
 * is knowable and is marked. A bed carrying no figure is the one band that
 * states none, so `not_sure` is marked off the absence rather than off a figure
 * standing in for it. `garden_spaces.shade_level` is the heavier of the
 * other two answers, so neither of them can be read back: `open` and `not_sure`
 * are both `none`, and a stored `partial` could have come from either screen.
 * Marking a representative answer there would be the product telling the
 * gardener what they said. The departure from the card is raised in
 * `docs/design-requests/2026-08-24-what-a-space-lets-you-change.md`.
 *
 * **The run writes once, at the end.** The two shade answers are not readable
 * back, so a run that wrote as it went would leave a bed carrying half a
 * correction with nothing on any screen to say so.
 */

/** Which of the screens is being drawn. */
export type SunQuestion = 'sunHours' | 'beside' | 'above';

/** The three, in the order the six questions ask them. */
const SUN_QUESTIONS: readonly SunQuestion[] = ['sunHours', 'beside', 'above'];

/**
 * One of the screens, as it is drawn.
 *
 * `Ask` with the one thing a caller needs that a drawing does not, which is
 * which of the three screens this is: the route reads it to decide what a press
 * writes, and `screens/ask-screen.tsx` reads none of it.
 */
export interface SunScreen extends Ask {
  /** Which one it is, which decides what a press writes. */
  readonly ask: SunQuestion;
}

/** What one run of the screens has been told so far. */
export interface SunRun {
  readonly hours?: SunHoursAnswer;
  readonly beside?: BesideAnswer;
  readonly above?: AboveAnswer;
}

/** The two answers the account is told, which is what `set_space_sun` writes. */
export interface SunAnswer {
  /**
   * The hours the band states, or undefined where the band states none.
   *
   * `not_sure` is a real answer and it states no figure: a gardener who has not
   * watched the bed has counted no hours, so the column is cleared rather than
   * written with one. See `sunHoursFrom`.
   */
  readonly hours: number | undefined;
  readonly shade: ShadeLevel;
}

/**
 * Which screens a space asks, in the order they are asked.
 *
 * Read off `questionsFor` rather than asked of the exposure a second time,
 * because that list is where the rule already lives: question five is dropped
 * under cover, and a second reading of which places are covered would be free
 * to disagree with it.
 *
 * @param space - The space being corrected.
 * @returns Two screens under cover, three in the open.
 */
export function sunQuestionsFor(space: GardenSpace): readonly SunQuestion[] {
  const asked = questionsAsked(space);
  return SUN_QUESTIONS.filter((ask) => asked.some((question) => question.id === ask));
}

/**
 * The screens the six questions would show for this space.
 *
 * The container kind is the space's own first one, because `questionsFor` builds
 * its list from an answer the gardener is part way through giving and cannot
 * reach the light questions until it has one. None of them reads it: only the
 * size screens do. A space with nothing in it asks nothing, which is not
 * reachable, because a space with nothing to plant in is not a space.
 *
 * @param space - The space being corrected.
 * @returns The screens.
 */
function questionsAsked(space: GardenSpace): readonly Question[] {
  const kind = space.containers[0]?.kind;
  return kind === undefined ? [] : questionsFor(space.exposure, kind);
}

/** The one screen that asks this, read off the six questions. */
function questionAsked(space: GardenSpace, ask: SunQuestion): Question | undefined {
  return questionsAsked(space).find((question) => question.id === ask);
}

/**
 * The answer that stands on this screen, or null where none can be marked.
 *
 * Only the hours can be read back out of what is stored, which is the whole of
 * the difference between the first screen and the other two; the module note
 * above says why.
 *
 * @param space - The space being corrected.
 * @param ask - Which screen.
 * @returns The identity of the standing answer, or null.
 */
function standingOn(space: GardenSpace, ask: SunQuestion): string | null {
  return ask === 'sunHours' ? sunHoursAnswerFor(space.sun_hours_estimate) : null;
}

/**
 * One of the screens, or null where this space does not ask it.
 *
 * Null rather than an empty screen, so a route that reaches question five on a
 * greenhouse states the absence rather than drawing a question with no answers
 * under it.
 *
 * @param space - The space being corrected.
 * @param ask - Which one.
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
    // A list rather than the counting panel, because every one of the three is
    // a closed set of answers. Only the first can mark one; the module note
    // above says why the other two cannot.
    answered: {
      kind: 'list',
      options: question.answered.options,
      standing: standingOn(space, ask),
    },
    note: THINGS_GROW_AND_FENCES_GO_UP,
  };
}

/**
 * The screen that follows this one, or null where the run is over.
 *
 * Read off the same list the run is built from, so a place under cover ends
 * after what is beside the bed rather than reaching a question it is never
 * asked.
 *
 * @param space - The space being corrected.
 * @param ask - The screen just answered.
 * @returns The next screen, or null.
 */
export function sunQuestionAfter(space: GardenSpace, ask: SunQuestion): SunQuestion | null {
  const asked = sunQuestionsFor(space);
  return asked[asked.indexOf(ask) + 1] ?? null;
}

/**
 * How each screen's press is folded into the run.
 *
 * A record keyed on the question rather than a switch, so a fourth screen fails
 * to compile here rather than falling through and being silently dropped. The
 * value is the identity of the answer that was pressed, which came from that
 * question's own option list, so the assertion is over a set this module and
 * `questions.ts` already agree on.
 */
const RUN_AFTER: Readonly<Record<SunQuestion, (run: SunRun, value: string) => SunRun>> = {
  sunHours: (run, value) => ({ ...run, hours: value as SunHoursAnswer }),
  beside: (run, value) => ({ ...run, beside: value as BesideAnswer }),
  above: (run, value) => ({ ...run, above: value as AboveAnswer }),
};

/**
 * The run with one more answer in it.
 *
 * @param run - What the run holds so far.
 * @param ask - The screen that was answered.
 * @param value - The identity of the answer pressed.
 * @returns The run.
 */
export function sunRunAfter(run: SunRun, ask: SunQuestion, value: string): SunRun {
  return RUN_AFTER[ask](run, value);
}

/**
 * What a finished run tells the account, or null where it is missing an answer.
 *
 * `shadeLevelFrom` and `sunHoursFrom` are the two derivations and this restates
 * neither. Null is the run that was entered part way through, which nothing in
 * the app can do: it is answered by abandoning the whole run rather than by
 * writing half of it, because the shade answers are not readable back and a bed
 * carrying half a correction would say so nowhere.
 *
 * A place under cover really has no answer to what is above it, and null there
 * is what `shadeLevelFrom` already reads as the roof being the greenhouse.
 *
 * @param run - What the run gathered.
 * @returns The two figures, or null.
 */
export function sunAnswer(run: SunRun): SunAnswer | null {
  const { hours, beside } = run;
  if (hours === undefined || beside === undefined) return null;
  return { hours: sunHoursFrom(hours), shade: shadeLevelFrom(beside, run.above ?? null) };
}
