/**
 * One row of the design system's `table.data`, and the runs an answer is made of.
 *
 * The shape lives here rather than beside either of its producers because both
 * of them write it and one component draws it: `day/detail.ts` reads the figures
 * out of a task's justification, `removal/ask.ts` counts what an act would take
 * with it, and `ui/figures-table.tsx` is the only thing that draws either of
 * them.
 *
 * There were four of them and there are two. The place screen's two frost bands
 * went on 3 September 2026 and setting up's read-back went on 5 September 2026,
 * each on the captain's playtest of its own day.
 *
 * The read-back had a second drawing of the same table until 2026-08-22, and it
 * had one because the row modelled an answer as a single figure with an optional
 * qualifier after it, which cannot state `1.5 m` **by** `1 m`. The runs below
 * are what that copy carried and what this one took, so the table's own
 * furniture and the two questions still open about its treatment are in one file
 * rather than in each of its producers.
 */

/**
 * One run of a row's answer: a figure, or the words standing around it.
 *
 * The answer is runs and not one string because the card marks the measurements
 * out of the words beside them: `scenario-four-questions.html` draws `1.5 m`
 * **by** `1 m`, which sets both lengths apart and leaves the joiner alone, and
 * `1.5 m²` **each**, which sets the area apart and leaves the word after it. The
 * task detail view is what writes a row of that shape today, as the figure and
 * whatever the record qualifies it with. A value assembled into one string
 * before it reaches a `Text` cannot say any of that.
 */
export interface AnswerRun {
  readonly text: string;
  /** True where the run is a measurement, which is what the row marks out. */
  readonly measured: boolean;
}

/** One line of the table: what is being stated, and the answer in its runs. */
export interface TableFigure {
  /**
   * The left cell, in the gardener's own words.
   *
   * A question on the task detail view ("How deep"), and what an act would take
   * with it on the confirmation that takes something out ("Jobs still planned").
   * One column and more than one reading, so it is named for the column the
   * design system gives it rather than for either of them.
   */
  readonly name: string;
  /** The right cell: the figures, and whatever words stand around them. */
  readonly answer: readonly AnswerRun[];
}

/**
 * A measurement, which the row marks out.
 *
 * @param text - The figure, in the gardener's own units, with its unit on it.
 * @returns The run.
 */
export function measured(text: string): AnswerRun {
  return { text, measured: true };
}

/**
 * The words around one, which it does not.
 *
 * @param text - The words, with whatever spacing or punctuation joins them on.
 * @returns The run.
 */
export function words(text: string): AnswerRun {
  return { text, measured: false };
}
