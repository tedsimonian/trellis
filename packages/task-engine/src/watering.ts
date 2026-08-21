import { watersThePlant, withWatering, type Planting, type TaskFamily } from '@trellis/domain';

/**
 * The plant getting water, which is the fact both watering rules read.
 *
 * `waterOutdoorHold` holds a card back while the plant was watered fewer days
 * ago than the stage's own `task_cadence_days`, and `ruleWaterGreenhouse` does
 * the same under glass. Both read `planting.last_watered_on`, and until
 * 21 August 2026 nothing in the product wrote it: the season simulator's
 * scripted gardener never wrote it and the phone's five bridges never wrote it,
 * so the hold could only ever fire off a fixture's opening value and never off
 * anything a gardener did.
 *
 * What that cost is measured rather than estimated. A bush bean walked alone
 * outdoors with every card answered Done was handed 58 watering cards between
 * 15 April and 31 August, 24 of them on the morning after one was answered, on a
 * record that asks for water every three days. An aubergine under glass over the
 * whole recording was handed 214. It is catalogue-wide rather than one crop's
 * data: of the 204 stages across the forty curated crops that state a cadence at
 * all, exactly one states a single day.
 *
 * This is the engine's own move beside the rules that raised the cards, for the
 * reason `plantingAfterOneTimeJob` and `plantingAfterHardeningDay` are: the
 * scripted gardener in the season simulator and the real one on the phone have
 * to mean the same thing by watering a plant, and two spellings of that would be
 * two different gardens.
 *
 * Which families count is `WATERS_THE_PLANT_BY_FAMILY` in the domain, read here
 * and by `season/watered.ts` in the app, so a fourth watering family cannot be
 * given a rule and a template and then be forgotten by one of the two.
 */

/**
 * The plant, with the day a finished watering job says it was watered.
 *
 * A job of any other family hands the same plant back untouched, so a caller can
 * fold every answer through this without asking first, exactly as it can through
 * `plantingAfterOneTimeJob`.
 *
 * The day is the gardener's own answer and never the day they gave it. A card
 * answered late is asked which day the work happened on, and that is the day the
 * cadence has to be counted from: reading the day of the answer would make a
 * Thursday confession about Tuesday's watering hold Friday's card back. That is
 * the day `plantings.last_watered_on` holds, so the same day comes back on the
 * next handset.
 *
 * @param planting - The plant as it stands.
 * @param family - The family of the job that was answered.
 * @param on - The day the gardener says they watered, as a calendar date.
 * @returns The plant, with the day written where the job was a watering.
 */
export function plantingAfterWatering(
  planting: Planting,
  family: TaskFamily,
  on: string,
): Planting {
  if (!watersThePlant(family)) return planting;
  return withWatering(planting, on);
}

/**
 * The day the water last went over a group of plants, or null where nobody has
 * said.
 *
 * Read across the whole group rather than off one plant, because the water is
 * one soaking of one bed and `JOB_SUBJECT_BY_FAMILY` says so. That is also what
 * lets the answer be written to the one plant the card named: a batch sown into
 * the same bed a week later reads the bed's own last watering without anything
 * having had to reach forward and write to it.
 *
 * The latest day rather than the earliest, because the question the hold asks is
 * how long it has been. The exact twin of `shadeStandingUntil` beside it, which
 * takes the furthest day for the same reason one field along.
 *
 * @param plantings - Every plant of one crop in one container.
 * @returns The most recent day any of them was watered, or null.
 */
export function lastWateredAcross(plantings: readonly Planting[]): string | null {
  let latest: string | null = null;
  for (const planting of plantings) {
    const on = planting.last_watered_on;
    if (on !== undefined && (latest === null || on > latest)) latest = on;
  }
  return latest;
}
