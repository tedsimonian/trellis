import { clockHour, unitInterval, type ClockHour, type UnitInterval } from './brands.js';
import { HOURS_PER_DAY } from './clock.js';
import type { FrostProbabilityResolution, TaskFamily, Urgency } from './generated/enums.js';
import type { FrostLikelihood } from './weather.js';

export const FORECAST_HORIZON_DAYS = 7;

export const RECENT_RAIN_DAYS = 7;

export const SENSOR_DAY_COVERAGE_FLOOR = 0.9;

export const REFERENCE_EVAPOTRANSPIRATION_MM_PER_DAY = 4;

export const SUN_EVAPORATION_SCALE_BANDS: readonly {
  readonly underHours: number;
  readonly scale: number;
}[] = [
  { underHours: 4, scale: 0.6 },
  { underHours: 6, scale: 0.8 },
];

export const FROST_THRESHOLD_C = 0;

export const TENDER_PLANT_OUT_MIN_NIGHT_C = 10;

export const SOIL_TEMPERATURE_GATE_C = 10;

export const WARM_SOIL_TEMPERATURE_C = 15.6;

const ONE_MODEL_IN_FOUR = unitInterval(0.25);

const THREE_MODELS_IN_FOUR = unitInterval(0.75);

const CERTAINTY = unitInterval(1);

export const FROST_LIKELIHOOD_THRESHOLDS: Readonly<
  Record<
    FrostProbabilityResolution,
    Readonly<Record<Exclude<FrostLikelihood, 'none'>, UnitInterval>>
  >
> = {
  ensemble: {
    watch: unitInterval(0.1),
    elevated: unitInterval(0.3),
    high: unitInterval(0.6),
  },
  multi_model: {
    watch: unitInterval(0.1),
    elevated: ONE_MODEL_IN_FOUR,
    high: THREE_MODELS_IN_FOUR,
  },
  observed: {
    watch: CERTAINTY,
    elevated: CERTAINTY,
    high: CERTAINTY,
  },
};

export const FROST_LIKELIHOOD_LOOKAHEAD_DAYS: Readonly<
  Record<Exclude<FrostLikelihood, 'none'>, number>
> = {
  high: 2,
  elevated: 3,
  watch: FORECAST_HORIZON_DAYS,
};

const FURTHEST_PROTECTIVE_FROST_DAYS = Math.max(
  FROST_LIKELIHOOD_LOOKAHEAD_DAYS.elevated,
  FROST_LIKELIHOOD_LOOKAHEAD_DAYS.high,
);

const GARDEN_DAY_TO_UTC_DAY_SLACK_DAYS = 2;

export const GREENHOUSE_SUNNY_DAY_FRACTION = unitInterval(0.5);

export const SOIL_TEMPERATURE_DEPTH_CM = 6;

export const SOWING_LOOKAHEAD_DAYS = 14;

export const ACQUISITION_LEAD_DAYS = 2 * SOWING_LOOKAHEAD_DAYS;

export const APPROACHING_WINDOW_HOURS = 24;

export interface WindowBounds {
  readonly minHours: number;
  readonly maxHours: number;
}

export const WINDOW_BOUNDS_BY_FAMILY: Readonly<Record<TaskFamily, WindowBounds>> = {
  'frost.protect': {
    minHours: 6,
    maxHours: (FURTHEST_PROTECTIVE_FROST_DAYS + GARDEN_DAY_TO_UTC_DAY_SLACK_DAYS) * HOURS_PER_DAY,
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

export const PASS_SAFETY_LIMITS = {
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
  pollinate: 'once_per_planting',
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
