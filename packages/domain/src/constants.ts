import { clockHour, unitInterval, type ClockHour, type UnitInterval } from './brands.js';
import type {
  FrostBand,
  FrostProbabilityResolution,
  FrostTolerance,
  TaskFamily,
  Urgency,
} from './generated/enums.js';

/** Open-Meteo returns 16 days, but spread is flat from day 8, so those days are climatology. */
export const FORECAST_HORIZON_DAYS = 7;

/** How many days before today the forecast feed is asked to report, which is also the longest rain still counted as watering. */
export const RECENT_RAIN_DAYS = 7;

/** A mild temperate summer day loses about this much to the air, so a crop's stated weekly need is read at this rate. */
export const REFERENCE_EVAPOTRANSPIRATION_MM_PER_DAY = 4;

/** Cool, wet weather asks for half the stated water at least and a desert summer for twice at most, so one forecast cannot swing a card far. */
export const WATER_NEED_EVAPOTRANSPIRATION_SCALE_RANGE = { min: 0.5, max: 2 } as const;

/** Two places is roughly 1 km, which costs nothing against a 9 to 11 km reanalysis grid. */
export const WEATHER_CELL_COORDINATE_PRECISION = 2;

export const FROST_THRESHOLD_C = 0;

export const FROST_BAND_THRESHOLDS: Readonly<
  Record<FrostProbabilityResolution, Readonly<Record<Exclude<FrostBand, 'none'>, UnitInterval>>>
> = {
  ensemble: {
    watch: unitInterval(0.1),
    elevated: unitInterval(0.3),
    high: unitInterval(0.6),
  },
  // Four national models quantise the share below freezing to 0, 0.25, 0.5, 0.75 and 1, so watch is unreachable and elevated must sit at exactly one model in four.
  multi_model: {
    watch: unitInterval(0.1),
    elevated: unitInterval(0.25),
    high: unitInterval(0.75),
  },
  // A reanalysis archive is one realisation of a day that already happened, so the probability is 0 or 1.
  observed: {
    watch: unitInterval(1),
    elevated: unitInterval(1),
    high: unitInterval(1),
  },
};

export type FreezeKilledTolerance = Extract<FrostTolerance, 'half_hardy' | 'hardy' | 'very_hardy'>;

// The forecast low that ends an annual of each hardiness: decisions/0054.
export const KILLING_LOW_C: Readonly<Record<FreezeKilledTolerance, number>> = {
  half_hardy: -2,
  hardy: -4,
  very_hardy: -8,
};

// How long after the average first frost a hardy annual is ended when no weather shows its freeze: decisions/0054.
export const DAYS_FROM_FIRST_FROST_TO_HARD_FREEZE = 21;

export const FROST_BAND_LOOKAHEAD_DAYS: Readonly<Record<Exclude<FrostBand, 'none'>, number>> = {
  high: 2,
  elevated: 3,
  watch: FORECAST_HORIZON_DAYS,
};

const FURTHEST_PROTECTIVE_FROST_DAYS = Math.max(
  FROST_BAND_LOOKAHEAD_DAYS.elevated,
  FROST_BAND_LOOKAHEAD_DAYS.high,
);

// A garden's own day and the UTC day the window is measured in are at most a whole day apart.
const FROST_WINDOW_SLACK_DAYS = 2;

/** A lower bound: the bottom of the published 10 to 20 F rise a ventilated greenhouse runs in extreme heat. https://farm-energy.extension.org/greenhouse-ventilation/ */
export const VENTED_GREENHOUSE_MINIMUM_RISE_C = 5.6;

// How far unheated glass moves the frost dates at each end of the season: decisions/0042.
export const UNHEATED_GREENHOUSE_EXTENSION_DAYS = 14;

// The coldest forecast night a tender plant goes into an unheated greenhouse in: decisions/0051.
export const COLD_TENDER_PLANT_OUT_MIN_NIGHT_C = 10;

