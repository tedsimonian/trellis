import type { HeldReasonKind, SowingOpensReason } from '@trellis/domain';

import { dayAndMonth } from '../day/calendar';
import { notSownUntilLine } from '../onboarding/copy';

/**
 * What the app says out loud about a job the engine decided not to raise, one
 * entry per kind in the closed vocabulary.
 *
 * **This is the only place a held reason becomes a sentence**, so the gate over
 * it is a gate over every held sentence the product can say. `spoken.test.ts`
 * walks `HELD_REASON_KINDS` through this table and holds each sentence to the
 * design system's own card-body cap, the folk-measure vocabulary and the
 * hardcoded-unit vocabulary, at its longest possible rendering rather than at one
 * example of it. Until 22 August 2026 a held reason was a line in a terminal and
 * passed no gate at all; the moment one reaches a phone that stops being fine.
 *
 * **Silence is an entry too**, which is what `null` is for. A kind the design
 * system publishes no sentence for is written here as null with the reason
 * beside it, so the app's silence about it is a decision on the record rather
 * than an oversight, and adding words later means editing this table and meeting
 * its gate. See `packages/domain/src/held.ts` for how the vocabulary was closed
 * and what was left out of it.
 *
 * `satisfies` rather than a type annotation, so the keys are exactly the
 * vocabulary in both directions: a kind added to `@trellis/domain` without an
 * entry here fails to compile, and an entry here for a kind that does not exist
 * fails the same way.
 */

/**
 * The longest month name, for the gate rather than for a gardener.
 *
 * Every sentence here that names a day names it as a day and a month, so the
 * longest rendering is the longest month with the widest day number in front of
 * it. Exported because the gate measures against it and a second copy of the
 * word would let the two drift.
 */
export const LONGEST_DAY_AND_MONTH = '30 September';

/**
 * The shape the table below is held to: one entry per kind, and no entry for
 * anything else.
 *
 * Written as a named type, because `satisfies` against one is what produces both
 * halves of the check: a missing key is a missing property and an unknown key is
 * an excess one.
 */
type HeldSentenceTable = Readonly<Record<HeldReasonKind, unknown>>;

/** Each kind of held reason, and the words the app says about it. */
export const HELD_SENTENCE = {
  /**
   * The two dates the space screen states under a chip that says `to plant`.
   *
   * The crop shortlist's own sentence, word for word, because a gardener meeting
   * it at onboarding and again on their own bed is reading one fact twice rather
   * than two facts. See `garden/sowing-opens.ts`, which is the one surface that
   * draws it.
   */
  sowing_opens: (reason: SowingOpensReason): string =>
    notSownUntilLine(dayAndMonth(reason.opens_on), dayAndMonth(reason.last_sowing_on)),

  /**
   * Nothing, and this is the one gap in the vocabulary rather than a decision
   * against saying it.
   *
   * `scenario-quiet-day.html` publishes the sentence a rain hold would fill:
   * "Monday's rain covered the watering, and nothing has a window closing this
   * week", which it calls the whole load-bearing sentence and says is built from
   * "a measured rainfall". The engine's hold is not that fact. `waterFacts`
   * counts `forecast.days.slice(0, cadence)` from the day being planned, so the
   * rain it holds against is forecast rather than measured and lies ahead of the
   * gardener rather than behind them. Saying the published sentence off this
   * fact would tell somebody it had already rained on a day it had not, and
   * writing a forward-looking one here would be coining product copy on the most
   * common day in the product. So the app stays silent until the design system
   * publishes the sentence for the fact the engine actually holds.
   */
  rain_covers_watering: null,

  /**
   * Nothing, by design rather than by gap.
   *
   * It is carried so that the rain sentence above cannot overclaim once it
   * exists: a day where a can covered the watering is not a day the rain did.
   * See `packages/domain/src/held.ts`.
   */
  watered_recently: null,
} satisfies HeldSentenceTable;
