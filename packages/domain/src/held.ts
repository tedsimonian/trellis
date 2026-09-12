/**
 * The closed vocabulary of held reasons: what a rule may tell a gardener about
 * a job it decided not to raise.
 *
 * **The engine writes a held reason for every rule that declines, and until now
 * every one of them went to a terminal and nowhere else.** A sweep of every
 * committed fixture counted 17,881 held entries in at least 102 distinct
 * sentence shapes across 13 task families, and that is a floor.
 * `docs/held-reasons.md` is the whole accounting and the one place that reading
 * is written down, including which weekly bands it was taken over; this
 * docblock names no count of them, because it went stale here in silence the
 * first time the catalogue grew one.
 * Those sentences were written for a log: they carry no copy cap, no
 * folk-measure gate and no unit-token gate, one family is the product admitting
 * a curation hole, another is a fact about the product's own pacing, and a rule
 * added tomorrow adds a hundred and third shape nobody has read.
 *
 * So the wire does not carry the engine's sentence. It carries this instead: a
 * closed set of facts, each one a value with named figures and no prose in it,
 * attached at the moment a rule decides to hold. A hold with no entry here
 * carries nothing at all, which is the same rule the product already applies to
 * a crop field marked low confidence: silence rather than a sentence.
 *
 * **Three kinds, and the third is never said out loud.** Adding a fourth is a
 * deliberate act with a design card behind it, because every kind here is a
 * sentence the design system has already published:
 *
 * - `sowing_opens` is the two dates the crop shortlist already states on a row
 *   a gardener chooses from, which the captain settled on 20 August 2026.
 * - `rain_covers_watering` is the first half of the quiet day's rest reason,
 *   which `scenario-quiet-day.html` calls "the whole load-bearing sentence".
 * - `watered_recently` is the other reason a watering job is not asked for, and
 *   the design system has published no sentence for it. It is carried and never
 *   drawn, because it is what stops the rain half overclaiming: that half may
 *   only be said on a day where rain is the whole of why the watering was not
 *   asked for. `restReasonFor` in `apps/app/src/day/day.ts` is the reader.
 *
 * **The rain half is said in the future tense, and the card's past tense is the
 * half that is wrong.** The card's specimen is "Monday's rain covered the
 * watering", which is a measured rainfall, and the engine holds no such thing:
 * `waterFacts` sums the forecast from the day being planned, so the rain that
 * stopped the watering is still ahead of the gardener. Skipping today's watering
 * because rain is due is a forward-looking decision, and this pair is the two
 * directions of it: `rain_covers_watering` is the forecast ahead and
 * `watered_recently` is the can behind. The captain settled it on 22 August
 * 2026, and firstmate is correcting the card's wording to match rather than the
 * app matching the card.
 *
 * Every date here is a calendar day in `YYYY-MM-DD` form, in the garden's own
 * timezone, which is the form the rest of the wire already speaks and the form
 * a `tasks` row will arrive in.
 */

/**
 * Every kind of held reason the wire may carry.
 *
 * A list at run time as well as a type, which is the same shape the generated
 * enumerations and `GROUP_STATES` take and for the same reason: `Record<
 * HeldReasonKind, ...>` is what makes a fourth kind fail to compile, and this
 * list is what makes it fail a test even if somebody widens one of those
 * annotations to get past the compiler.
 */
export const HELD_REASON_KINDS = [
  'sowing_opens',
  'rain_covers_watering',
  'watered_recently',
] as const;

/** Which of the closed set of facts a rule held on. */
export type HeldReasonKind = (typeof HELD_REASON_KINDS)[number];

/**
 * A sowing this crop is still waiting for, and the last day one is taken at all.
 *
 * Both days, because a window a fortnight wide describes a season and a window
 * three days wide has its whole story in the second date. Cantaloupe and
 * watermelon in Minneapolis have three days, which is finding 3 of MVP
 * walkthrough 8 and the reason `notSownUntilLine` names both ends.
 *
 * Neither date is a promise that a sowing will be offered on it: the soil gate
 * can hold a sowing inside its own window. They are statements about when the
 * product will take a sowing at all.
 */
export interface SowingOpensReason {
  readonly kind: 'sowing_opens';
  /** The day the earliest sowing still ahead of this planting opens. */
  readonly opens_on: string;
  /** The last day a sowing of this crop is taken in this place this year. */
  readonly last_sowing_on: string;
}

/**
 * Rain in the forecast covers what this crop needs, so no watering is asked for.
 *
 * The horizon and not the depth. A rainfall is a measurement, so stating it
 * would put a length through the unit layer, and the horizon is a count of days,
 * which is not a unit setting. The horizon is also the half that makes the
 * sentence honest: the rain is forecast rather than fallen, so a sentence that
 * did not say when would leave a gardener unable to tell the two apart.
 */
export interface RainCoversWateringReason {
  readonly kind: 'rain_covers_watering';
  /**
   * How many calendar days the rain was counted over, counting from the day
   * being planned.
   *
   * A span of calendar days and never a count of rows, counted from the day
   * being planned to the furthest forecast row really counted inside the
   * cadence. It is `ForecastSpan.daysReached`, stated by `ForecastDays.spanning`
   * in `./forecast-reading.ts`. The two part where a day the source gave an
   * incomplete reading for is missing from the middle of the forecast: three
   * days of calendar come back as two rows, and the phone says this figure out
   * loud, so a count of rows would tell a gardener the rain arrives a day sooner
   * than the forecast says.
   *
   * It reaches the stage's own `task_cadence_days` where the forecast reaches
   * that far and stops at the forecast's own end where it does not, so naming
   * the cadence instead would name days the forecast never covered.
   *
   * At least one whenever this fact exists, because a hold needs the counted
   * rain to meet a need that is always above zero, and no curated record states
   * a water figure of zero.
   */
  readonly forecast_days: number;
}

/**
 * The last watering still covers this crop, so no watering is asked for.
 *
 * Carried and never drawn. It is the second of the two reasons a watering job
 * is not raised, and the day's rest reason reads it to know that the rain is not
 * the whole story. See the note at the head of this file.
 */
export interface WateredRecentlyReason {
  readonly kind: 'watered_recently';
  /** Whole days since the water last went over this crop in this container. */
  readonly days_ago: number;
  /** How often the stage this plant is at wants water, in days. */
  readonly cadence_days: number;
}

/** One fact from the closed set, as the wire carries it. */
export type HeldReason = SowingOpensReason | RainCoversWateringReason | WateredRecentlyReason;

/**
 * One held reason, against the planting it speaks for.
 *
 * A planting and never a space, because every kind in the closed set is a fact
 * about one plant. A rule that reasons over a whole space, such as venting a
 * greenhouse, has no entry in this vocabulary and therefore nothing to carry.
 */
export interface HeldNote {
  readonly planting_id: string;
  readonly reason: HeldReason;
}
