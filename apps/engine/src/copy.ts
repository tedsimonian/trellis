/**
 * The diary lines the engine files in its own voice.
 *
 * Everything else a gardener reads comes from a task template, which is written
 * once per template, held to the design system's caps and rendered in the
 * gardener's own units. These two have no template because they are not about a
 * job: one says a job stopped being worth doing and the other says we assumed a
 * job did not happen.
 *
 * The shapes are plan section 4.5's own, which states the engine's diary voice
 * as first person plural with the reason attached, and marks an assumption as
 * an assumption with an invitation to correct it. That third row of its table
 * is the one the typed actor exists for: "we cancelled" is a fact and "we
 * assumed" is not, and a diary that wrote them the same way would be a log.
 *
 * Each is a pair, because `diary_entries` carries a headline and a body and the
 * design system's diary draws both: a date in the margin, a sentence in the
 * serif, and the note under it. `set_task_status` refuses a cancellation or an
 * engine expiry with only one of the two, because nothing else says why.
 *
 * No figure appears in any of them, so none needs the unit conversion layer. A
 * sentence here that wanted one would belong in a template instead.
 *
 * **All three quote the job's own stored headline, and that is the boundary
 * rather than an oversight.** Everything the engine *says* to a gardener is
 * written again from the task's figures at the moment it says it, which is
 * `retell` in `@trellis/task-engine`, because a sentence frozen at promotion
 * can be stale about a unit setting or about a template corrected since. A
 * diary entry is the other kind of thing: it is a record of what was said, on
 * the day it was said, so it quotes the words that were on the card rather than
 * the words the catalogue would write for that card today. Retelling here would
 * put sentences the gardener never read into their own past.
 *
 * That is only safe because a headline carries no figure. No template in the
 * catalogue declares a measurement slot in its `headline` or its
 * `diary_headline`, so the one thing a retelling would correct about a quoted
 * headline cannot arise;
 * `packages/task-engine/src/a-quoted-headline-carries-no-figure.test.ts` is what
 * fails the day one does, and it names these three functions.
 */

/** One entry, as the two lines the diary draws. */
export interface DiaryLines {
  /** The serif line, which names what happened. */
  readonly headline: string;
  /** The line under it, which says why. */
  readonly note: string;
}

/**
 * What the diary says when the engine cancelled a job whose reason went away.
 *
 * **The second argument is `Cancellation.said` and never `Cancellation.detail`.**
 * Those are two sentences for two audiences, and the whole reason they were
 * split on 12 September 2026 is that the generator's own words were landing in
 * an append-only book: they name national models, cells, dates and this engine's
 * own machinery, and a gardener reading why their frost card went was being told
 * where this product gets its information. `detail` goes to the event log, which
 * is where a person debugging a retirement reads it.
 *
 * @param headline - The job's own headline, quoted so the entry names what went.
 * @param said - Why, in the gardener's own sentence and never the generator's.
 * @returns The two lines.
 */
export function cancelledLines(headline: string, said: string): DiaryLines {
  return { headline: `We cancelled "${headline}"`, note: `${said}.` };
}

/**
 * What the diary says when a sharper warning replaced one already on the card.
 *
 * A supersession is not a cancellation, and the book must not say it is. The
 * job still has to be done: the forecast moved the night or hardened the band,
 * the card could not be reworded because a task is immutable, so it was retired
 * and restated. Both halves are load bearing. The entry says the warning was
 * replaced rather than that the work was cancelled, and it says outright that
 * the plants still need covering, because a gardener who reads the book on a
 * frost night must not come away thinking they are off the hook.
 *
 * Filing nothing would be better still and the schema will not allow it:
 * `set_task_status` refuses a cancellation without both lines, on `0015`'s own
 * argument that a cancelled task must not silently vanish, and a migration to
 * carve out an exception reaches a hosted project only when somebody remembers
 * to run one. So the entry is written and made honest instead.
 *
 * @param headline - The job's own headline, quoted so the entry names what went.
 * @returns The two lines.
 */
export function supersededLines(headline: string): DiaryLines {
  return {
    headline: `We replaced "${headline}"`,
    note: 'The forecast moved, so a newer warning stands in its place. The plants still need covering.',
  };
}

/**
 * What the diary says when a window closed and nobody answered.
 *
 * Marked as an assumption and inviting a correction, because the gardener's own
 * word is the source of truth and this is the engine guessing in its absence.
 *
 * @param headline - The job's own headline.
 * @returns The two lines.
 */
export function assumedNotDoneLines(headline: string): DiaryLines {
  return {
    headline: `We assumed "${headline}" did not happen`,
    note: 'The window closed with no answer. Tell us if we got that wrong.',
  };
}
