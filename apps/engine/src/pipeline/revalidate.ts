import {
  lastUsableDate,
  type ForecastReading,
  type GardenSpace,
  type StatusReason,
  type Task,
  type TaskCandidate,
} from '@trellis/domain';
import {
  TEMPLATES_BY_ID,
  frostNightHasGone,
  supersededWeatherTasks,
  supersessionsHonoured,
  unjustifiedWeatherTasks,
  type HeldCandidate,
} from '@trellis/task-engine';

/**
 * Window revalidation: re-testing every open task's own precondition against
 * today's forecast.
 *
 * Section 5.1's second box, and section 16.3 calls its absence a real gap
 * rather than an oversight. A task written on Monday saying a sowing window is
 * open is simply wrong by Thursday if a hard freeze has entered the forecast,
 * and immutability forbids rewording it, so the only honest move is to cancel
 * it and let a later pass issue a new one.
 *
 * **Nothing here re-implements a rule**, and since 29 August 2026 nothing here
 * holds either of the two judgements. Both live in the task engine, because the
 * device replay has to reach the same garden with no `tasks` table to cancel
 * anything in, and two spellings of one question is how the two ends come apart.
 *
 * `unjustifiedWeatherTasks` is the first of them: a weather-dependent task the
 * generator no longer proposes has lost the weather that justified it. Only
 * weather-dependent tasks are tested, which is section 5.4's own table.
 *
 * **A job can also stop being justified in the shape it was written**, which is
 * the second judgement and is the two weather interrupts. A frost window closes
 * on the frosty night and a heat window on the last hot day, so one card spans
 * the whole event and cannot be reworded; a card whose event or band has moved
 * under it is retired here and the fresh one is promoted in the same pass.
 * `supersededWeatherTasks` is that judgement.
 *
 * **What comes out of here is a proposal and never a write.** The gardener must
 * never hold two cards about one night, and never fewer than one, so a
 * supersession may only be filed once its replacement is really on their
 * screen: `cancellationsToFile` is where that is settled, after promotion, and
 * a replacement that did not survive leaves the stale card standing and files
 * nothing.
 */

/**
 * What the diary says when no rule wrote a sentence for the gardener.
 *
 * Not a fallback of last resort and not the ordinary entry either: it is what a
 * withdrawal no rule spoke about is filed under. A generator hold is a sentence
 * for a log, naming models, cells, dates and this engine's own machinery, and
 * `packages/domain/src/held.ts` settled years of that question for the wire in
 * the same words, so nothing of that kind may be read aloud here.
 *
 * **A rule that really can be the reason behind a withdrawal writes its own**,
 * through `HeldCandidate.said`, and this entry is what is left for the case that
 * has no sentence to write. The commonest frost withdrawal is exactly that case:
 * a night that thaws out of the protective bands is walked past in silence,
 * because there is no decision to record about a night nothing is wrong with, so
 * the weather having changed is the whole of what happened. It stopped being the
 * only thing this book could say on 13 September 2026, when it was the entry
 * every cancellation the product could make landed on.
 */
const UNSTATED_REASON = 'the weather that justified it has changed';

/** What the log records for a frost card a sharper one replaced. */
const SUPERSEDED_REASON = 'the forecast moved, so a newer warning names the night';

/** One open task the pass has decided is no longer justified. */
export interface Cancellation {
  readonly task: Task;
  /**
   * The generator's own words, for the event log and for nobody else.
   *
   * Filed as `set_task_status`'s `detail`, which is where a person debugging a
   * retirement finds out which rule declined and what it was looking at. It is
   * free to name a model, a cell, a date and this engine's own machinery, and
   * the app never reads it.
   */
  readonly detail: string;
  /**
   * What the gardener reads in the book, which is a different sentence.
   *
   * `UNSTATED_REASON` unless the rule that declined wrote one of its own. See
   * `heldReasonFor`, and `HeldCandidate.said` behind it.
   */
  readonly said: string;
  /**
   * The typed fact behind it, which is what the cancel rate is counted on.
   *
   * Two of them, and they are different events rather than two words for one.
   * `precondition_false` is a job that stopped being needed and the diary says
   * the work was cancelled. `superseded_by_new_task` is a job that is still
   * needed and is being restated, so the book must not release the gardener
   * from doing it; see `supersededLines`.
   */
  readonly statusReason: Extract<StatusReason, 'precondition_false' | 'superseded_by_new_task'>;
}

