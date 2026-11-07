import {
  facesTheOutdoorNight,
  frostWasAnswered,
  standsInTheOutdoorForecast,
} from '@trellis/domain';
import type { Exposure, ForecastDay, TaskFamily } from '@trellis/domain';
import type { TemplateId } from './templates.js';

export type StatementReach = 'one_day_settles_it' | 'every_day_bears_on_it';

export type StatementWeather = 'the_days_own_weather' | 'the_nights_minimum';

export type StatementWording = 'spans_a_run_of_days' | 'stands_on_one_day';

export type StatementProofDays = 'the_whole_run' | 'the_days_before_the_last';

export interface WeatherStatement {
  readonly id: string;
  readonly holds: (days: readonly ForecastDay[]) => boolean;
  readonly clause: string;
  readonly reach: StatementReach;
  readonly wording: StatementWording;
  readonly proves_over: StatementProofDays;
  readonly reads: StatementWeather;
  readonly argues_for: readonly TemplateId[];
}

export const WEATHER_STATEMENTS: readonly WeatherStatement[] = [
  {
    id: 'no_frost_in_the_stretch',
    holds: (days) => days.every((day) => frostWasAnswered(day) && day.frost_band === 'none'),
    clause: 'No frost is in the forecast between now and the last day to do this.',
    proves_over: 'the_whole_run',
    reach: 'every_day_bears_on_it',
    wording: 'spans_a_run_of_days',
    reads: 'the_nights_minimum',
    argues_for: [
      'sow.direct.open_window',
      'sow.direct.open_window_unread',
      'sow.direct.in_a_planter',
      'sow.direct.in_a_planter_unread',
      'sow.direct.in_the_greenhouse_unread',
      'harden_off.overnight',
      'harden_off.overnight_bed',
      'transplant.plant_out',
      'transplant.plant_out_planter',
      'transplant.plant_out_greenhouse',
      'transplant.plant_out_greenhouse_planter',
      'sow.direct.in_a_greenhouse_planter_unread',
    ],
  },
  {
    id: 'rain_before_the_window_closes',
    holds: (days) => days.some((day) => day.precipitation_mm > 0),
    clause: 'Rain is forecast before the last day to do this.',
    proves_over: 'the_days_before_the_last',
    reach: 'one_day_settles_it',
    wording: 'stands_on_one_day',
    reads: 'the_days_own_weather',
    argues_for: [
      'sow.direct.open_window',
      'sow.direct.open_window_unread',
      'sow.direct.in_a_planter',
      'sow.direct.in_a_planter_unread',
      'transplant.plant_out',
      'transplant.plant_out_planter',
    ],
  },
  {
    id: 'no_rain_in_the_stretch',
    holds: (days) => days.every((day) => day.precipitation_mm === 0),
    clause: 'No rain at all is forecast between now and the last day to do this.',
    proves_over: 'the_whole_run',
    reach: 'every_day_bears_on_it',
    wording: 'spans_a_run_of_days',
    reads: 'the_days_own_weather',
    argues_for: [
      'water.outdoor.dry_spell',
      'water.outdoor.keep_it_even',
      'water.outdoor.planter_dry_spell',
      'water.outdoor.planter_keep_it_even',
    ],
  },
  {
    id: 'the_stretch_dries_the_ground',
    holds: driesTheGround,
    clause:
      'The forecast takes more water back out of the ground than it puts in before the last day to do this.',
    proves_over: 'the_days_before_the_last',
    reach: 'every_day_bears_on_it',
    wording: 'spans_a_run_of_days',
    reads: 'the_days_own_weather',
    argues_for: [
      'water.outdoor.dry_spell',
      'water.outdoor.keep_it_even',
      'water.outdoor.planter_dry_spell',
      'water.outdoor.planter_keep_it_even',
    ],
  },
];

