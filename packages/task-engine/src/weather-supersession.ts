import {
  lastUsableDate,
  type ForecastReading,
  type GardenSpace,
  type Task,
  type TaskCandidate,
  type TaskFamily,
} from '@trellis/domain';

import { theCardsDayWasAnswered } from './answered-day.js';
import { isTheSameJob, type JobIdentity } from './subject.js';
import { familyOf, TEMPLATES } from './templates.js';

/**
 * When a fresh weather candidate retires the open card it would duplicate.
 *
 * A weather window closes on the weather. A frost window closes on the frosty
 * night, so one task spans every night of a warning rather than one night of
 * it, and a heat window closes on the last hot day of a spell, so one task
 * stands for the whole spell. `rejectForDuplicate` refuses a candidate whose
 * window overlaps an open task's, which is right for every ordinary job and
 * wrong for both of these: the subject of a weather card keeps moving under it,
 * so from the raising pass onward every later pass was refused and the task kept
 * the event and the band it was minted with.
 *
 * Two things went wrong with that for frost, and both were read by a gardener. A
 * cold snap first seen at the elevated band and sharpening to high stayed frozen
 * at the elevated band's urgency, so the one thing that band decides, whether
 * the frost interrupt breaks through, was decided by a forecast three days old.
 * And a nearer night entering the forecast under an open card for a later one
 * was swallowed, so the card named Friday on the night the plants were killed.
 *
 * **Heat joined it on 29 August 2026**, on the same two readings and for the
 * same reason. A heat card is minted at `HEAT_URGENCY_APPROACHING` three days
 * out and was still carrying that band on the morning the run started, when the
 * generator would mint it at `HEAT_URGENCY_IMMINENT`. And a heat card's body
 * states `run_days` and `peak_temperature`, so a run that shortens under the
 * card leaves it saying "4 days reaching 38C are coming" on a morning when two
 * of those days are gone. That second half is what parts heat from frost: a
 * frost card carries no time claim at all since 23 August 2026, so a frost
 * supersession corrects an urgency and a heat one corrects a sentence as well.
 *
 * **It is these two families and no other**, and `rejectForDuplicate` is
 * untouched. Whether an ordinary job should be reissued when its own figures
 * move is a separate question with a separate answer, and a weather task whose
 * subject keeps moving under it is not the case that question is about.
 *
 * A card the generator no longer proposes at all is not here either. That one
 * has lost its weather rather than gone stale about it, and it is
 * `unjustifiedWeatherTasks` in `withdrawal.ts`: a supersession replaces and a
 * withdrawal does not, so the two are filed on different terms. What the two do
 * share is the question they ask before either acts, which is
 * `theCardsDayWasAnswered` in `answered-day.ts`.
 *
 * It is a judgement rather than a write. The engine turns it into a
 * `Cancellation` through `revalidate`, so the retirement still goes through
 * `set_task_status` and the promotion still goes through `promote_candidate`;
 * the device replay drops the retired task out of its own ledger. Both reach the
 * same garden, which is the whole reason the judgement lives here rather than in
 * either of them.
 *
 * **The invariant both writers hold is that the gardener never has two cards
 * about one event, and never fewer than one.** A supersession is a correction
 * to a card they are already holding rather than a new job, so retiring the
 * stale one is only safe once the fresh one is out. Two ways were open for it
 * not to be: the caps could withhold it, which `unwithholdableIn` now refuses,
 * and the promotion could fail, which is why neither writer files a retirement
 * until the replacement has actually landed.
 */

/**
 * The families a fresher candidate may retire an open task for.
 *
 * The two weather interrupts, and they are here for one reason stated twice: a
 * card of either family stands for an event rather than for a day, so it cannot
 * be reworded when the event moves and the duplicate rule refuses the corrected
 * card against the stale one. Every other weather-dependent family asks for a
 * fixed run of days from the pass that raised it, so a fresher candidate for one
 * of those really is the same card again.
 */
