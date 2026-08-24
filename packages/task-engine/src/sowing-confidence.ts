import { fieldConfidence, type CropRecord } from '@trellis/crop-schema/pure';

import type { SowWindow, SowWindowDating } from './dates.js';

/**
 * The curated fields a sowing rests on.
 *
 * Two readers, one statement. `generate.ts` cites these paths on the sowing
 * candidates it builds, and `validateCandidates` refuses a candidate citing a
 * field the record marks `low`; so the same two lists decide whether a sowing
 * task can exist for a crop at all. Onboarding needs that answer before it
 * offers the crop, and `sowing-outlook.ts` gives it from here rather than from a
 * second reading of the same records.
 *
 * That second reading is what this module exists to prevent. Until 20 August
 * 2026 the crop shortlist judged a crop on `sowing.late_sowing_habit` and the
 * sowing window alone, so it offered seven of thirty-five curated crops on the
 * strength of figures the validator would then refuse to build any job from. The
 * gardener picked one, was never offered a sowing job for it, and had no Done to
 * press: three crops chosen, one plant growing.
 */

/** The field on the sowing group that answers how long the crop takes to be ready. */
const MATURITY_SPAN_KEY = 'days_to_maturity';

/** The same field as a dotted path, which is the spelling a justification cites. */
const MATURITY_SPAN_FIELD = `sowing.${MATURITY_SPAN_KEY}`;

/**
 * Whether this sowing may cite the crop's own days to maturity.
 *
 * Three answers and each one is a different relationship to the figure.
 *
 * A sowing counted back from the first autumn frost is **dated** by the span, so
 * it cites it whatever the record says about it. A record marking the figure low
 * has asked the product to stay silent about a sowing dated off it, and the
 * confidence gate is what carries that out.
 *
 * A sowing in the crop's own curated band is dated by nothing of the sort. It
 * cites the span because it **states** it: the task detail view draws the span
 * for a job whose family counts from the same event the record does, which for a
 * sowing means a record counting from sowing. A crop counting from transplanting
 * says nothing about the span when it is direct-sown, so citing it there would
 * be a bibliography rather than a claim.
 *
 * Where the band would only state it, a low-confidence figure is not cited at
 * all. That is `harvestWindow`'s rule in `generate.ts`, taken here for the same
 * reason it was taken there: citing a figure the job merely states would have
 * the confidence gate reject the whole task, which is how the product came to
 * tell nobody to pick anything. Sweet pea and nasturtium are the two records
 * that take this path, and both keep every sowable day they had; their card
 * simply states three figures instead of four, which is what the detail view's
 * own gate already allows for a figure a record does not publish.
 *
 * **An overwintering autumn sowing neither dates itself from the span nor states
 * it**, so it takes the same silence the band does. It is dated from the
 * record's germination period instead, because what an autumn sowing races is
 * emergence and not maturity, and the span it does not read is a span about a
 * harvest in the following year. `lastSowingThatEmergesBeforeFrost` in
 * `dates.ts` is the arithmetic and `LATE_SOW_FIELDS_BY_DATING` below is the
 * citation that goes with it.
 *
 * @param crop - The curated record.
 * @param window - The window the sowing falls in.
 * @returns True when the job either dates itself from the span or states it.
 */
function citesTheSpan(crop: CropRecord, window: SowWindow): boolean {
  if (window.dating === 'matures_before_frost') return true;
  if (crop.sowing.days_to_maturity_basis !== 'sowing') return false;
  return fieldConfidence(crop.sowing, MATURITY_SPAN_KEY) !== 'low';
}

/**
 * The curated fields a direct sowing rests on, which depends on the crop and on
 * which window it is in.
 *
 * Both spacings on every sowing, because a direct sowing rests on both and the
 * task detail view states both: the gap between one seed and the next along the
 * line, and the gap the seedlings are thinned to afterwards. The crop schema is
 * explicit that they are different figures and that publishing the second at
 * sowing time would have a gardener sow a radish row four times too thinly.
 *
 * The days to maturity is the fourth figure the sowing card has always drawn,
 * and the captain settled on 21 August 2026 that an ordinary direct sowing says
 * it. Until then only a sowing counted back from the frost cited the span, so
 * the detail view stated three figures where the card draws four and stayed
 * silent about how long the crop takes on the one screen a gardener most wants
 * it. `citesTheSpan` is which sowings claim it and why the answer is not simply
 * "all of them".
 *
 * A sowing in the late window rests on two fields more, and citing them is what
 * makes the confidence rule reach it. `late_sowing_habit` is the record's claim
 * that there is a sowing left at all, and `succession_habit` is what its opening
 * is read off, so a record that marks either one low is a record that has asked
 * the product to stay silent about a late sowing. The curated band cites
 * neither, because neither has anything to do with it.
 *
 * That split is also why a crop can be sowable early in the year and silent late
 * in it, and why `sowingOutlookFor` reads this window by window rather than once
 * per crop.
 *
 * @param crop - The curated record the sowing is of.
 * @param window - The window the sowing falls in.
 * @returns The dotted paths, which the validator reads confidence off.
 */
