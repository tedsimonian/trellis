/**
 * Where a capture spent its time.
 *
 * **Why this exists.** A capture that fails says the app never drew something,
 * and until 2026-08-12 that was the whole of what it said. Two very different
 * faults produce that sentence: a screen that really is slow, and a wait on a
 * signal that was never going to arrive. Telling them apart from the outside
 * cost a day, and the cure for that is not a longer deadline but a run that
 * reports what each stretch cost and what it was waiting on. So every capture
 * prints its own breakdown, whether it passed or failed.
 */

/** One named stretch of a capture, and what it cost. */
export interface Span {
  /** What the stretch was, in the words the report prints. */
  readonly label: string;
  /** How long it took, in milliseconds. */
  readonly milliseconds: number;
  /** What it found, where the stretch has something to say beyond its length. */
  readonly detail: string | null;
}

/** A capture's own stopwatch. */
export interface Trace {
  /**
   * Times one stretch of work and records it.
   *
   * @param label - What the stretch is.
   * @param work - The stretch.
   * @param describe - What to say about the result, beyond how long it took.
   * @returns Whatever the work returned.
   */
  measure: <T>(
    label: string,
    work: () => Promise<T>,
    describe?: (result: T) => string,
  ) => Promise<T>;
  /** Every stretch recorded so far, in the order it happened. */
  spans: () => readonly Span[];
  /** How long since the trace was started, in milliseconds. */
  elapsed: () => number;
}

/**
 * Starts a stopwatch.
 *
 * @returns The trace, with nothing recorded on it yet.
 */
export function startTrace(): Trace {
  const startedAt = Date.now();
  const recorded: Span[] = [];

  return {
    measure: async <T>(
      label: string,
      work: () => Promise<T>,
      describe?: (result: T) => string,
    ): Promise<T> => {
      const began = Date.now();
      try {
        const result = await work();
        recorded.push({
          label,
          milliseconds: Date.now() - began,
          detail: describe === undefined ? null : describe(result),
        });
        return result;
      } catch (failure) {
        // A stretch that threw is still a stretch that took time, and its length
        // is exactly the number a reader needs to see beside the failure.
        recorded.push({ label, milliseconds: Date.now() - began, detail: 'failed' });
        throw failure;
      }
    },
    spans: () => recorded,
    elapsed: () => Date.now() - startedAt,
  };
}

/** Milliseconds in a second, for the one place this report divides by it. */
const MS_PER_SECOND = 1000;

/**
 * How many decimal places a duration is printed to.
 *
 * One. Tenths of a second are the resolution at which these numbers differ from
 * each other, and a second place would only make the line harder to scan.
 */
const SECONDS_DECIMALS = 1;

/**
 * A duration, in the seconds this report is read in.
 *
 * @param milliseconds - The duration.
 * @returns It, as seconds.
 */
export function formatDuration(milliseconds: number): string {
  return `${(milliseconds / MS_PER_SECOND).toFixed(SECONDS_DECIMALS)}s`;
}

/**
 * A capture's breakdown, on one line.
 *
 * @param spans - Every stretch, in the order it happened.
 * @returns The stretches, separated so that one capture is one line.
 */
export function formatSpans(spans: readonly Span[]): string {
  return spans
    .map((span) => {
      const cost = `${span.label} ${formatDuration(span.milliseconds)}`;
      return span.detail === null || span.detail.length === 0 ? cost : `${cost} (${span.detail})`;
    })
    .join(' · ');
}

/**
 * A count and the thing it counts, in the plural the sentence needs.
 *
 * The plural is a parameter with a default rather than a rule, because English
 * does not have one: a press becomes presses and a look becomes looks, and a
 * harness that guessed would print "3 stale presss" in the message somebody
 * reads at the worst moment of their day.
 *
 * @param count - How many.
 * @param thing - What they are, singular.
 * @param things - What they are, plural. Defaults to the thing with an s.
 * @returns The count and the word, in the number the count calls for.
 */
export function countOf(count: number, thing: string, things = `${thing}s`): string {
  return `${String(count)} ${count === 1 ? thing : things}`;
}