/** The family a template belongs to, or null where the catalogue has never heard of it. */
function familyOf(templateId: string): string | null {
  return TEMPLATES_BY_ID.get(templateId)?.family ?? null;
}

/**
 * The first of a rank, chosen by its own sentence rather than by where it sits.
 *
 * The order the generator filed its holds in is an artefact of how it happens to
 * walk plantings and rules, so a tie settled on it would move the day somebody
 * reordered a rule inside the file. The sentence is a property of the holds
 * themselves, so identical holds give the identical entry however they arrived.
 * Compared by code unit rather than through `localeCompare`, which reads the
 * machine's own locale data and would let two hosts file two different entries
 * from one pass.
 *
 * @param holds - Every hold of one rank, in the order the generator filed them.
 * @returns The one whose sentence sorts first, or null where the rank is empty.
 */
function firstBySentence(holds: readonly HeldCandidate[]): HeldCandidate | null {
  return holds.reduce<HeldCandidate | null>(
    (best, one) => (best === null || one.reason < best.reason ? one : best),
    null,
  );
}

/**
 * Which rule's decision explains this card being taken back, or null for none.
 *
 * **A hold about one day may never stand in for a card about another.** What is
 * chosen here ends up in the gardener's own append-only diary, so it is a claim
 * about why this card went. The frost walk files one hold per night it passes
 * over, so the first hold matching the plant and the family is routinely about a
 * night this card was never about: an unanswered night today, beside a thaw on
 * the night the card names, filed an entry about today under a card about
 * tomorrow. Matching on the plant and the family alone could always do that; the
 * per-night walk is what made it ordinary.
 *
 * The card's own day is `lastUsableDate`, the window's own final day, which is
 * the frosty night for a frost card and the last hot day of the spell for a heat
 * one. It is the same reading `frostNightHasGone` and `namesTheSameEvent` take,
 * so the three cannot disagree about which day a card is about.
 *
 * Three ranks, in this order:
 * 1. a hold about this card's own day, which is the decision itself;
 * 2. a hold about no day at all, which is a rule declining the job as it stands
 *    today and is true of it whatever day the card names;
 * 3. nothing, and the product's own published sentences are filed instead.
 *
 * Within a rank the choice is `firstBySentence` and never the walk's own order.
 *
 * @param task - The open task being taken back.
 * @param held - Every rule that declined to propose today, and why.
 * @returns The hold that explains it, or null where none does.
 */
function holdBehind(task: Task, held: readonly HeldCandidate[]): HeldCandidate | null {
  const family = familyOf(task.template_id);
  const day = lastUsableDate(task);
  const mine = held.filter(
    (candidate) => candidate.planting_id === task.planting_id && candidate.family === family,
  );
  return (
    firstBySentence(mine.filter((candidate) => candidate.about_day === day)) ??
    firstBySentence(mine.filter((candidate) => candidate.about_day === null))
  );
}

/**
 * The two sentences one withdrawal is filed under, which are for two audiences.
 *
 * `detail` is the generator's own and goes to the event log. `said` is the
 * gardener's and goes to the book, and a rule that wrote none leaves the product
 * saying what it already publishes rather than reading a log line aloud.
 *
 * @param task - The open task being taken back.
 * @param held - Every rule that declined to propose today, and why.
 * @returns The log's sentence and the gardener's.
 */
function wordsFor(
  task: Task,
  held: readonly HeldCandidate[],
): { readonly detail: string; readonly said: string } {
  const behind = holdBehind(task, held);
  return {
    detail: behind?.reason ?? UNSTATED_REASON,
    said: behind?.said ?? UNSTATED_REASON,
  };
}

/**
 * Which open tasks stopped being justified between the pass that wrote them and
 * this one.
 *
 * A task whose window has already closed is left alone. It is not a task the
 * forecast can invalidate any more, it is a task nobody answered, and the expiry
 * sweep is what says so. A frost card whose night has gone is that same task
 * even where its window has hours of UTC left on it, which is what `today` is
 * read for.
 *
 * A card about a night this pass has no answer for is left alone too, by both
 * judgements rather than by one, and the forecast is passed through for that:
 * see `theCardsDayWasAnswered`. It is the same rule either way, because losing a
 * warning and having it replaced by one about a different night cost the
 * gardener the same thing.
 *
 * @param space - The space both the tasks and the candidates belong to.
 * @param openTasks - Every task still released in the space.
 * @param candidates - What the generator proposes today, before validation.
 * @param held - Every rule that declined to propose today, and why.
 * @param forecast - The forecast the candidates above were generated against.
 * @param at - The instant the pass is running at.
 * @param today - The garden's own calendar day, as `YYYY-MM-DD`.
 * @returns The tasks to cancel, with the reason to file against each.
 */