export function sowDirectFields(crop: CropRecord, window: SowWindow): readonly string[] {
  return [
    ...SOW_DIRECT_FIELDS,
    ...(citesTheSpan(crop, window) ? [MATURITY_SPAN_FIELD] : []),
    ...LATE_SOW_FIELDS_BY_DATING[window.dating],
  ];
}

/**
 * What every direct sowing rests on, whichever window it falls in and whichever
 * crop it is of.
 *
 * Exported because the visual harness builds a sowing job of its own and has to
 * cite the same paths for its figures table to draw the same rows. Two hand-kept
 * copies would drift the moment one of them gained a field, which is what this
 * whole module exists to stop.
 */
export const SOW_DIRECT_FIELDS: readonly string[] = [
  'sowing.sow_outdoor_weeks_relative_to_last_frost',
  'sowing.sow_depth_mm',
  'sowing.sow_spacing_cm',
  'sowing.spacing_in_row_cm',
  'sowing.soil_temp_germination_min_c',
];

/**
 * What a sowing counted back from the frost rests on, beyond the span it is
 * dated from.
 *
 * `succession_habit` is on the list because the late window's opening is read
 * off it: a crop the record says is sown at intervals has its window from the
 * day the curated band shuts, and a crop sown once a season has the product's
 * own run back from the last sowing that matures. See `lateWindowOpens` in
 * `dates.ts`. A rule cites the fields it used, so a record that ever marked that
 * field low would silence its own late sowing rather than have the product date
 * one from a claim the curator would not stand behind.
 *
 * The days to maturity is not on this list even though the late window is dated
 * from it, because it is no longer the late window's alone: `citesTheSpan`
 * states it once for both reasons rather than have two lists name the same path
 * and a late sowing cite it twice.
 */
const LATE_SOW_FIELDS: readonly string[] = ['sowing.late_sowing_habit', 'sowing.succession_habit'];

/**
 * The field an overwintering autumn sowing is dated from.
 *
 * The seed has to be up before the winter rather than picked before the frost,
 * so the germination period is what the window's far end is counted back from
 * and it is cited for the same reason days to maturity is cited on the countback
 * beside it: a rule cites the fields it really used. The detail view draws no row
 * for it, because a row is a question the design system has written and this
 * figure has none; a path it does not draw is still a citation and still what the
 * confidence gate reads.
 */
const EMERGENCE_FIELD = 'sowing.germination_days';

/**
 * What each kind of window rests on beyond the four figures every sowing states.
 *
 * Keyed on `SowWindowDating` rather than switched on, so a fourth way of dating
 * a window cannot be added without an entry here. That is the same
 * exhaustiveness the enumeration catalogue buys everywhere else: a window dated
 * from a figure nothing cites would be a task resting on a claim no record made.
 */
const LATE_SOW_FIELDS_BY_DATING: Record<SowWindowDating, readonly string[]> = {
  curated_band: [],
  matures_before_frost: LATE_SOW_FIELDS,
  overwinters: [...LATE_SOW_FIELDS, EMERGENCE_FIELD],
  // Nothing, because nothing curated dated it. The gardener chose the crop
  // after every window its own record states had shut, so the day the sowing is
  // offered from is theirs rather than a figure any source published. Citing
  // `late_sowing_habit` here would be the product claiming a record says there
  // is a sowing left when the record says the opposite.
  chosen_after_the_window_shut: [],
};

/**
 * The curated fields a sowing under cover rests on.
 *
 * Fixed rather than derived, because sowing under cover has one window: it is
 * counted back from the day the plants go out, and that date is the same date
 * whichever end of the year is being asked about.
 */
export const SOW_INDOOR_FIELDS: readonly string[] = [
  'sowing.sow_indoor_weeks_before_transplant',
  'sowing.transplant_weeks_relative_to_last_frost',
  'sowing.sow_depth_mm',
];
