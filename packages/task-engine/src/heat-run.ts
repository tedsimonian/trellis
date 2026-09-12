import {
  HEAT_RUN_DAYS,
  addDays,
  formatIsoDate,
  parseIsoDate,
  type ForecastDay,
} from '@trellis/domain';
import type { CropHeat } from '@trellis/crop-schema/pure';

/**
 * Finding a run of hot days in a forecast, which is the whole of the heat
 * trigger.
 *
 * Kept in its own module because it is the one part of the heat interrupt that
 * is pure arithmetic over the forecast, with no garden, no crop record beyond
 * two temperatures, and no copy. That makes it testable on its own, and it
 * keeps the rule in `generate.ts` down to the gates and the task it emits.
 *
 * The frost rule has no equivalent because a frost is one day: it looks at each
 * forecast day in turn and acts on the first that crosses a band. Heat only
 * counts when it persists, so the shape of the search is different even though
 * the channel and the urgency ladder are the same.
 */

/** A run of consecutive forecast days at or above a crop's heat onset. */
export interface HeatRun {
  /** The first day of the run, which is the day the shade has to be up by. */
  readonly startsOn: string;
  /** How many consecutive days the run holds for, counted inside the horizon. */
  readonly days: number;
  /** The highest daily maximum inside the run, which is the figure the task states. */
  readonly peakTemperatureC: number;
  /**
   * The last day the forecast still has this crop above its onset, which is the
   * day the spell ends on.
   *
   * The run is what makes the card fire and this is what it stands for. Shade
   * cloth goes over a bed before the run starts and comes off when the heat
   * breaks, so the job is one act over a stretch of days rather than one act a
   * morning, and the card's window runs to here.
   *
   * **A cool day inside the stretch does not end it.** Nobody takes the cloth
   * off for one mild Thursday and puts it back on Friday, so the spell is every
   * day out to the last hot one the forecast can see rather than the end of the
   * consecutive run that triggered it. Never earlier than the run's own last
   * day, because the run is hot throughout by definition.
   */
  readonly lastHotDay: string;
}

/**
 * True when one forecast day is hot enough to count towards a run.
 *
 * Both halves are read at the bottom of their curated band, which is the same
 * safety asymmetry the frost anchor applies: the sources disagree about where
 * the response starts and the earliest published onset is the one the gardener
 * is better off being told about.
 *
 * A crop whose sources make the response depend on the night as well has to
 * clear both, and the day is not counted otherwise. That is what keeps a hot
 * afternoon followed by a cool night out of a tomato's run, because the night
 * is when the plant recovers and the sources say so.
 */
function dayCounts(day: ForecastDay, heat: CropHeat): boolean {
  if (day.temperature_max_c < heat.day_max_temp_c.min) return false;
  const night = heat.night_min_temp_c;
  return night === undefined || day.temperature_min_c >= night.min;
}

/**
 * True where the second forecast row is the calendar day straight after the first.
 *
 * A run is a stretch of days and not a stretch of rows. A day the source gave an
 * incomplete reading for is dropped from the forecast rather than written down
 * as a day with no weather, so two rows can sit side by side in the list with a
 * day nobody forecast between them.
 */
function isTheNextDay(earlier: ForecastDay, later: ForecastDay): boolean {
  return formatIsoDate(addDays(parseIsoDate(earlier.date), 1)) === later.date;
}

/**
 * The run beginning at one position in the forecast, or null when there is none.
 *
 * A run has to be complete inside the horizon before it is reported. Two hot
 * days at the end of the forecast, with the third unknown, are two hot days and
 * not a shortened run: the engine never treats an absent day as a cool one.
 *
 * A day missing from the middle of the forecast ends the run for the same
 * reason, read the other way about. Walking the rows and counting them as days
 * would carry the run straight over the gap and state a spell that holds on a
 * day nothing forecast, which is the absent day read as a hot one.
 */
function runFrom(days: readonly ForecastDay[], start: number, heat: CropHeat): HeatRun | null {
  let length = 0;
  let peak = Number.NEGATIVE_INFINITY;
  let previous: ForecastDay | undefined;
  for (let index = start; index < days.length; index += 1) {
    const day = days[index];
    if (day === undefined || !dayCounts(day, heat)) break;
    if (previous !== undefined && !isTheNextDay(previous, day)) break;
    length += 1;
    peak = Math.max(peak, day.temperature_max_c);
    previous = day;
  }
  if (length < HEAT_RUN_DAYS) return null;

  const first = days[start];
  if (first === undefined) return null;
  return {
    startsOn: first.date,
    days: length,
    peakTemperatureC: peak,
    lastHotDay: lastHotDayFrom(days, start, heat),
  };
}

/**
 * The last day from one position onward that is still at or above the onset.
 *
 * The spell's far end. It walks the whole remaining forecast rather than
 * stopping at the first cool day, which is what lets one mild morning sit inside
 * a spell instead of ending it.
 *
 * @param days - The forecast, already truncated to the trustworthy horizon.
 * @param start - The position the run begins at, which is hot by definition.
 * @param heat - The crop's curated heat group.
 * @returns The date of the last hot day, never earlier than the run's own first.
 */
function lastHotDayFrom(days: readonly ForecastDay[], start: number, heat: CropHeat): string {
  let last = days[start]?.date ?? '';
  for (let index = start + 1; index < days.length; index += 1) {
    const day = days[index];
    if (day !== undefined && dayCounts(day, heat)) last = day.date;
  }
  return last;
}

/**
 * The first run of hot days in a forecast, or null when there is none.
 *
 * The first rather than the worst, deliberately. A later and hotter run does
 * not change what the gardener does this week, and an interrupt that skipped
 * past the run starting tomorrow to warn about one on Friday would be arriving
 * after the damage.
 *
 * @param days - The forecast, already truncated to the trustworthy horizon.
 * @param heat - The crop's curated heat group.
 * @returns The run, or null when no run of the required length fits inside the
 *          forecast.
 */
export function firstHeatRun(days: readonly ForecastDay[], heat: CropHeat): HeatRun | null {
  for (let start = 0; start < days.length; start += 1) {
    const run = runFrom(days, start, heat);
    if (run !== null) return run;
  }
  return null;
}