// The forecast low a tender plant is not planted outdoors at, and how many nights from tonight it looks: decisions/0059-outdoors-a-tender-plant-waits-out-a-frost-night.md.
export const OUTDOOR_TENDER_PLANT_OUT_FROST_FLOOR_C = 2;
export const OUTDOOR_TENDER_PLANT_OUT_NIGHTS = 3;

export const GREENHOUSE_SUNNY_DAY_FRACTION = unitInterval(0.5);

/** Extension guidance puts tomato flower drop at 50 hour hot spells, which two days and the night between cover. */
export const HEAT_RUN_DAYS = 2;

export const HEAT_RUN_LOOKAHEAD_DAYS = 3;

// The sign is not uniform: Minneapolis and Denver derive early, Boston and Portland late, so nothing downstream may assume a direction.
/** Against the published NOAA NCEI 1991-2020 freeze normals at five lowland US stations, a 0 C ERA5-Land crossing lands -4 to +5 days from the published 32 F date, mean +0.6. */
export const SPRING_FROST_DERIVATION_THRESHOLD_C = 0;

/** A grid cell reads air at two metres, and a still clear night is colder at ground level than that. */
export const AUTUMN_FROST_DERIVATION_THRESHOLD_C = 1.5;

/** With the threshold above, the derived date sits within seven days of NOAA's ANN-TMIN-PRBFST-T36FP50 ground-frost normal, the first autumn occurrence at 2.2 C, at every lowland station tested, mean +0.6 days. */
export const AUTUMN_FROST_SAFETY_MARGIN_DAYS = 7;

/** Thirty years is the standard climate-normal period NOAA and ECCC publish against. */
export const CLIMATE_NORMAL_PERIOD_YEARS = 30;

/** Open-Meteo's shallowest published soil layer is 6 cm, the depth sowing guidance is quoted at. */
export const SOIL_TEMPERATURE_DEPTH_CM = 6;

/** Extension services publish warm-soil germination guidance against ten degrees at this depth. */
export const SOIL_TEMPERATURE_GATE_C = 10;

/** Michigan State starts transplants with one hour outdoors. https://www.canr.msu.edu/news/hardening-off-vegetable-transplants-is-easy */
export const HARDENING_FIRST_DAY_HOURS = 1;

/** Michigan State publishes the ramp as 1 to 2 hours more each day, so both rates here are published ones. */
export const HARDENING_STEP_HOURS: readonly number[] = [1, 2];

/** Illinois Extension works the plants up to 10 to 12 hours a day before the nights out. https://extension.illinois.edu/blogs/good-growing/2020-04-06-starting-garden-hardening-indoor-seedlings */
export const HARDENING_FULL_DAY_HOURS = { min: 10, max: 12 } as const;

/** Illinois Extension puts the overnight stretch at a couple of days, the only count either source gives. */
export const HARDENING_OVERNIGHT_DAYS = 2;

/** NC State and Maryland both publish 45 F, which is 7.2 C, as the floor for putting tender seedlings out. https://content.ces.ncsu.edu/extension-gardener-handbook/13-propagation */
export const HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C = 7.2;

export const HOURS_PER_DAY = 24;

export const SOWING_LOOKAHEAD_DAYS = 14;

export const ACQUISITION_LEAD_DAYS = 2 * SOWING_LOOKAHEAD_DAYS;

/** The database repeats this in `trellis_approaching_window()`, so moving it also takes a migration; `pnpm generate:check` fails until there is one. */
export const APPROACHING_WINDOW_HOURS = 24;

export interface WindowBounds {
  readonly minHours: number;
  readonly maxHours: number;
}

