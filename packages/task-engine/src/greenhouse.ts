import {
  GREENHOUSE_SUNNY_DAY_FRACTION,
  UNREAD_GREENHOUSE_MINIMUM_RISE_C,
  VENTED_GREENHOUSE_MINIMUM_RISE_C,
  WINDOW_BOUNDS_BY_FAMILY,
  type ForecastDay,
  type GardenSpace,
  type GreenhouseProfile,
  type GreenhouseReading,
} from '@trellis/domain';
import type { CropRecord, GreenhouseTarget } from '@trellis/crop-schema/pure';

/**
 * What the engine may conclude about the inside of a greenhouse, and what it
 * may not.
 *
 * Every function here answers a question from outdoor numbers and curated crop
 * fields alone. Not one of them returns an interior temperature, an interior
 * humidity or an interior light level, because the app has no way to know one
 * and plan section 6.1 says so outright. Where a number is genuinely needed and
 * genuinely unavailable, the answer is to ask for it, which is what the
 * `greenhouse.read` family is for.
 *
 * The honest phrasing rules in plan section 6.5 are held up in two places and
 * this is the first of them: nothing in this module produces a claim about the
 * inside. `greenhouse-phrasing.test.ts` is the second, over the template
 * catalogue, because a rule that reasons honestly can still be wired to a
 * sentence that does not.
 */

/** Milliseconds in one hour, for measuring how old a reading is. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/**
 * The thermometers a reading can actually be asked for.
 *
 * `none` is absent because there is nothing to read, and asking anyway is the
 * nag plan section 6.5 refuses. `connected_sensor` is absent because a sensor
 * reports on its own: it is a source of readings rather than a person to ask,
 * and it is declared and unused until sensors land.
 */
const READABLE_THERMOMETERS: ReadonlySet<GreenhouseProfile['thermometer']> = new Set([
  'min_max_thermometer',
  'digital_hygrometer',
]);

/**
 * How old a reading may be before the engine asks for a fresh one, in hours.
 *
 * Read off the family's own window rather than restated, because the two are
 * the same fact: `greenhouse.read`'s window is exactly as long as a reading
 * stays useful, which is what the window table already says it is. Two copies
 * of that number would drift.
 */
const READING_STALE_HOURS = WINDOW_BOUNDS_BY_FAMILY['greenhouse.read'].minHours;

/**
 * The greenhouse profile of a space, or null when it has none.
 *
 * A non-greenhouse space never has one, and the garden schema refuses a
 * greenhouse space that lacks one, so a null here means "not a greenhouse"
 * rather than "a greenhouse we know nothing about".
 *
 * @param space - The garden space being generated for.
 * @returns The profile, or null.
 */
export function greenhouseProfileOf(space: GardenSpace): GreenhouseProfile | null {
  if (space.exposure !== 'greenhouse') return null;
  return space.greenhouse ?? null;
}

/**
 * The smallest rise over outdoor air this structure is assumed to reach under
 * sun, in degrees Celsius.
 *
 * Never a claim about what the inside will be. It is the least the product is
 * willing to assume before it speaks, and both figures are the two ends of one
 * published band; see the constants for the citation. Which end applies is
 * decided by whether anybody can correct the engine afterwards: with a
 * thermometer the gardener can, so the engine takes the cautious end and speaks
 * later, and with nothing to read it takes the other end and speaks earlier,
 * which is plan section 6.5's "runs conservatively" as a number.
 *
 * @param profile - What the gardener told us about their greenhouse.
 * @returns The assumed minimum rise in degrees Celsius.
 */
export function assumedRiseC(profile: GreenhouseProfile): number {
  return profile.thermometer === 'none'
    ? UNREAD_GREENHOUSE_MINIMUM_RISE_C
    : VENTED_GREENHOUSE_MINIMUM_RISE_C;
}

/**
 * Which condition template a space's own instrument earns it.
 *
 * One sentence apart, and the sentence is plan section 6.5's "say what the app
 * is doing instead" rather than the once-per-space equipment recommendation,
 * which the generator has no history to place.
 *
 * @param profile - What the gardener told us about their greenhouse.
 * @returns The template identifier.
 */
export function conditionTemplateFor(profile: GreenhouseProfile): string {
  return profile.thermometer === 'none'
    ? 'greenhouse.condition.hold_band_unread'
    : 'greenhouse.condition.hold_band';
}

/** A crop in this space and the ceiling its current stage cannot be held above. */
export interface VentCeiling {
  readonly crop: CropRecord;
  readonly target: GreenhouseTarget;
}

/**
 * The plant that will suffer first, of everything growing in the house.
 *
 * One task about one set of vents, so it has to speak for the crop with the
 * lowest ceiling: opening for that one opens for all of them, and opening for
 * the most tolerant one would cook the rest. Ties go to the first in generation
 * order, which is stable because the planting order is.
 *
 * @param candidates - Every crop in the space with a target at its own stage.
 * @returns The lowest-ceilinged one, or null when the house holds none.
 */
