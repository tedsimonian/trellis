import type { SunRequirement } from '@trellis/domain';

export interface Bound {
  readonly min: number;
  readonly max: number;
  readonly hint: string;
}

export const TEMPERATURE_C_BOUND: Bound = {
  min: -40,
  max: 50,
  hint: 'A value above 50 is usually a Fahrenheit figure recorded without converting it.',
};

export const HEAT_ONSET_C_BOUND: Bound = {
  min: 15,
  max: 45,
  hint: 'A heat onset near 80 or 90 is a Fahrenheit figure recorded without converting it. 80 F is 26.7.',
};

export const SOW_DEPTH_MM_BOUND: Bound = {
  min: 0,
  max: 150,
  hint: 'Sowing depth is millimetres. A quarter of an inch is 6, not 0.25.',
};

export const DAYS_TO_MATURITY_BOUND: Bound = {
  min: 14,
  max: 400,
  hint: 'Nothing in the annual set matures faster than a fortnight, and past a year the crop is a perennial.',
};

// The floor sits under Maryland Extension's five days for radish, the shortest published interval.
export const SUCCESSION_INTERVAL_DAYS_BOUND: Bound = {
  min: 3,
  max: 60,
  hint: 'A succession interval is days between sowings. A figure in weeks lands under the floor.',
};

export const GERMINATION_DAYS_BOUND: Bound = {
  min: 1,
  max: 60,
  hint: 'Check whether the source is quoting days to germination or days to maturity.',
};

export const HARVEST_WINDOW_DAYS_BOUND: Bound = {
  min: 1,
  max: 200,
  hint: 'A harvest window longer than a season usually belongs in the perennial group instead.',
};

export const WATER_MM_PER_WEEK_BOUND: Bound = {
  min: 0,
  // 140 because Utah State gives sweet corn up to 5.5 inches a week, which is 139.7 mm.
  max: 140,
  hint: 'One inch a week is 25.4 mm. A value under 5 is usually inches recorded without converting.',
};

export const FROST_RELATIVE_WEEKS_BOUND: Bound = {
  min: -12,
  max: 12,
  hint: 'Offsets beyond a season either way mean the anchor is wrong, not the number.',
};

// Clemson sows radish seed an inch apart. A large-vined winter squash stands at five feet.
export const SPACING_CM_BOUND: Bound = {
  min: 1,
  max: 300,
  hint: 'Spacing is centimetres. Twenty-four inches is 61, not 24.',
};

export const CONTAINER_DEPTH_CM_BOUND: Bound = {
  min: 5,
  max: 200,
  hint: 'Container depth is centimetres of usable rooting depth, not the pot height in inches.',
};

export const CONTAINER_VOLUME_L_BOUND: Bound = {
  min: 0.5,
  max: 500,
  hint: 'Container volume is litres. A five gallon bucket is 19.',
};

export const MEDIUM_PH_BOUND: Bound = {
  min: 3,
  max: 10,
  hint: 'pH is a 0 to 14 scale. A value like 65 is a percentage or a temperature in the wrong field.',
};

export const WATER_L_PER_PLANT_BOUND: Bound = {
  min: 0.05,
  max: 50,
  hint: 'Per-plant watering volume is litres, not millilitres.',
};

export const STAGE_DURATION_DAYS_BOUND: Bound = {
  min: 1,
  max: 400,
  hint: 'A stage longer than a year belongs to a perennial cycle, which uses `year_index` instead.',
};

export const TASK_CADENCE_DAYS_BOUND: Bound = {
  min: 1,
  max: 60,
  hint: 'A cadence under a day would flood the list, and over two months is not a cadence.',
};

export const HARDENING_OFF_DAYS_BOUND: Bound = {
  min: 3,
  max: 21,
  hint: 'Hardening off is measured in days, not weeks.',
};

export const DAILY_LIGHT_HOURS_BOUND: Bound = {
  min: 0,
  max: 24,
  hint: 'Hours of light in one day cannot exceed 24.',
};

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