export const WINDOW_BOUNDS_BY_FAMILY: Readonly<Record<TaskFamily, WindowBounds>> = {
  'frost.protect': {
    minHours: 6,
    maxHours: (FURTHEST_PROTECTIVE_FROST_DAYS + FROST_WINDOW_SLACK_DAYS) * HOURS_PER_DAY,
  },
  'heat.protect': { minHours: 12, maxHours: FORECAST_HORIZON_DAYS * HOURS_PER_DAY },
  'water.outdoor': { minHours: 24, maxHours: 36 },
  'water.greenhouse': { minHours: 24, maxHours: 24 },
  'water.indoor': { minHours: 48, maxHours: 48 },
  harden_off: { minHours: HOURS_PER_DAY, maxHours: HOURS_PER_DAY },
  transplant: { minHours: 5 * HOURS_PER_DAY, maxHours: 10 * HOURS_PER_DAY },
  graft: { minHours: 5 * HOURS_PER_DAY, maxHours: 10 * HOURS_PER_DAY },
  'sow.direct': { minHours: 7 * HOURS_PER_DAY, maxHours: 21 * HOURS_PER_DAY },
  'sow.indoor': { minHours: 10 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  'sow.succession': { minHours: 3 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  acquire: { minHours: 3 * HOURS_PER_DAY, maxHours: (ACQUISITION_LEAD_DAYS + 1) * HOURS_PER_DAY },
  thin: { minHours: 7 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  pot_on: { minHours: 7 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  support: { minHours: 7 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  'prune.pinch': { minHours: 7 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  pollinate: { minHours: 7 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  'light.adjust': { minHours: 3 * HOURS_PER_DAY, maxHours: 7 * HOURS_PER_DAY },
  'greenhouse.condition': { minHours: HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  'greenhouse.vent': { minHours: 6, maxHours: FORECAST_HORIZON_DAYS * HOURS_PER_DAY },
  'greenhouse.read': { minHours: 48, maxHours: 48 },
  harvest: { minHours: 3 * HOURS_PER_DAY, maxHours: 28 * HOURS_PER_DAY },
  'observe.confirm': { minHours: HOURS_PER_DAY, maxHours: 7 * HOURS_PER_DAY },
  end_of_life: { minHours: 7 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
};

export const MIN_BAND_CLAMPED_WINDOW_HOURS = 0;

export const TASK_VOLUME_CAPS = {
  maxReleasedPerSpacePerDay: 3,
  maxOpenPerSpace: 8,
  maxCandidatesPerPass: 4,
} as const;

const WATERING_FAMILIES: readonly TaskFamily[] = [
  'water.outdoor',
  'water.indoor',
  'water.greenhouse',
];

export function isWatering(family: TaskFamily): boolean {
  return WATERING_FAMILIES.includes(family);
}

export type WithholdingCost =
  | 'a_day'
  | 'a_day_but_the_week_costs_the_plant'
  | 'the_plant'
  | 'the_plant_but_the_week_costs_more';

export const WITHHOLDING_COST_BY_FAMILY: Readonly<Record<TaskFamily, WithholdingCost>> = {
  'sow.indoor': 'the_plant',
  'sow.direct': 'the_plant',
  harden_off: 'the_plant',
  'frost.protect': 'the_plant_but_the_week_costs_more',
  'heat.protect': 'the_plant_but_the_week_costs_more',
  'water.outdoor': 'a_day_but_the_week_costs_the_plant',
  'water.indoor': 'a_day_but_the_week_costs_the_plant',
  'water.greenhouse': 'a_day_but_the_week_costs_the_plant',
  thin: 'a_day',
  support: 'a_day',
  'prune.pinch': 'a_day',
  pollinate: 'a_day',
  'light.adjust': 'a_day',
  transplant: 'a_day',
  pot_on: 'a_day',
  graft: 'a_day',
  harvest: 'a_day',
  'sow.succession': 'a_day',
  acquire: 'a_day',
  'greenhouse.condition': 'a_day',
  'greenhouse.vent': 'a_day',
  'greenhouse.read': 'a_day',
  'observe.confirm': 'a_day_but_the_week_costs_the_plant',
  end_of_life: 'a_day',
};

export function countsTowardTheWeeklyBudget(family: TaskFamily): boolean {
  return WITHHOLDING_COST_BY_FAMILY[family] === 'a_day';
}

export type JobSubject = 'the_planting' | 'the_crop_in_the_container' | 'the_container';

export const JOB_SUBJECT_BY_FAMILY: Readonly<Record<TaskFamily, JobSubject>> = {
  'frost.protect': 'the_container',
  'heat.protect': 'the_container',
  'water.outdoor': 'the_container',
  'water.indoor': 'the_crop_in_the_container',
  'water.greenhouse': 'the_container',
  'sow.indoor': 'the_planting',
  'sow.direct': 'the_planting',
  'sow.succession': 'the_planting',
  harden_off: 'the_planting',
  transplant: 'the_planting',
  graft: 'the_planting',
  pot_on: 'the_planting',
  thin: 'the_planting',
  support: 'the_planting',
  'prune.pinch': 'the_planting',
  pollinate: 'the_planting',
  'light.adjust': 'the_planting',
  harvest: 'the_planting',
  acquire: 'the_planting',
  'greenhouse.condition': 'the_planting',
  'greenhouse.vent': 'the_planting',
  'greenhouse.read': 'the_planting',
  'observe.confirm': 'the_planting',
  end_of_life: 'the_planting',
};

export type JobRepeat = 'once_per_planting' | 'once_and_already_settled' | 'as_often_as_it_applies';

export const REPEAT_BY_FAMILY: Readonly<Record<TaskFamily, JobRepeat>> = {
  support: 'once_per_planting',
  thin: 'once_per_planting',
  end_of_life: 'as_often_as_it_applies',
  'sow.indoor': 'once_and_already_settled',
  'sow.direct': 'once_and_already_settled',
  transplant: 'once_and_already_settled',
  graft: 'once_and_already_settled',
  pot_on: 'once_per_planting',
  acquire: 'once_and_already_settled',
  'sow.succession': 'as_often_as_it_applies',
  harden_off: 'as_often_as_it_applies',
  'water.outdoor': 'as_often_as_it_applies',
  'water.indoor': 'as_often_as_it_applies',
  'water.greenhouse': 'as_often_as_it_applies',
  'frost.protect': 'as_often_as_it_applies',
  'heat.protect': 'as_often_as_it_applies',
  'prune.pinch': 'as_often_as_it_applies',
  pollinate: 'as_often_as_it_applies',
  'light.adjust': 'as_often_as_it_applies',
  'greenhouse.condition': 'as_often_as_it_applies',
  'greenhouse.vent': 'as_often_as_it_applies',
  'greenhouse.read': 'as_often_as_it_applies',
  harvest: 'as_often_as_it_applies',
  'observe.confirm': 'as_often_as_it_applies',
};

export const WATERS_THE_PLANT_BY_FAMILY: Readonly<Record<TaskFamily, boolean>> = {
  'water.outdoor': true,
  'water.indoor': true,
  'water.greenhouse': true,
  'sow.indoor': false,
  'sow.direct': false,
  'sow.succession': false,
  pot_on: false,
  harden_off: false,
  transplant: false,
  graft: false,
  'frost.protect': false,
  'heat.protect': false,
  thin: false,
  support: false,
  'prune.pinch': false,
  pollinate: false,
  'light.adjust': false,
  'greenhouse.condition': false,
  'greenhouse.vent': false,
  'greenhouse.read': false,
  harvest: false,
  acquire: false,
  'observe.confirm': false,
  end_of_life: false,
};

export function watersThePlant(family: TaskFamily): boolean {
  return WATERS_THE_PLANT_BY_FAMILY[family];
}

export const PUTS_SHADE_UP_BY_FAMILY: Readonly<Record<TaskFamily, boolean>> = {
  'heat.protect': true,
  'frost.protect': false,
  'sow.indoor': false,
  'sow.direct': false,
  'sow.succession': false,
  harden_off: false,
  transplant: false,
  graft: false,
  pot_on: false,
  thin: false,
  support: false,
  'prune.pinch': false,
  pollinate: false,
  'light.adjust': false,
  'water.outdoor': false,
  'water.indoor': false,
  'water.greenhouse': false,
  'greenhouse.condition': false,
  'greenhouse.vent': false,
  'greenhouse.read': false,
  harvest: false,
  acquire: false,
  'observe.confirm': false,
  end_of_life: false,
};

export function putsShadeUp(family: TaskFamily): boolean {
  return PUTS_SHADE_UP_BY_FAMILY[family];
}

export const MOVES_THE_PLANT_BY_FAMILY: Readonly<Record<TaskFamily, boolean>> = {
  transplant: true,
  pot_on: true,
  graft: true,
  harden_off: false,
  'frost.protect': false,
  'heat.protect': false,
  'sow.indoor': false,
  'sow.direct': false,
  'sow.succession': false,
  thin: false,
  support: false,
  'prune.pinch': false,
  pollinate: false,
  'light.adjust': false,
  'water.outdoor': false,
  'water.indoor': false,
  'water.greenhouse': false,
  'greenhouse.condition': false,
  'greenhouse.vent': false,
  'greenhouse.read': false,
  harvest: false,
  acquire: false,
  'observe.confirm': false,
  end_of_life: false,
};

export function movesThePlant(family: TaskFamily): boolean {
  return MOVES_THE_PLANT_BY_FAMILY[family];
}

export const WEEKLY_RELEASE_WINDOW_DAYS = 7;

export const CONFIRMATION_GRACE_DAYS_BY_FAMILY: Readonly<Record<TaskFamily, number | null>> = {
  'water.outdoor': 1,
  'water.indoor': 1,
  'water.greenhouse': 1,
  'frost.protect': 1,
  'heat.protect': 1,
  'greenhouse.vent': 1,
  harden_off: 1,
  'sow.direct': 3,
  'sow.indoor': 3,
  'sow.succession': 3,
  transplant: 3,
  graft: 3,
  pot_on: 3,
  thin: 3,
  support: 3,
  'prune.pinch': 3,
  pollinate: 3,
  'light.adjust': 3,
  'greenhouse.condition': 3,
  harvest: 3,
  acquire: 3,
  end_of_life: 3,
  'observe.confirm': null,
  'greenhouse.read': null,
};

export const CONFIRMATION_WINDOW_DAYS = 3;

/** Sixty-four percent of users abandon an app that sends more than five pushes a week. */
export const NOTIFICATION_POLICY: {
  readonly minimumDigestUrgency: Urgency;
  readonly interruptUrgency: Urgency;
  readonly maxDigestsPerDay: number;
  readonly quietHoursStartLocal: ClockHour;
  readonly quietHoursEndLocal: ClockHour;
} = {
  minimumDigestUrgency: 3,
  interruptUrgency: 5,
  maxDigestsPerDay: 1,
  quietHoursStartLocal: clockHour(21),
  quietHoursEndLocal: clockHour(7),
};

export const BASE_URGENCY_BY_FAMILY: Readonly<Record<TaskFamily, Urgency>> = {
  'frost.protect': 5,
  'heat.protect': 4,
  'sow.direct': 3,
  'sow.indoor': 3,
  transplant: 3,
  graft: 3,
  harvest: 3,
  acquire: 3,
  'sow.succession': 2,
  harden_off: 2,
  'water.outdoor': 2,
  'water.indoor': 2,
  'water.greenhouse': 2,
  thin: 2,
  pot_on: 2,
  support: 2,
  'prune.pinch': 2,
  pollinate: 1,
  'light.adjust': 2,
  'greenhouse.condition': 2,
  'greenhouse.vent': 3,
  'observe.confirm': 2,
  end_of_life: 1,
  'greenhouse.read': 1,
};
