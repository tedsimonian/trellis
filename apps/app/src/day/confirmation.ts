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
 * **The engine now asks two different questions and this module draws both.**
 * The second arrived on 20 August 2026 and it is the one every crop record has
 * been waiting for: what does the plant look like now. It is the same card and
 * the same two controls, and it differs in what an answer is about. A
 * confirmation asks about a job that is already over and files its answer
 * against that job. An observation asks about the plant itself, so the answer is
 * filed against the question, and what it settles is where the plant stands on
 * its own spine; see `packages/task-engine/src/observe.ts` and
 * `season/observed.ts`.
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
 * What one of the engine's two questions is about.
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

/** True when this job is one of the engine's two questions rather than work. */
export function isConfirmation(task: Task): boolean {
  return familyOf(task.template_id) === 'observe.confirm';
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
  if (!isConfirmation(task)) return null;
  if (isStageObservation(task.template_id)) {
    return { asks: 'plant', question: task, subject: task, degrees: OBSERVATION_DEGREES };
  }
  const subjectId = task.subject_task_id;
  const candidate = subjectId === null ? undefined : candidatesById(season).get(subjectId);
  return {
    asks: 'job',
    question: task,
    subject: candidate === undefined ? null : synthesise(candidate, candidate.window_start, units),
    degrees: DEGREES,
  };
}