// The forecast publishes reference evapotranspiration in millimetres, the unit precipitation is in.
function driesTheGround(days: readonly ForecastDay[]): boolean {
  let lost = 0;
  let gained = 0;
  for (const day of days) {
    const evapotranspiration = day.reference_evapotranspiration_mm;
    if (evapotranspiration === null) return false;
    lost += evapotranspiration;
    gained += day.precipitation_mm;
  }
  return lost > gained;
}

export interface JobWeather {
  readonly standsInTheForecast: boolean;
  readonly facesTheNight: boolean;
}

const ACT_IS_OUT_OF_THE_WEATHER_BY_FAMILY: Readonly<Record<TaskFamily, boolean>> = {
  'sow.indoor': true,
  'water.indoor': true,
  'water.greenhouse': true,
  'greenhouse.condition': true,
  'greenhouse.vent': true,
  'greenhouse.read': true,
  'light.adjust': true,
  pot_on: true,
  acquire: true,
  'observe.confirm': true,
  'sow.direct': false,
  'sow.succession': false,
  harden_off: false,
  transplant: false,
  graft: false,
  'water.outdoor': false,
  'frost.protect': false,
  'heat.protect': false,
  thin: false,
  support: false,
  'prune.pinch': false,
  pollinate: false,
  harvest: false,
  end_of_life: false,
};

export function jobWeather(family: TaskFamily, exposure: Exposure): JobWeather {
  if (ACT_IS_OUT_OF_THE_WEATHER_BY_FAMILY[family]) {
    return { standsInTheForecast: false, facesTheNight: false };
  }
  return {
    standsInTheForecast: standsInTheOutdoorForecast(exposure),
    facesTheNight: facesTheOutdoorNight(exposure),
  };
}

export interface JobWindow {
  readonly templateId: TemplateId;
  readonly weather: JobWeather;
  readonly days: readonly ForecastDay[];
  readonly statedDates: readonly string[];
  readonly windowDates: readonly string[];
}

function coversTheWholeStretch(window: JobWindow): boolean {
  const stated = new Set(window.statedDates);
  const reached = new Set(window.days.filter((day) => stated.has(day.date)).map((day) => day.date));
  return reached.size >= stated.size;
}

const SHORTEST_STATED_STRETCH_DAYS = 1;

function hasTheDaysItsWordingNames(statement: WeatherStatement, window: JobWindow): boolean {
  return (
    statement.wording === 'stands_on_one_day' ||
    window.statedDates.length > SHORTEST_STATED_STRETCH_DAYS
  );
}

function daysProving(statement: WeatherStatement, window: JobWindow): readonly ForecastDay[] {
  const named =
    statement.reach === 'every_day_bears_on_it' ? window.statedDates : window.windowDates;
  const dates = new Set(statement.proves_over === 'the_whole_run' ? named : named.slice(0, -1));
  return window.days.filter((day) => dates.has(day.date));
}

function readsThisJobsWeather(statement: WeatherStatement, weather: JobWeather): boolean {
  return statement.reads === 'the_nights_minimum'
    ? weather.facesTheNight
    : weather.standsInTheForecast;
}

function mayBeOffered(statement: WeatherStatement, window: JobWindow): boolean {
  if (!statement.argues_for.includes(window.templateId)) return false;
  if (!readsThisJobsWeather(statement, window.weather)) return false;
  if (!hasTheDaysItsWordingNames(statement, window)) return false;
  return statement.reach === 'one_day_settles_it' || coversTheWholeStretch(window);
}

function isEstablished(statement: WeatherStatement, window: JobWindow): boolean {
  if (!mayBeOffered(statement, window)) return false;
  const days = daysProving(statement, window);
  return days.length > 0 && statement.holds(days);
}

export function establishedWeatherClauses(window: JobWindow): readonly string[] {
  return WEATHER_STATEMENTS.filter((statement) => isEstablished(statement, window)).map(
    (statement) => statement.clause,
  );
}
