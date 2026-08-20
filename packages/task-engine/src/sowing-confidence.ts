import type { ClimateCell } from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { silencingField } from './confidence.js';
import { nextSowWindow, type SowWindow } from './dates.js';

/**
 * The curated fields a sowing rests on, and what it means when one is marked
 * low.
 *
 * Two readers, one statement. `generate.ts` cites these paths on the sowing
 * candidates it builds, and `validateCandidates` refuses a candidate citing a
 * field the record marks `low`; so the same two lists decide whether a sowing
 * task can exist for a crop at all. Onboarding needs that answer before it
 * offers the crop, and it needs it from here rather than from a second reading
 * of the same records.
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
 * in it, and why the check below has to be asked about a day rather than about a
 * crop.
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

/** What a sowing counted back from the frost rests on, and nothing else does. */
const LATE_SOW_FIELDS: readonly string[] = ['sowing.late_sowing_habit', 'sowing.days_to_maturity'];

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

/**
 * The direct sowing this crop could be given, as the fields it would cite.
 *
 * Null where the record never sows this crop outdoors at all, which is not a
 * question about confidence.
 *
 * A year whose windows have all shut is not null either, and falls back to the
 * curated band. The gardener is told a shut window in the calendar's own words,
 * and "too late to start this year" is a promise that the same crop is real in
 * March: saying it of a crop no month of the year has a sowing for would be the
 * product arguing for a seed it can never date. The fallback can only ever
 * silence a crop the band silences too, so a crop whose band is clean is left to
 * the calendar exactly as before.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param at - The day being asked about.
 * @returns The citation, or null where the record states no outdoor sowing.
 */
function directSowingCitation(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
): readonly string[] | null {
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined || !crop.sowing.propagation_methods.includes('direct_sow')) return null;
  const window = nextSowWindow(crop, climate, at, weeks);
  return window === null ? SOW_DIRECT_FIELDS : sowDirectFields(window);
}

/** The sowing under cover this crop could be given, as the fields it would cite. */
function indoorSowing(crop: CropRecord): readonly string[] | null {
  return crop.sowing.propagation_methods.includes('sow_indoor_transplant')
    ? SOW_INDOOR_FIELDS
    : null;
}

/**
 * Whether every way this crop could be sown here today is silenced.
 *
 * The question onboarding has to ask before it offers a crop, and the reason it
 * cannot ask a simpler one. **Every way, and not any way**: sunflower marks its
 * outdoor offset low, so no direct sowing of it can ever be built, and the same
 * record raises it under cover on figures nothing objects to. Refusing it
 * outright would take a crop off the list the product can deliver in full.
 *
 * **Asked about a day, and not about a crop.** The late window cites two fields
 * the curated band does not, so a record that marks either of those low is
 * sowable in spring and silent in August. Judging it once for the year would
 * either hide a crop that is real in April or offer one that is dead in August,
 * and August is the month a gardener setting a garden up has only the late
 * window in.
 *
 * A crop with no sowing at all is not silenced, it simply has none: a bought
 * plant is a beginning too, and what the year does to it is the calendar's to
 * say rather than this gate's.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param at - The day being asked about.
 * @returns True where the product could not build a single sowing job for it today.
 */
export function sowingIsSilencedFor(crop: CropRecord, climate: ClimateCell, at: Date): boolean {
  const ways = [directSowingCitation(crop, climate, at), indoorSowing(crop)].filter(
    (cited): cited is readonly string[] => cited !== null,
  );
  return ways.length > 0 && ways.every((cited) => silencingField(crop, cited) !== null);
}