const SUPERSEDING_FAMILIES: ReadonlySet<TaskFamily> = new Set<TaskFamily>([
  'frost.protect',
  'heat.protect',
]);

/** The one family whose card is about a single night. */
const FROST_FAMILY: TaskFamily = 'frost.protect';

/**
 * The frost templates by identifier, so the question below never throws.
 *
 * Read off the catalogue rather than listed, and asked as a set membership
 * rather than through `familyOf`, which raises on a template the catalogue no
 * longer holds. A stored task really can name one, this is asked of every open
 * task in a space before anything in the pass has been written, and one such
 * row would otherwise end the whole pass with nothing done.
 */
const FROST_TEMPLATE_IDS: ReadonlySet<string> = new Set(
  TEMPLATES.filter((template) => template.family === FROST_FAMILY).map((template) => template.id),
);

/**
 * Whether the night an open frost card is about is already behind the garden.
 *
 * Read as two calendar dates on the garden's own calendar, which is the whole
 * of what makes the answer the same in every timezone. The card's night is
 * `lastUsableDate`, the window's own final day, which is the frosty night
 * itself now that the window closes on it; the garden's day is
 * `GenerationContext.today`, which the edge derives from the location's own
 * zone.
 *
 * Comparing the window's end instant against the pass instant is what this
 * replaces, and it was wrong from UTC+5 east and right west of that, for a
 * reason with nothing to do with frost. A frost window ends at the UTC end of
 * the frosty day, and the morning pass runs at five where the garden is. West
 * of UTC+5 that instant has already passed the window's end, so the spent card
 * fell out of the open set on its own; at UTC+5 it lands exactly on it and the
 * comparison counts a window that ends now as open, and east of that it has not
 * reached it at all, so in both cases the card for a night that was over sat in
 * the set claiming to be live. Two dates cannot disagree that way, because
 * neither of them is an instant.
 *
 * Three things read it and each wants the same fact for a different reason. The
 * pass must not retire such a card, because its night happened and the gardener
 * may have acted on it; `rejectForDuplicate` must not let it refuse a card
 * about a later night, because the overlap between the two is UTC bookkeeping
 * rather than two warnings about one night; and the device replay wants the
 * same answer as the account, which is why the judgement is here and not in
 * either of them.
 *
 * What it deliberately does not do is close the card. It stays released, so the
 * expiry sweep still reaches it and the `observe.confirm` question still gets
 * asked about a night nobody said anything about.
 *
 * **It does not ask `theCardsDayWasAnswered` and must not.** That question holds
 * a card whose day the pass has nothing to say about, and this one is about a
 * night already behind the garden: no later pass can learn anything that puts
 * such a card back into a night that happened, so asking would keep a spent card
 * in the open set for ever rather than protect a warning.
 *
 * @param task - An open task, of any family.
 * @param today - The garden's own calendar day, as `YYYY-MM-DD`.
 * @returns True only for a frost card whose night is before that day.
 */
export function frostNightHasGone(task: Task, today: string): boolean {
  if (!FROST_TEMPLATE_IDS.has(task.template_id)) return false;
  return lastUsableDate(task) < today;
}

