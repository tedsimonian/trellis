import type { Citation } from './arms.js';
import type { Ledger } from './ledger.js';

/**
 * One quoted season-simulator run, as the golden file records it.
 *
 * The shape is the arm's own declaration with the reading beside it, so the
 * committed file answers both questions a person arrives with: what does this
 * run produce today, and which sentence has to change when it stops producing
 * that.
 */

/** One figure of a run, what the prose claims about it, and what it reads. */
export interface RecordedFigure {
  /** The ledger key, from `./ledger.js`. */
  readonly figure: string;
  /** What the quoting sentences claim, in a few words. */
  readonly claim: string;
  /** What this run produced when the file was last generated. */
  readonly value: number;
  /** Every sentence that states it. */
  readonly quotedBy: readonly Citation[];
}

/** One run of the quoted set. */
export interface QuotedRun {
  readonly id: string;
  /**
   * The command a person types to reproduce this run.
   *
   * Written out rather than assembled by a reader, because a figure that has
   * moved is looked at by somebody who wants to see the whole report and not
   * only the one line the drift check named.
   */
  readonly command: string;
  /** Why the repository quotes this run at all. */
  readonly why: string;
  /** Where the run itself is described, as against one of its figures. */
  readonly describedBy: readonly Citation[];
  /** Every figure of this run some sentence states, with the reading. */
  readonly figures: readonly RecordedFigure[];
  /**
   * The whole reading, on every key the report counts.
   *
   * Wider than what the prose quotes, deliberately. A quoted total that has not
   * moved while the families under it have is a garden doing different work for
   * the same price, and the paragraphs this file guards are full of exactly that
   * claim; recording the total alone would let it pass. It is also what lets the
   * drift report say what else moved beside the figure it names, which is how a
   * reader attributes a change to a commit.
   */
  readonly ledger: Ledger;
}
