import type { SunRequirement } from '@trellis/domain';

/**
 * Plausibility bounds for every curated number.
 *
 * These are not agronomy. They are the write-time guard that catches a typo, a
 * transposed digit, or a Fahrenheit figure recorded in a Celsius field, which is
 * the single most likely curation mistake given that most of the tier 1 sources
 * publish in Fahrenheit. A bad number that passes Zod is still a bad number, and
 * plan section 7.7 puts the check at write time on purpose: a curator who is
 * still looking at the source can fix it in seconds, and nobody can fix it six
 * months later.
 *
 * Every bound below is deliberately wide. The job is to reject the impossible,
 * not to second-guess a source.
 */
export interface Bound {
  readonly min: number;
  readonly max: number;
  /** What a violation almost certainly means, shown to the curator. */
  readonly hint: string;
}

/**
 * Air and soil temperatures, in Celsius.
 *
 * The floor is below any temperature at which a v1 crop is alive and the
 * ceiling is above any temperature at which one grows. A Fahrenheit figure
 * entered here lands above the ceiling for every realistic value: 55 F recorded
 * as 55 is caught, and that is the whole point.
 */
export const TEMPERATURE_C_BOUND: Bound = {
  min: -40,
  max: 50,
  hint: 'A value above 50 is usually a Fahrenheit figure recorded without converting it.',
};

/**
 * The air temperature at which a heat response begins, in Celsius.
 *
 * Narrower than the general temperature bound on both sides, because this field
 * is the one most likely to be transcribed out of a Fahrenheit source: every
 * threshold in the curated set is published in Fahrenheit and every one of them
 * falls between 80 and 95, which lands between 26 and 36 once converted. A
 * figure below the floor is a Celsius value from a cool-season sowing table,
 * and one above the ceiling is a Fahrenheit figure recorded without converting.
 */
export const HEAT_ONSET_C_BOUND: Bound = {
  min: 15,
  max: 45,
  hint: 'A heat onset near 80 or 90 is a Fahrenheit figure recorded without converting it. 80 F is 26.7.',
};

/** Sowing depth. A millimetre field, because a quarter inch is 6 mm and 0.6 cm reads wrong. */
export const SOW_DEPTH_MM_BOUND: Bound = {
  min: 0,
  max: 150,
  hint: 'Sowing depth is millimetres. A quarter of an inch is 6, not 0.25.',
};

/** Days from sowing or transplant to a first harvest. */
export const DAYS_TO_MATURITY_BOUND: Bound = {
  min: 14,
  max: 400,
  hint: 'Nothing in the annual set matures faster than a fortnight, and past a year the crop is a perennial.',
};

/**
 * Days between one sowing of a succession crop and the next.
 *
 * The floor is a week's worth of slack under the shortest interval any consulted
 * source publishes, which is Maryland's five days for radish. The ceiling is a
 * season month: a gap longer than that is not a succession, it is two separate
 * crops, and the record should say so with two sowings rather than one interval.
 */
export const SUCCESSION_INTERVAL_DAYS_BOUND: Bound = {
  min: 3,
  max: 60,
  hint: 'A succession interval is days between sowings. A figure in weeks lands under the floor.',
};

/** Days from sowing to visible germination. */
export const GERMINATION_DAYS_BOUND: Bound = {
  min: 1,
  max: 60,
  hint: 'Check whether the source is quoting days to germination or days to maturity.',
};

/** How long a harvest stays usable once it starts. */
export const HARVEST_WINDOW_DAYS_BOUND: Bound = {
  min: 1,
  max: 200,
  hint: 'A harvest window longer than a season usually belongs in the perennial group instead.',
};

/**
 * Weekly water need, in millimetres.
 *
 * Stated in millimetres so it is directly comparable with forecast
 * precipitation, per plan section 7.3. One inch a week, the figure most United
 * States extension services publish, is 25.4 mm, so the ceiling leaves room for
 * a hot-climate crop at several times that.
 */
export const WATER_MM_PER_WEEK_BOUND: Bound = {
  min: 0,
  // 140 rather than 120 because Utah State's own table gives sweet corn 2 to 5.5
  // inches a week, and 5.5 inches is 139.7 mm. It is the thirstiest row in that
  // table by a wide margin, and a bound that rejects a cited tier 1 figure is
  // the bound being wrong rather than the record.
  max: 140,
  hint: 'One inch a week is 25.4 mm. A value under 5 is usually inches recorded without converting.',
};

/** Weeks either side of the last spring frost, for any frost-relative offset. */
export const FROST_RELATIVE_WEEKS_BOUND: Bound = {
  min: -12,
  max: 12,
  hint: 'Offsets beyond a season either way mean the anchor is wrong, not the number.',
};

