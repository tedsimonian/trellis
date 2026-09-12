import type { Task, UnitPreferences } from '@trellis/domain';
import { familyOf, isStageObservation, synthesise } from '@trellis/task-engine';

import type { Answer } from '../record/answers';

import { CONFIRMATION_LABELS, OBSERVATION_LABELS } from './copy';
import { candidatesById, type Season } from './season';

/**
 * The question the engine asks, as the day hands it over.
 *
 * `voice-confirmation.html` states the shape and this decides it. Four rules
 * from that card reach this file:
 *
 *   The answers are degrees rather than a boolean, up to three, and never four.
 *   The card also states the exception in as many words: "A genuinely binary
 *   fact may use two." Whether a job happened is exactly that, and it is the one
 *   thing about it a gardener can answer from memory in two seconds. There is no
 *   middle degree to invent: half a watering is not a fact the record has
 *   anywhere to put, and a third button that meant nothing is the failure the
 *   card's own do-not column names.
 *
 *   The two are written as words the gardener would actually say, in the order
 *   of the thing being measured, most to least. The headline already carries the
 *   verb, so neither answer repeats it.
 *
 *   The unsure route is not built and is deliberately absent. It is a photograph
 *   handed back to the agent, the app has no image understanding, and this
 *   product's own rule is that a control promising a destination is drawn only
 *   where the destination exists.
 *
 *   Every answer moves something the gardener can see, which here is the job
 *   itself leaving the day. That is the only reason anybody answers the second
 *   question.
 *
 * **Both answers are about the job, and neither is about the question.** The
 * question is a task in its own right and answering it completes it, but the
 * fact being recorded belongs to the missed job: that is what `subject_task_id`
 * names, and it is why a confirmation files no diary entry of its own.
 *
 * **Two of the engine's questions are the `observe.confirm` family and this
 * module decides both of them.** The second arrived on 20 August 2026 and it is
 * the one every crop record has been waiting for: what does the plant look like
 * now. It differs in what an answer is about, and since 31 August 2026 in how it
 * is drawn. The question about whether a crop is finished is a third question
 * and is not one of these: it is the `end_of_life` family, nothing here sees it,
 * and it is drawn as ordinary work, which `voice-is-it-finished.html` states
 * outright, that "it takes a real window, a real status line, a real window bar
 * and a real place in the day's stack". So nothing this file says about the two
 * may be read across to it.
 *
 * A confirmation asks about a job that is already over and files its answer
 * against that job, so it is the card `voice-confirmation.html` draws: a gap in
 * the record, in a dashed box, with its two answers inside it.
 *
 * An observation asks about the plant itself, so the answer is filed against the
 * question and what it settles is where the plant stands on its own spine; see
 * `packages/task-engine/src/observe.ts` and `season/observed.ts`.
 * `voice-what-does-it-look-like.html` draws it as an ordinary card with an
 * ordinary status line naming the last day it can be answered, and puts its two
 * answers in the day's foot where every other card's answers are. That is a
 * measurement rather than a preference: the answers drawn inside the card
 * scrolled out of sight behind a hidden scrollbar in five of sixteen cases, and
 * a gardener standing in front of the plant cannot answer a question whose
 * answers are below the fold.
 *
 * **Two degrees again, and again because the card allows it.** The card requires
 * degrees rather than a boolean and names the exception itself: "A genuinely
 * binary fact may use two." Whether the gardener can see shoots is that. The
 * middle degree that would carry the most information, part of a row up and part
 * not, has nowhere at all to be filed: a planting stands on one stage and cannot
 * stand on two, so a third control would settle nothing, which is exactly the
 * failure the card's own do-not column names. What it must not be is "Yes / No",
 * and it is not: the second answer is "not yet", which is a fact about a plant
 * that is still coming rather than a refusal.
 */

/** One answer the gardener may give, and what it settles. */
export interface ConfirmationDegree {
  /** The words on the control. */
  readonly label: string;
  /**
   * What it records.
   *
   * `done` is the gardener saying the work happened, which files a diary entry
   * on the day they name and reaches the database as `user_completed`. `declined`
   * is them saying it did not and will not, which files nothing and reaches the
   * database as `user_declined`. `data/enums/status_reason.yaml` calls the second
   * a fact for exactly this reason: it is what the engine cannot hear any other
   * way, and it is not `window_elapsed_no_response`.
   *
   * `not-yet` is the third, and it belongs to the observation alone: the
   * gardener looked and the thing they were asked about was not there. It is
   * neither of the other two and `record/answers.ts` says why at length.
   */
  readonly settles: Extract<Answer, 'done' | 'declined' | 'not-yet'>;
}

/**
 * The two degrees, most to least.
 *
 * A named constant rather than words built per task, because the words do not
 * vary: the job is in the headline and these are the answers to it. Building
 * them from the verb would produce "I watered it" under "Did you water it?",
 * which is the product saying the same thing twice. The words themselves live
 * in `day/copy.ts`, which is the file the folk-measure and hardcoded-unit gates
 * read; this pairs each of them with the fact it settles.
 */
const DEGREES: readonly ConfirmationDegree[] = [
  { label: CONFIRMATION_LABELS.did, settles: 'done' },
  { label: CONFIRMATION_LABELS.didNot, settles: 'declined' },
];

/**
 * The two answers to what a plant looks like, most to least.
 *
 * The same shape and the same reasoning as the pair above. The question is on
 * the card in the record's own words, so neither answer repeats it, and neither
 * of them is a "no": the first says the gardener can see the thing they were
 * asked about and the second says it has not arrived yet.
 */
const OBSERVATION_DEGREES: readonly ConfirmationDegree[] = [
  { label: OBSERVATION_LABELS.seen, settles: 'done' },
  { label: OBSERVATION_LABELS.notYet, settles: 'not-yet' },
];