/**
 * Whether an open frost card is about a later night than today's candidate.
 *
 * A nearer frost is new information rather than a duplicate of a warning about
 * a later one, and a gardener who answered the card for Friday said nothing at
 * all about tonight. So an open card whose night is further out must not refuse
 * a fresh candidate for a night before it.
 *
 * Both nights are calendar dates on the garden's own calendar, for the reason
 * `frostNightHasGone` compares dates: a frost window ends at the UTC end of the
 * frosty day while the pass runs at five where the garden is, so any comparison
 * of instants answers differently at different offsets. `lastUsableDate` reads
 * the window's own final day, and a task and a candidate both carry one, so the
 * two nights are read the same way on both sides.
 *
 * **It is one-directional on purpose.** The open card is skipped when its night
 * is later than the candidate's and never when it is earlier, because the two
 * cases cost different things. An open card about a nearer night that refuses a
 * candidate about a later one costs a day of notice rather than the warning:
 * the nearer card drops out of the open set once its own window ends, and the
 * later candidate is released on the next pass. The case this answers loses the
 * warning outright, because the nearer frost has already fallen by the time the
 * later card's window shuts.
 *
 * Like `frostNightHasGone` it leaves the card in `openTasks`, so
 * `maxOpenPerSpace` still counts what the gardener is really holding.
 *
 * This is the phone's path. The scheduled pass never holds an answered card,
 * because `readOpenTasks` filters on `status = 'released'`, and an unanswered
 * one is already out of the open set by the time the validator runs, because
 * `supersededWeatherTasks` retires it.
 *
 * @param task - An open task, of any family.
 * @param candidate - Today's candidate the duplicate check is weighing.
 * @returns True only for a frost card whose night is after the candidate's.
 */
export function frostNightIsAfter(task: Task, candidate: TaskCandidate): boolean {
  if (!FROST_TEMPLATE_IDS.has(task.template_id)) return false;
  return lastUsableDate(task) > lastUsableDate(candidate);
}

/**
 * Whether an open weather task and today's candidate are about the same event.
 *
 * Two readings, because two things about a weather card can move under it, and
 * both readings say the same thing about a frost and about a heat spell.
 *
 * The event is `lastUsableDate`, which is the window's own final day. For frost
 * that is the frosty night itself, now that the window closes on it; for heat it
 * is the last hot day of the spell, which is where `shadeDays` runs the window
 * to. A frost card states no night of its own, so the window is the only thing
 * that can be read for one, and it is the right thing to read for both anyway: a
 * figure frozen onto a stored card names whatever event it meant on the day it
 * was written.
 *
 * The band is `urgency`, which is its faithful image in both families:
 * `FROST_URGENCY_BY_BAND` maps the high band to 5 and the elevated one to 4, and
 * a heat card carries `HEAT_URGENCY_IMMINENT` or `HEAT_URGENCY_APPROACHING`
 * according to how far out the run starts. Nothing else reaches either figure
 * through either family, so two cards of one urgency came from one band.
 *
 * **The heat card's own sentence rides on the first of those two.** Its body
 * states `run_days` and `peak_temperature`, and both are read off the run whose
 * last hot day the window closes on, so a run that has shortened or moved always
 * shows here as a different last day. There is no third reading to take.
 *
 * @param task - The open weather task the gardener is holding.
 * @param candidate - Today's candidate for the same planting and template.
 * @returns True when the card already says what today's pass would say.
 */
function namesTheSameEvent(task: Task, candidate: TaskCandidate): boolean {
  return lastUsableDate(task) === lastUsableDate(candidate) && task.urgency === candidate.urgency;
}

/**
 * Today's candidate for the same job, or nothing.
 *
 * `isTheSameJob` is the pairing, which is the same call `rejectForDuplicate`
 * makes, so what this replaces and what that refuses can never be two different
 * jobs. It reads on both sides of promotion: before it to decide what is being
 * replaced, and after it to decide whether the replacement really landed.
 */
function proposalFor(
  space: GardenSpace,
  task: Task,
  candidates: readonly TaskCandidate[],
): TaskCandidate | undefined {
  return candidates.find((candidate) => isTheSameJob(space, candidate, task));
}

