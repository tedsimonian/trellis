import type { Task } from '@trellis/domain';

/**
 * The scripted gardener.
 *
 * Plan section 12.4 asks for user behaviour to be scripted rather than assumed,
 * with named profiles, because the interesting question about a season is not
 * "is this task correct" but "is this the right number of these tasks across a
 * spring", and that answer depends entirely on what the gardener does with
 * them. A run where everything is completed and a run where nothing is tells
 * you two different things about the same rules.
 *
 * Every decision here is deterministic. A simulator whose answer moves between
 * runs cannot be used to judge a change to a rule, so nothing draws from a
 * global random source: each decision is a hash of the run's seed and the
 * task's own identifier, which means it is stable whatever order the days are
 * walked in and reproducible from the seed alone.
 */

/** The profiles the plan names, and the greenhouse pair it adds to them. */
export const BEHAVIOUR_NAMES = [
  'diligent',
  'realistic',
  'absent',
  'reports_readings',
  'never_reports',
] as const;

export type BehaviourName = (typeof BEHAVIOUR_NAMES)[number];

/**
 * The share of tasks the realistic gardener gets round to.
 *
 * Plan section 12.4 states it: "completes about 70 percent, ignores watering at
 * weekends". Both halves are the profile, and neither is a measurement of a
 * real person, because no real person has used this product yet. They are a
 * stated shape to reason against, and the day real completion data exists this
 * number is the one to replace.
 */
const REALISTIC_COMPLETION_SHARE = 0.7;

/** The FNV-1a 32-bit offset basis, from the reference definition of the hash. */
const FNV_OFFSET_BASIS = 2_166_136_261;

/** The FNV-1a 32-bit prime, from the same definition. */
const FNV_PRIME = 16_777_619;

/** Two to the thirty-second, for turning the hash into a share between 0 and 1. */
const UINT32_RANGE = 4_294_967_296;

/**
 * A stable share between 0 and 1 for a seed and a key.
 *
 * FNV-1a because it is four lines, has no state, and its avalanche behaviour is
 * more than good enough to split a task list into a seventy-thirty. Nothing
 * cryptographic depends on it.
 *
 * @param seed - The run's seed, which the report prints so a run can be repeated.
 * @param key - What is being decided about, which is a task identifier.
 * @returns A share in the range 0 to 1.
 */
export function shareFor(seed: string, key: string): number {
  let hash = FNV_OFFSET_BASIS;
  for (const character of `${seed}:${key}`) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, FNV_PRIME);
  }
  return (hash >>> 0) / UINT32_RANGE;
}

/** Saturday and Sunday, as `Date.getUTCDay` numbers them. */
const WEEKEND_DAYS: ReadonlySet<number> = new Set([0, 6]);

/** True when the date falls at a weekend, which is when the watering slips. */
export function isWeekend(date: Date): boolean {
  return WEEKEND_DAYS.has(date.getUTCDay());
}

/**
 * How a profile answers the greenhouse reading request, where it has a view.
 *
 * Plan section 12.4 adds this pair "because section 6's whole design branches on
 * whether the user answers the `greenhouse.read` task, and the difference
 * between those two runs is the honest measure of how much the feature degrades
 * without a reading".
 *
 * What the two runs differ in is the answer rate on that family, and not the
 * readings the space carries: storing a reading needs an interior temperature,
 * the simulator has no honest source for one, and inventing it is the thing
 * this whole product refuses to do. So the measure is how many of these
 * requests go unanswered, which is the part that can be counted truthfully.
 */
const READING_ANSWER_BY_PROFILE: Partial<Readonly<Record<BehaviourName, boolean>>> = {
  reports_readings: true,
  never_reports: false,
};

/** True when this profile answers everything it is ever asked. */
function alwaysAnswers(name: BehaviourName): boolean {
  return name === 'diligent';
}

/** True when this profile answers nothing at all. */
function neverAnswers(name: BehaviourName): boolean {
  return name === 'absent';
}

/**
 * Whether this gardener ever gets round to this task.
 *
 * @param name - The profile in force.
 * @param seed - The run's seed.
 * @param task - The task being decided about.
 * @returns True when they will do it on some day of its window.
 */
export function willDo(name: BehaviourName, seed: string, task: Task): boolean {
  if (alwaysAnswers(name)) return true;
  if (neverAnswers(name)) return false;
  const reading = READING_ANSWER_BY_PROFILE[name];
  if (reading !== undefined && task.template_id.startsWith('greenhouse.read')) return reading;
  return shareFor(seed, task.id) < REALISTIC_COMPLETION_SHARE;
}

/**
 * Which day of a task's window they do it on, counted from the first.
 *
 * The diligent gardener does everything the day it appears. Everybody else
 * spreads across the window, which is what puts real traffic through the late
 * paths: a job done on the last day of its window is a different event from one
 * done on the first, and only one of them tests that the window held.
 *
 * @param name - The profile in force.
 * @param seed - The run's seed.
 * @param task - The task being decided about.
 * @param windowDays - How many whole days the window spans, at least one.
 * @returns The offset in days from the day the task was released.
 */
export function dayOffset(
  name: BehaviourName,
  seed: string,
  task: Task,
  windowDays: number,
): number {
  if (alwaysAnswers(name)) return 0;
  return Math.floor(shareFor(seed, `when:${task.id}`) * Math.max(1, windowDays));
}

/**
 * True when this profile lets a watering job slip because it is the weekend.
 *
 * The second half of the realistic profile, and it is the half that produces
 * the interesting failure: a watering cadence tuned against a gardener who is
 * there every day looks fine until two days a week go missing from it.
 *
 * @param name - The profile in force.
 * @param task - The task being decided about.
 * @param date - The day they would otherwise have done it.
 * @returns True when the job is skipped for the weekend.
 */
export function skipsForTheWeekend(name: BehaviourName, task: Task, date: Date): boolean {
  if (alwaysAnswers(name) || neverAnswers(name)) return false;
  return task.template_id.startsWith('water.') && isWeekend(date);
}
