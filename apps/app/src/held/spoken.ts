import type { HeldReasonKind, RainCoversWateringReason, SowingOpensReason } from '@trellis/domain';

import { dayAndMonth } from '../day/calendar';
import { countWord } from '../day/copy';
import { notSownUntilLine } from '../onboarding/copy';

/**
 * What the app says out loud about a job the engine decided not to raise, one
 * entry per kind in the closed vocabulary.
 *
 * **This is the only place a held reason becomes words**, so the gate over it is
 * a gate over every held sentence the product can say. `spoken.test.ts` walks
 * `HELD_REASON_KINDS` through this table and holds each entry to the design
 * system's own card-body cap, the folk-measure vocabulary, the hardcoded-unit
 * vocabulary and the three words the voice rules ban, at the longest thing a
 * gardener reads rather than at one example of it. Until 22 August 2026 a held
 * reason was a line in a terminal and passed no gate at all; the moment one
 * reaches a phone that stops being fine.
 *
 * **An entry is words rather than a sentence, because the design system draws
 * these two facts in two shapes.** `sowing_opens` is drawn on its own under a
 * chip, so it is a whole sentence. `rain_covers_watering` is drawn as the first
 * half of a two-half sentence, so it is a lowercase clause with no stop, and
 * `restReasonLine` in `../day/copy.ts` is the one place halves are joined and
 * the opening one is capitalised. So the gate measures the rain clause inside
 * the joined line, because that is what a gardener actually reads.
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
 * Every entry here that names a day names it as a day and a month, so the
 * longest rendering is the longest month with the widest day number in front of
 * it. Exported because the gate measures against it and a second copy of the
 * word would let the two drift.
 */
export const LONGEST_DAY_AND_MONTH = '30 September';

/**
 * The horizon at which the rain clause names the day instead of counting it.
 *
 * One, because `waterFacts` slices the forecast from the day being planned, so a
 * one-day horizon is that day and nothing else. "In the next one days" is not
 * English and "in the next one day" is not what anybody says, and `day/copy.ts`,
 * which is where `countWord` spells the other figures, already names the day at
 * the small end: `daysLeftSentence` writes today and tomorrow rather than nought
 * and one. Exactly one curated stage asks for it, sweetcorn at harvest.
 */
const RAIN_HORIZON_IS_TODAY = 1;

/** The rain clause at that horizon, which names the day rather than counting it. */
const RAIN_COVERS_WATERING_TODAY = 'rain today covers the watering';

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
   * The first half of the quiet day's rest reason, in the future tense.
   *
   * A clause rather than a sentence, because the design system draws this as
   * half of one: "Monday's rain covered the watering, and nothing has a window
   * closing this week". `restReasonLine` in `../day/copy.ts` is what joins it to
   * the other half and capitalises whichever half comes first, so this is the
   * one entry in the table that is not a whole sentence and the doc on that
   * function is where the joining lives.
   *
   * **The tense is the decision.** The card writes a measured rainfall, and the
   * engine holds a forecast: `waterFacts` sums the days ahead of the day being
   * planned, so the rain that stopped the watering has not fallen yet. The
   * captain settled it on 22 August 2026 in the engine's favour, because
   * skipping today's watering because rain is due is itself a forward-looking
   * decision, and firstmate is correcting the card rather than the app matching
   * it. The horizon is named for the same reason: without it a gardener cannot
   * tell a rainfall from a forecast, which is the whole ambiguity being removed.
   *
   * **The horizon comes from the fact and is never a figure written here.** It
   * is the span of calendar days the engine counted rain over, which is one to
   * seven across the whole curated catalogue, so `countWord` always spells it.
   * One day is named rather than counted, in the idiom `daysLeftSentence`
   * already uses at the small end of `day/copy.ts`: a span of one is the day
   * being planned and nothing after it, so the honest word for it is today.
   */
  rain_covers_watering: (reason: RainCoversWateringReason): string =>
    reason.forecast_days === RAIN_HORIZON_IS_TODAY
      ? RAIN_COVERS_WATERING_TODAY
      : `rain in the next ${countWord(reason.forecast_days)} days covers the watering`,

  /**
   * Nothing, by design rather than by gap.
   *
   * It is carried so that the rain half above cannot overclaim: "rain covers the
   * watering" is a claim about the watering, all of it, and a day where a can
   * covered part of it is not a day the rain did. `restReasonFor` in
   * `../day/day.ts` is what reads it, and it reads it as a veto rather than as
   * something to say. See `packages/domain/src/held.ts`.
   */
  watered_recently: null,
} satisfies HeldSentenceTable;