/**
 * The open weather tasks today's pass would replace rather than repeat.
 *
 * A task today's generator no longer proposes at all is not here: that one has
 * lost its weather, which is `unjustifiedWeatherTasks` and files a different
 * reason. This is the narrower case where the job still holds and the card has
 * gone stale about which event, or about how hard, the weather is.
 *
 * The event is the trigger and the band is the other one, so a walk over one
 * committed recording reaches this in both families and reaches it by two
 * different routes. For frost, a forecast row's own band never moves between the
 * days of a walk, and the first protective night moves forward as nights are
 * used up, so a card still open when the night after it enters the lookahead is
 * a card about a night that has gone. For heat, the run's own last hot day
 * stands still while the pass walks toward it, so the last day never moves and
 * the band does: a card minted three days out at the approaching band is
 * proposed at the imminent one on the morning the run starts.
 *
 * A caller whose open set still holds a card whose event has already gone
 * therefore has to take it out before asking, which `unsettledIn` in the replay
 * does.
 *
 * **A card whose own day the pass has no answer about is left standing**, which
 * is `theCardsDayWasAnswered`, and it is the same rule the withdrawal holds one
 * door along: silence is never grounds for taking back something the gardener
 * was already told. It bites here through the frost walk's own shape. A card
 * about a night the models have since gone quiet about raises no candidate for
 * that night, but the walk goes on and the night after it, still answered and
 * still frosty, does raise one; the two pair as the same job, because a frost
 * card's subject is the container, so this read the warning as stale and
 * replaced it. The gardener lost their warning about the unanswered night and
 * were handed one about the night after it, which is the later of the two and
 * the wrong one to be holding on the night the plants are lost.
 *
 * @param space - The space both the tasks and the candidates belong to.
 * @param openTasks - Every task still released in the space.
 * @param candidates - What the generator proposes today, before validation.
 * @param forecast - The forecast those candidates were generated against.
 * @returns The tasks to retire, so the fresh candidate is no longer a duplicate.
 */
export function supersededWeatherTasks(
  space: GardenSpace,
  openTasks: readonly Task[],
  candidates: readonly TaskCandidate[],
  forecast: ForecastReading,
): readonly Task[] {
  return openTasks.filter((task) => {
    const family = familyOf(task.template_id);
    if (!SUPERSEDING_FAMILIES.has(family)) return false;
    if (!theCardsDayWasAnswered(task, forecast)) return false;
    const proposed = proposalFor(space, task, candidates);
    return proposed !== undefined && !namesTheSameEvent(task, proposed);
  });
}

/**
 * Today's candidates that replace a card the gardener already holds.
 *
 * The other side of `supersededWeatherTasks`, off the same pairing, so what the
 * validator exempts and what the writer retires cannot come apart. A candidate
 * here is not new work competing for the gardener's week: it says the same job
 * over again with the night or the band corrected, and the card it corrects is
 * already on their screen.
 *
 * @param space - The space both the tasks and the candidates belong to.
 * @param superseded - The open tasks this pass is replacing.
 * @param candidates - What the generator proposed today.
 * @returns The candidates that stand in for one of those tasks.
 */
export function supersessionReplacements(
  space: GardenSpace,
  superseded: readonly Task[],
  candidates: readonly TaskCandidate[],
): ReadonlySet<TaskCandidate> {
  const replacements = new Set<TaskCandidate>();
  for (const task of superseded) {
    const proposed = proposalFor(space, task, candidates);
    if (proposed !== undefined) replacements.add(proposed);
  }
  return replacements;
}

/**
 * The supersessions whose replacement really did come out.
 *
 * The gardener must never hold two cards about one event, and never fewer than
 * one. `supersededWeatherTasks` answers the first half by naming what to retire;
 * this answers the second, and it is what both writers file against. A
 * replacement can still fail to land after the judgement was made, because the
 * validator has other reasons to refuse a candidate and a promotion can fail on
 * its own account, and the honest answer there is to keep the stale card and
 * file nothing: a card naming the wrong night is worth more than no card at all
 * on the night the plants die, and the same is true of a spell.
 *
 * @param space - The space both the tasks and the released jobs belong to.
 * @param superseded - The open tasks this pass proposed to retire.
 * @param released - The candidates that actually came out.
 * @returns The tasks whose replacement is on the gardener's screen.
 */
export function supersessionsHonoured(
  space: GardenSpace,
  superseded: readonly Task[],
  released: readonly JobIdentity[],
): readonly Task[] {
  return superseded.filter((task) => released.some((job) => isTheSameJob(space, job, task)));
}
