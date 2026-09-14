import { HEAT_RUN_DAYS, type ForecastDay, type ForecastDays } from '@trellis/domain';
import type { CropHeat } from '@trellis/crop-schema/pure';

export interface HeatRun {
  readonly startsOn: string;
  readonly days: number;
  readonly endsOn: string;
  readonly peakTemperatureC: number;
  readonly lastHotDay: string;
}

function dayCounts(day: ForecastDay, heat: CropHeat): boolean {
  if (day.temperature_max_c < heat.day_max_temp_c.min) return false;
  const night = heat.night_min_temp_c;
  return night === undefined || day.temperature_min_c >= night.min;
}

function runFrom(days: ForecastDays, startsOn: string, heat: CropHeat): HeatRun | null {
  let length = 0;
  let peak = Number.NEGATIVE_INFINITY;
  let endsOn = startsOn;
  let day = days.on(startsOn);
  while (day !== undefined && dayCounts(day, heat)) {
    length += 1;
    peak = Math.max(peak, day.temperature_max_c);
    endsOn = day.date;
    day = days.dayAfter(day.date);
  }
  if (length < HEAT_RUN_DAYS) return null;

  return {
    startsOn,
    days: length,
    endsOn,
    peakTemperatureC: peak,
    lastHotDay: lastHotDayFrom(days, startsOn, heat),
  };
}

function lastHotDayFrom(days: ForecastDays, startsOn: string, heat: CropHeat): string {
  let last = startsOn;
  for (const day of days.inDateOrder()) {
    if (day.date > startsOn && dayCounts(day, heat)) last = day.date;
  }
  return last;
}

export function firstHeatRun(days: ForecastDays, heat: CropHeat): HeatRun | null {
  for (const day of days.inDateOrder()) {
    const run = runFrom(days, day.date, heat);
    if (run !== null) return run;
  }
  return null;
}
