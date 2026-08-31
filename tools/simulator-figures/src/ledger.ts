import type { TaskFamily } from '@trellis/domain';

/**
 * One run's figures, flattened onto string keys.
 *
 * A flat map rather than a nested report, because every reader of this wants
 * the same two things and a nesting would make both harder: a person diffing
 * two committed readings wants one line per figure, and the drift report wants
 * to name a moved figure and look its citations up. The key is what a citation
 * is hung off, so it is also what a person greps for.
 *
 * The keys are the report's own vocabulary and nothing here invents one:
 * `released` and `held` are the two counted blocks, a family suffix is a row of
 * either, and `outcome:` is the ledger's four resolutions plus what was still
 * open when the run ended. See `reportLines` in `@trellis/simulate-season`.
 */
export type FigureKey = string;

/** The whole of one run, keyed by figure. */
export type Ledger = Readonly<Record<FigureKey, number>>;

/** How many days the run walked. */
export const DAYS: FigureKey = 'days';

/** Every task the run released, which is the report's own headline. */
export const RELEASED: FigureKey = 'released';

/** Every candidate the generator produced, released or not. */
export const CANDIDATES: FigureKey = 'candidates';

/** Every candidate the validator refused. */
export const REJECTED: FigureKey = 'rejected';

/** Every candidate a rule declined to raise. */
export const HELD: FigureKey = 'held';

/** The key for one family's share of the released block. */
export function releasedIn(family: TaskFamily): FigureKey {
  return `${RELEASED}:${family}`;
}

/** The key for one family's share of the held block. */
export function heldIn(family: TaskFamily): FigureKey {
  return `${HELD}:${family}`;
}

/** The key for one family's share of the refused block. */
export function rejectedIn(family: TaskFamily): FigureKey {
  return `${REJECTED}:${family}`;
}

/**
 * The key for one outcome of the ledger.
 *
 * `completed`, `expired`, `superseded` and `withdrawn` are the four the ledger
 * records, and `open` is a row of its own because a card whose window had not
 * shut when the run ended is not any of the four. An expiry carries a second
 * key per actor, because the whole reason plan section 5.10 counts expiries is
 * that an engine one and a gardener one mean opposite things.
 */
export function outcomeOf(outcome: string): FigureKey {
  return `outcome:${outcome}`;
}

/**
 * The key for one family's share of an outcome.
 *
 * Only the two outcomes a fresher pass reaches carry this, which are a
 * supersession and a withdrawal, because those are the two this repository
 * makes a per-family claim about: the heat family reaches a supersession on a
 * fixed recording and the frost family never does. A completion and an expiry
 * are the gardener's own answer and nothing states either per family, so
 * splitting them would be counting for its own sake.
 */
export function outcomeIn(outcome: string, family: TaskFamily): FigureKey {
  return `${outcomeOf(outcome)}:${family}`;
}