export function firstToSuffer(candidates: readonly VentCeiling[]): VentCeiling | null {
  let lowest: VentCeiling | null = null;
  for (const candidate of candidates) {
    const ceiling = candidate.target.ventilation_trigger_temp_c;
    if (lowest === null || ceiling < lowest.target.ventilation_trigger_temp_c) lowest = candidate;
  }
  return lowest;
}

/**
 * Whether the day carries enough sun to drive an excursion.
 *
 * Three answers rather than two, because "the source said nothing" and "the
 * source said it will be dull" are different facts. A missing measurement makes
 * the rule hold and say why; a dull day makes it stay quiet, which is correct
 * and needs no explanation.
 *
 * @param day - The forecast day being considered.
 * @returns `unknown` where sunshine was not published, else `bright` or `dull`.
 */
export function brightness(day: ForecastDay): 'unknown' | 'bright' | 'dull' {
  if (day.sunshine_fraction === null) return 'unknown';
  return day.sunshine_fraction >= GREENHOUSE_SUNNY_DAY_FRACTION ? 'bright' : 'dull';
}

/**
 * Whether the outdoor maximum, plus the least rise assumed for this structure,
 * reaches the ceiling the crop record states.
 *
 * The whole ventilation trigger, and it never asserts an interior figure: it
 * asks whether a lower bound on the inside has already passed a curated number.
 *
 * @param outdoorMaxC - The forecast maximum outside, in degrees Celsius.
 * @param riseC - The least rise this structure is assumed to reach under sun.
 * @param ceilingC - The crop's own curated ventilation trigger.
 * @returns True when the house should be opened today.
 */
export function reachesCeiling(outdoorMaxC: number, riseC: number, ceilingC: number): boolean {
  return outdoorMaxC + riseC >= ceilingC;
}

/**
 * Whether this space has an instrument a person can be asked to read.
 *
 * @param profile - What the gardener told us about their greenhouse.
 * @returns True when asking for a reading is a fair question.
 */
export function hasReadableThermometer(profile: GreenhouseProfile): boolean {
  return READABLE_THERMOMETERS.has(profile.thermometer);
}

/**
 * How many hours old the most recent reading is, or null when there is none.
 *
 * @param readings - Every reading the space carries, in any order.
 * @param at - The instant the pass is running at.
 * @returns The age of the newest reading in hours, or null when none exists.
 */
export function readingAgeHours(readings: readonly GreenhouseReading[], at: Date): number | null {
  let newest: number | null = null;
  for (const reading of readings) {
    const observed = new Date(reading.observed_at).getTime();
    if (Number.isNaN(observed)) continue;
    if (newest === null || observed > newest) newest = observed;
  }
  if (newest === null) return null;
  return (at.getTime() - newest) / MILLISECONDS_PER_HOUR;
}

/**
 * Whether the space is due to be asked for a reading.
 *
 * A house that has never been read is due, because the whole point of the
 * family is the first number. After that it is due once the last one has aged
 * past the window that number stays useful for.
 *
 * @param readings - Every reading the space carries.
 * @param at - The instant the pass is running at.
 * @returns True when a fresh reading is worth asking for.
 */
export function readingIsDue(readings: readonly GreenhouseReading[], at: Date): boolean {
  const age = readingAgeHours(readings, at);
  return age === null || age >= READING_STALE_HOURS;
}

/**
 * Whether the gardener's own heater covers this night, so the frost task can
 * stay quiet.
 *
 * Plan section 6.6, and it is deliberately hard to satisfy. An unheated house
 * gets no offset whatsoever, because by dawn its air sits close to outside and
 * an offset that is right most nights and wrong on the clear calm night that
 * produces the frost is worse than none. A heated house is trusted only while
 * the outdoor minimum stays at or above the set point the gardener gave; below
 * that the plan says to assume the heater failed and warn anyway.
 *
 * That combination means a frost night almost never suppresses the task, which
 * is the intended answer rather than a missing branch: a frost band is only
 * reached when models put the night below freezing, and no set point sits
 * there. The branch is here because it is the correct rule, not because it is
 * expected to fire.
 *
 * @param profile - What the gardener told us about their greenhouse.
 * @param outdoorMinC - The forecast minimum outside, in degrees Celsius.
 * @returns True only when the heater's own set point covers the night.
 */
export function heaterCoversNight(profile: GreenhouseProfile, outdoorMinC: number): boolean {
  if (profile.heating === 'none') return false;
  const setPoint = profile.heater_set_point_c;
  if (setPoint === undefined) return false;
  return outdoorMinC >= setPoint;
}

/**
 * Whether opening the house is a job for a person at all.
 *
 * Wax-piston openers and a powered fan both act on their own, which the
 * enumeration catalogue states as the reason each value exists. Telling
 * somebody to open vents that opened themselves is the kind of task that gets a
 * product ignored.
 *
 * A house with no vents at all answers false for a different reason and the
 * predicate needs no arm for it: there is nothing to open, so there is nothing
 * to ask for, and asking would be worse than saying nothing.
 *
 * @param profile - What the gardener told us about their greenhouse.
 * @returns True when a person has to do it.
 */
export function ventingIsManual(profile: GreenhouseProfile): boolean {
  return profile.ventilation === 'manual_vents_only';
}
