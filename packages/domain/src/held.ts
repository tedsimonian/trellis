/**
 * The closed vocabulary of held reasons: what a rule may tell a gardener about
 * a job it decided not to raise.
 *
 * **The engine writes a held reason for every rule that declines, and until now
 * every one of them went to a terminal and nowhere else.** A sweep of every
 * committed fixture at all three weekly bands counted 17,881 held entries in at
 * least 102 distinct sentence shapes across 13 task families, and that is a
 * floor. Those sentences were written for a log: they carry no copy cap, no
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
 *   which `scenario-quiet-day.html` calls "the whole load-bearing sentence" and
 *   draws as "Monday's rain covered the watering".
 * - `watered_recently` is the other reason a watering job is not asked for, and
 *   the design system has published no sentence for it. It is carried and never
 *   drawn, because it is what stops the rain sentence overclaiming: the rain
 *   half may only be said on a day where rain is the whole of why the watering
 *   was not asked for. See `apps/app/src/day/held.ts`.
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
 * would put a length through the unit layer on a sentence the design system
 * draws with no figure in it at all: the card's own specimen is "Monday's rain
 * covered the watering". The horizon is a count of days, which is not a unit
 * setting, and it is what makes the sentence say when.
 */
export interface RainCoversWateringReason {
  readonly kind: 'rain_covers_watering';
  /** How many days ahead the rain was counted over, which is the stage's own cadence. */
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
