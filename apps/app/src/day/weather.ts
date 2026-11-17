import {
  type ForecastDay,
  formatMeasurement,
  GREENHOUSE_SUNNY_DAY_FRACTION,
  isFreezing,
  type Task,
  type UnitPreferences,
} from '@trellis/domain';
import { familyOf, templateIdOf } from '@trellis/task-engine';

import { FROST_FAMILY, WEATHER_TAGS } from './copy';

export interface WeatherTag {
  readonly word: string;
  readonly frost: boolean;
}

export function weatherTag(task: Task): WeatherTag | null {
  const family = familyOf(templateIdOf(task));
  const word = WEATHER_TAGS[family];
  return word === undefined ? null : { word, frost: family === FROST_FAMILY };
}

const RAIN_WORTH_NAMING_MM = 1;

// Force 2, light breeze, tops out at 6 knots, which is 11 km/h:
// https://weather.metoffice.gov.uk/guides/coast-and-sea/beaufort-scale
const LIGHT_BREEZE_TOP_KMH = 11;

const SKY_BRIGHT_FROM = GREENHOUSE_SUNNY_DAY_FRACTION;

const SKY_OVERCAST_BELOW = 0.125;

const FROST_OPENING = 'Frost, low of';

export interface WeatherLine {
  readonly sentence: string;
  readonly frost: boolean;
}

/**
 * Calls a day calm when its strongest wind is no more than a light breeze, Beaufort force 2, which tops out at 6 knots, or 11 km/h.
 */
function windWord(speed: number | null): string | null {
  if (speed === null) return null;
  return speed <= LIGHT_BREEZE_TOP_KMH ? 'calm' : null;
}

function skyWord(share: number | null): string | null {
  if (share === null) return null;
  if (share >= SKY_BRIGHT_FROM) return 'bright';
  return share < SKY_OVERCAST_BELOW ? 'overcast' : 'cloudy';
}

function secondHalf(day: ForecastDay): string | null {
  if (day.precipitation_mm >= RAIN_WORTH_NAMING_MM) return 'rain';
  return windWord(day.wind_speed_max_kmh) ?? skyWord(day.sunshine_fraction);
}

export function weatherLine(day: ForecastDay, units: UnitPreferences): WeatherLine {
  const frost = isFreezing({ value: day.temperature_min_c, unit: 'C' });
  const reading = frost ? day.temperature_min_c : day.temperature_max_c;
  const figure = formatMeasurement({ value: reading, unit: 'C' }, units);
  if (frost) return { sentence: `${FROST_OPENING} ${figure}`, frost };
  const word = secondHalf(day);
  return { sentence: word === null ? figure : `${figure}, ${word}`, frost };
}