/**
 * In-row spacing, in centimetres, for both figures a record states.
 *
 * One bound rather than two, because `sow_spacing_cm` and `spacing_in_row_cm`
 * are the same physical quantity read at two moments: a gap along a row, before
 * anything is thinned and after. The floor is under the closest any consulted
 * source sows a v1 crop, which is Clemson's inch between radish seeds, and the
 * ceiling is above the widest standing spacing any of them publishes, which is
 * five feet for a large-vined winter squash. The linter separately refuses a
 * sowing gap wider than the standing one, which is the check that catches the
 * two figures being entered the wrong way round.
 */
export const SPACING_CM_BOUND: Bound = {
  min: 1,
  max: 300,
  hint: 'Spacing is centimetres. Twenty-four inches is 61, not 24.',
};

/** Usable rooting depth a container must offer. */
export const CONTAINER_DEPTH_CM_BOUND: Bound = {
  min: 5,
  max: 200,
  hint: 'Container depth is centimetres of usable rooting depth, not the pot height in inches.',
};

/** Litres a container must hold per plant. */
export const CONTAINER_VOLUME_L_BOUND: Bound = {
  min: 0.5,
  max: 500,
  hint: 'Container volume is litres. A five gallon bucket is 19.',
};

/**
 * Acidity of the growing medium, on the pH scale.
 *
 * The scale runs from 0 to 14 and this bound is narrower only enough to catch
 * the mistakes a curator actually makes: a percentage, a temperature, or a
 * figure typed into the wrong field. It is not a judgement about what a plant
 * tolerates, which is what the source is for.
 */
export const MEDIUM_PH_BOUND: Bound = {
  min: 3,
  max: 10,
  hint: 'pH is a 0 to 14 scale. A value like 65 is a percentage or a temperature in the wrong field.',
};

/** Litres of water per plant per watering, for containers where millimetres mean nothing. */
export const WATER_L_PER_PLANT_BOUND: Bound = {
  min: 0.05,
  max: 50,
  hint: 'Per-plant watering volume is litres, not millilitres.',
};

/** How long a stage lasts, before the next one begins. */
export const STAGE_DURATION_DAYS_BOUND: Bound = {
  min: 1,
  max: 400,
  hint: 'A stage longer than a year belongs to a perennial cycle, which uses `year_index` instead.',
};

/** How often a stage wants attention. */
export const TASK_CADENCE_DAYS_BOUND: Bound = {
  min: 1,
  max: 60,
  hint: 'A cadence under a day would flood the list, and over two months is not a cadence.',
};

/** Days of gradual outdoor exposure before an indoor-raised plant is set out. */
export const HARDENING_OFF_DAYS_BOUND: Bound = {
  min: 3,
  max: 21,
  hint: 'Hardening off is measured in days, not weeks.',
};

/** Hours of direct sun. */
export const DAILY_LIGHT_HOURS_BOUND: Bound = {
  min: 0,
  max: 24,
  hint: 'Hours of light in one day cannot exceed 24.',
};

/**
 * What each sun band means in hours.
 *
 * Taken from the band definitions written into `data/enums/sun_requirement.yaml`,
 * which follow the standard extension definition: full sun is six or more hours
 * of direct sun, the two partial bands are four to six and differ only in which
 * end of the day the crop prefers, and full shade is under four. Keeping the
 * numbers here and the words there in agreement is the linter's job, not a
 * curator's memory.
 */
export const SUN_HOURS_BY_REQUIREMENT: Readonly<Record<SunRequirement, Bound>> = {
  full_sun: { min: 6, max: 24, hint: 'Full sun means six or more hours of direct sun.' },
  partial_sun: {
    min: 4,
    max: 6,
    hint: 'Partial sun means four to six hours, preferring the brighter end.',
  },
  partial_shade: {
    min: 4,
    max: 6,
    hint: 'Partial shade means four to six hours, preferring the cooler end.',
  },
  full_shade: { min: 0, max: 4, hint: 'Full shade means under four hours of direct sun.' },
};

/**
 * The canonical order of the growth stage spine.
 *
 * `stage_key` is an ordered enumeration, and this is that order made usable. A
 * record whose stages run out of order would make the engine advance a planting
 * backwards, so the linter checks it rather than trusting the file's line order.
 */
export const STAGE_ORDER: readonly string[] = [
  'sown',
  'germinated',
  'seedling',
  'vegetative',
  'flowering',
  'fruiting',
  'harvest',
  'senescence',
  'establishment',
  'dormant',
  'bud_break',
];
