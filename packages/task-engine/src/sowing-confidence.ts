import type { SowWindow } from './dates.js';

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

/**
 * The curated fields a direct sowing rests on, which depends on which window it
 * is in.
 *
 * Both spacings on every sowing, because a direct sowing rests on both and the
 * task detail view states both: the gap between one seed and the next along the
 * line, and the gap the seedlings are thinned to afterwards. The crop schema is
 * explicit that they are different figures and that publishing the second at
 * sowing time would have a gardener sow a radish row four times too thinly.
 *
 * A sowing in the late window rests on two fields more, and citing them is what
 * makes the confidence rule reach it. `late_sowing_habit` is the record's claim
 * that there is a sowing left at all, and `days_to_maturity` is the figure its
 * closing date is counted back from, so a record that marks either one low is a
 * record that has asked the product to stay silent about a late sowing. The
 * curated band cites neither, because neither has anything to do with it.
 *
 * That split is also why a crop can be sowable early in the year and silent late
 * in it, and why `sowingOutlookFor` reads this window by window rather than once
 * per crop.
 *
 * @param window - The window the sowing falls in.
 * @returns The dotted paths, which the validator reads confidence off.
 */
export function sowDirectFields(window: SowWindow): readonly string[] {
  return window.countedBackFromFrost
    ? [...SOW_DIRECT_FIELDS, ...LATE_SOW_FIELDS]
    : SOW_DIRECT_FIELDS;
}

/** What every direct sowing rests on, whichever window it falls in. */
const SOW_DIRECT_FIELDS: readonly string[] = [
  'sowing.sow_outdoor_weeks_relative_to_last_frost',
  'sowing.sow_depth_mm',
  'sowing.sow_spacing_cm',
  'sowing.spacing_in_row_cm',
  'sowing.soil_temp_germination_min_c',
];

/**
 * What a sowing counted back from the frost rests on, and nothing else does.
 *
 * `succession_habit` is on the list because the late window's opening is read
 * off it: a crop the record says is sown at intervals has its window from the
 * day the curated band shuts, and a crop sown once a season has the product's
 * own run back from the last sowing that matures. See `lateWindowOpens` in
 * `dates.ts`. A rule cites the fields it used, so a record that ever marked that
 * field low would silence its own late sowing rather than have the product date
 * one from a claim the curator would not stand behind.
 */
const LATE_SOW_FIELDS: readonly string[] = [
  'sowing.late_sowing_habit',
  'sowing.succession_habit',
  'sowing.days_to_maturity',
];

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