export function revalidate(
  space: GardenSpace,
  openTasks: readonly Task[],
  candidates: readonly TaskCandidate[],
  held: readonly HeldCandidate[],
  forecast: ForecastReading,
  at: Date,
  today: string,
): readonly Cancellation[] {
  // Two readings of "still open" and both have to hold, because the instant one
  // cannot see the end of a frost card's night. A frost window ends at the UTC
  // end of the frosty day while this pass runs at five where the garden is, so
  // west of UTC+5 the instant is already past the window's end and the spent
  // card drops out on its own, and from UTC+5 east it is not and the card sat
  // here claiming to be live. Both of the retirements below then reached it: the
  // forecast no longer justifies last night's frost, so it was cancelled as a
  // precondition that stopped holding, and where another frost was coming it
  // was retired in favour of that one instead. The gardener may well have
  // covered the plants, and either retirement takes the question of whether
  // they did away with the card.
  const stillOpen = openTasks.filter(
    (task) => task.window_end.getTime() >= at.getTime() && !frostNightHasGone(task, today),
  );
  const lost = unjustifiedWeatherTasks(space, stillOpen, candidates, forecast, today);
  // Screened through this module's own lookup, which answers null rather than
  // raising. A stored task can name a template the catalogue no longer holds,
  // which is what that lookup exists to say, and this judgement is made before
  // any write in the pass, so one such row would end the whole pass with
  // nothing done.
  const known = stillOpen.filter((task) => familyOf(task.template_id) !== null);
  const superseded = supersededWeatherTasks(space, known, candidates, forecast);
  return [
    ...lost.map((task) => ({
      task,
      ...wordsFor(task, held),
      statusReason: 'precondition_false' as const,
    })),
    ...superseded.map((task) => ({
      task,
      detail: SUPERSEDED_REASON,
      // A supersession's own two lines are `supersededLines`, which states the
      // replacement and that the work still stands, so nothing here reads this.
      said: SUPERSEDED_REASON,
      statusReason: 'superseded_by_new_task' as const,
    })),
  ];
}

/**
 * The open tasks a pass is replacing rather than cancelling outright.
 *
 * Read twice, once on each side of promotion. Before it the validator is told,
 * because the caller has already taken these out of the open set so the
 * replacement is not refused as a duplicate of the very card it replaces, and
 * naming them is what then stops the volume cap withholding it. After it they
 * are what `cancellationsToFile` checks landed.
 *
 * @param proposals - What `revalidate` proposed.
 * @returns The tasks being replaced.
 */
export function supersededTasks(proposals: readonly Cancellation[]): readonly Task[] {
  return proposals
    .filter((proposal) => proposal.statusReason === 'superseded_by_new_task')
    .map((proposal) => proposal.task);
}

/**
 * The cancellations this pass may actually file, once it knows what got out.
 *
 * A `precondition_false` cancellation stands on its own: the job stopped being
 * needed, and nothing has to replace it. A supersession does not, because it is
 * one half of a correction to a card the gardener is already holding. Filing it
 * with no replacement behind it would take the warning off their screen on the
 * night it mattered, which is strictly worse than a card naming the wrong night.
 *
 * @param space - The space both the proposals and the released tasks belong to.
 * @param proposals - What `revalidate` proposed, before anything was promoted.
 * @param released - The tasks this pass actually promoted.
 * @returns The proposals to write, in the order they were made.
 */
export function cancellationsToFile(
  space: GardenSpace,
  proposals: readonly Cancellation[],
  released: readonly Task[],
): readonly Cancellation[] {
  const honoured = new Set(
    supersessionsHonoured(space, supersededTasks(proposals), released).map((task) => task.id),
  );
  return proposals.filter(
    (proposal) =>
      proposal.statusReason !== 'superseded_by_new_task' || honoured.has(proposal.task.id),
  );
}