/**
 * What one of the two questions this module decides is about.
 *
 * `job` is a window that closed with nothing said, and the answer is filed
 * against the job underneath. `plant` is what the plant looks like now, and the
 * answer is filed against the question itself because there is nothing
 * underneath it. Two kinds rather than a nullable subject, because a subject the
 * season has lost is a third state and the card draws it differently.
 */
export type QuestionAbout = 'job' | 'plant';

/** A question on the day, with the job it asks about resolved. */
export interface Confirmation {
  /** Which of the two questions it is. */
  readonly asks: QuestionAbout;
  /** The question itself, which answering completes. */
  readonly question: Task;
  /**
   * What an answer is filed against.
   *
   * The job it asks about on a `job` question, or null when the season no
   * longer holds that job. The question itself on a `plant` question, because
   * the plant is not a task and the question is the only row an answer has.
   */
  readonly subject: Task | null;
  /** The answers, in the order they are drawn. */
  readonly degrees: readonly ConfirmationDegree[];
}

/**
 * Which of this module's two questions a task is, or null on ordinary work.
 *
 * One reading rather than a family test and a template test taken apart,
 * because three surfaces ask it and each asks a different half of it. The card
 * draws no window bar for either of these two, whichever it is, and the reason
 * is different at each end: a confirmation is about a job that has already been
 * and gone, so a bar counting down the question would be measuring the wrong
 * thing, while the observation's bar is withheld on a measurement
 * `voice-what-does-it-look-like.html` states in its own words, that "with the
 * bar, the longest question on a frost day overflows the floor stage by 59dp and
 * by 93 with a three-line headline. Without it, both fall to 13 and 47, and at
 * 412 this arrangement overflows by nothing at all in all eight of its cases
 * there, where six of the eight overflow with the bar." The same card refuses
 * the reading that an urgency rung is what withholds it: "The task card was read
 * as giving an urgency 3 card no bar, and it gives no such thing." The status
 * ladder calls only the question about a job a gap in the record, because an
 * observation is a job with a real window that a gardener can be late for. And
 * the footer stands down only for the one whose answers are drawn inside the
 * card.
 *
 * The two are told apart by `isStageObservation`, which reads the template off
 * `OBSERVATION_TEMPLATE_BY_STAGE` rather than off the shape of the identifier,
 * so a template renamed in the catalogue moves both sides at once.
 *
 * @param task - The job on the surface.
 * @returns What the question is about, or null where the job is work.
 */
export function questionAbout(task: Task): QuestionAbout | null {
  if (familyOf(task.template_id) !== 'observe.confirm') return null;
  return isStageObservation(task.template_id) ? 'plant' : 'job';
}

/**
 * True when this job is one of the `observe.confirm` family's two questions
 * rather than work.
 */
export function isConfirmation(task: Task): boolean {
  return questionAbout(task) !== null;
}

/** No answers to draw, shared so no caller builds an empty array of its own. */
const NO_DEGREES: readonly ConfirmationDegree[] = [];

/**
 * The answers drawn inside the card, which only the question about a job has.
 *
 * `voice-confirmation.html` puts them there, in the dashed box, because the card
 * is a gap in the record rather than a job: the two answers are what closes the
 * gap and there is nothing else on the screen for them to compete with.
 *
 * @param question - The question on the stage, or null on ordinary work.
 * @returns The answers, or none.
 */
export function degreesOnTheCard(question: Confirmation | null): readonly ConfirmationDegree[] {
  return question?.asks === 'job' ? question.degrees : NO_DEGREES;
}

/**
 * The answers drawn in the day's foot, which only the question about a plant has.
 *
 * They are in the foot rather than on the card because that is where every other
 * card's answers are and because the card measured what the other arrangement
 * cost: in five of sixteen cases the pair scrolled out of sight behind a hidden
 * scrollbar, and a gardener standing in front of the plant cannot answer a
 * question whose answers are below the fold.
 *
 * @param question - The question on the stage, or null on ordinary work.
 * @returns The answers, or none.
 */
export function degreesInTheFoot(question: Confirmation | null): readonly ConfirmationDegree[] {
  return question?.asks === 'plant' ? question.degrees : NO_DEGREES;
}

/**
 * The question a task is, or null when it is ordinary work.
 *
 * The subject is resolved against the season the app is holding rather than
 * fetched, because a question and the job it asks about are always in one
 * gardener's own season. A subject the season no longer holds leaves the
 * question drawable and unanswerable, which is the honest state: the words on
 * the card are still true and there is nowhere to file the answer.
 *
 * It is written from the candidate rather than read as a task, because the
 * candidate is what a season stores and the language is written on the way out.
 * Its own window start is the instant handed to synthesis, which is what the
 * diary already does for the same reason: it is a property of the job rather
 * than a clock this module went looking for.
 *
 * @param task - The job on the stage.
 * @param season - The gardener's season, which holds the job it asks about.
 * @param units - The two unit settings the subject's words are written in.
 * @returns The question, or null.
 */
export function confirmationOf(
  task: Task,
  season: Season,
  units: UnitPreferences,
): Confirmation | null {
  const asks = questionAbout(task);
  if (asks === null) return null;
  if (asks === 'plant') {
    return { asks, question: task, subject: task, degrees: OBSERVATION_DEGREES };
  }
  const subjectId = task.subject_task_id;
  const candidate = subjectId === null ? undefined : candidatesById(season).get(subjectId);
  return {
    asks,
    question: task,
    subject: candidate === undefined ? null : synthesise(candidate, candidate.window_start, units),
    degrees: DEGREES,
  };
}
