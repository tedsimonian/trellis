import { addDays, differenceInDays, formatIsoDate, parseIsoDate } from './clock.js';
import type { Forecast, ForecastDay } from './weather.js';

/**
 * The forecast as a rule reads it, which is by the calendar and never by
 * position.
 *
 * `Forecast.days` is an array because that is what a recording is: rows in the
 * order the source supplied them, written to a file, stored on a device and
 * parsed back. What a rule wants from it is never a row's place in that list.
 * It wants the row for a day, the day after a day, how far the recording
 * reaches, or a stretch between two dates. Those are calendar questions, and
 * every one of them has a wrong answer that an array will happily give: the
 * first row is not today, the last row is not where a plan starts, and the row
 * after this one is not tomorrow.
 *
 * Three separate review rounds found three separate readings of a position as a
 * calendar fact, and each was closed at its own call site while the next one
 * stayed writable. **This type is what closes the family**, by holding the rows
 * where nothing can index them: a reader that wants a day has to name the day.
 *
 * A day the source gave an incomplete reading for is missing from the series
 * rather than written down as a day with no weather, which is what makes the
 * difference live rather than theoretical: a forecast issued this morning can
 * open on tomorrow, and a day can be missing from the middle of a week.
 */
export interface ForecastDays {
  /**
   * The row for one calendar date, or nothing where the forecast holds none.
   *
   * @param date - The calendar date, as `YYYY-MM-DD` in the garden's own zone.
   * @returns That day's row, or undefined.
   */
  on(date: string): ForecastDay | undefined;
  /**
   * The row for the calendar day after this one, or nothing where there is none.
   *
   * **Adjacency is computed here rather than assumed**, which is the whole of
   * why it is a method. Two rows sitting side by side in a recording can be two
   * days apart, so a walk that wants a run of consecutive days has to ask the
   * calendar for the next one and be told when it is not there.
   *
   * @param date - The day already in hand, as `YYYY-MM-DD`.
   * @returns The next calendar day's row, or undefined where the forecast holds
   *          no row for it, gap and far end alike.
   */
  dayAfter(date: string): ForecastDay | undefined;
  /**
   * The last date this forecast holds a row for, or nothing where it holds none.
   *
   * The far end of the recording, which is how far a plan may read weather. It
   * is deliberately the only end this type will state: the near end of a
   * recording is not where anything starts, and a plan's own first day is the
   * caller's to say. See `SeasonInput.from` in `packages/task-engine`.
   *
   * @returns That date, or undefined for a forecast holding no days at all.
   */
  lastDateHeld(): string | undefined;
  /**
   * Every row between two dates, both ends included, as a stretch of calendar.
   *
   * @param from - The first date of the stretch, as `YYYY-MM-DD`.
   * @param to - The last date of the stretch, as `YYYY-MM-DD`.
   * @returns The stretch, which states its own span in days rather than leaving
   *          a caller to count rows.
   */
  spanning(from: string, to: string): ForecastSpan;
  /**
   * The same forecast with everything outside two dates left out.
   *
   * @param from - The first date to keep, as `YYYY-MM-DD`.
   * @param to - The last date to keep, as `YYYY-MM-DD`.
   * @returns A forecast series over that stretch alone.
   */
  narrowedTo(from: string, to: string): ForecastDays;
  /**
   * Every row the forecast holds, oldest first.
   *
   * An iterable and never an array, so a walk can read the days in turn and
   * still cannot ask which one is first, which one is last, or what sits beside
   * one of them. A walk that wants the day beside one asks `dayAfter`.
   *
   * @returns The rows, in date order.
   */
  inDateOrder(): Iterable<ForecastDay>;
}

/**
 * A stretch of calendar, and the forecast rows standing inside it.
 *
 * **The stretch is the dates and never the rows**, which is the distinction the
 * whole type exists for. A caller asks for a run of days and is told how far
 * the forecast really reached inside it, so a figure summed over two rows is
 * never stated as covering two days when the day between them is missing.
 */
export interface ForecastSpan {
  /**
   * How many calendar days this stretch really reaches, counted inclusively
   * from the date it opens on to the furthest row inside it, and nought where
   * it holds none.
   *
   * **A span and never a count of rows**, because the two part the moment a day
   * inside the stretch is missing from the forecast: three days of calendar can
   * come back as two rows, and "20 mm of rain is forecast over the next 2 days"
   * then tells a gardener the rain arrives a day sooner than the forecast says.
   * That is a figure no source supplies reaching a gardener, which is the one
   * thing this whole type exists to stop.
   *
   * The furthest row rather than the date asked for, because a forecast that
   * stops part way through the stretch reached only as far as it reached, and
   * saying otherwise would claim a silence as a reading.
   */
  readonly daysReached: number;
  /**
   * The dates the forecast really holds a row for inside the stretch, in order.
   *
   * Shorter than the stretch where the forecast runs out first, and shorter
   * again where a day inside it is missing, which is why neither is read as the
   * other.
   */
  readonly datesHeld: readonly string[];
  /**
   * What the rows inside the stretch add up to, in millimetres.
   *
   * Summed over the rows that are really there, which is what makes
   * `daysReached` the figure that has to travel beside it.
   */
  readonly rainfallMm: number;
}

/**
 * A forecast whose days a rule may read, which is the wire shape with its rows
 * put behind the calendar.
 *
 * Everything else the wire carries is unchanged and travels with it, so a field
 * added to `Forecast` reaches this without anything being written twice. The
 * two are deliberately not assignable to each other in either direction: a
 * recording is a list of rows and a reading is a series of days, and the seam
 * between them is `readForecast`.
 */
export type ForecastReading = Omit<Forecast, 'days'> & { readonly days: ForecastDays };

/** The calendar day after one date, as `YYYY-MM-DD`. */
function nextDate(date: string): string {
  return formatIsoDate(addDays(parseIsoDate(date), 1));
}

/**
 * Puts a recording's rows behind the calendar.
 *
 * The rows are taken in date order and **one date is answered by one row**,
 * which is the first row the source supplied for it and is what `find` over the
 * array answered before this type existed. The rule is held once, over the rows
 * every reader shares, rather than per reader: a date answered by one row here
 * and by two rows in a stretch would put a rainfall total no source supplied in
 * front of a gardener, which is the exact figure this type exists to make
 * unwritable.
 *
 * @param rows - The forecast's own rows, as the source supplied them.
 * @returns The same days, reachable by date alone.
 */
export function forecastDays(rows: readonly ForecastDay[]): ForecastDays {
  const byDate = new Map<string, ForecastDay>();
  for (const row of [...rows].sort((left, right) => left.date.localeCompare(right.date))) {
    if (!byDate.has(row.date)) byDate.set(row.date, row);
  }
  const ordered = [...byDate.values()];

  const days: ForecastDays = {
    on: (date) => byDate.get(date),
    dayAfter: (date) => byDate.get(nextDate(date)),
    lastDateHeld: () => ordered.at(-1)?.date,
    narrowedTo: (from, to) =>
      forecastDays(ordered.filter((row) => row.date >= from && row.date <= to)),
    inDateOrder: () => ordered,
    spanning: (from, to) => {
      const inside = ordered.filter((row) => row.date >= from && row.date <= to);
      const furthest = inside.at(-1)?.date;
      return {
        daysReached:
          furthest === undefined
            ? 0
            : differenceInDays(parseIsoDate(from), parseIsoDate(furthest)) + 1,
        datesHeld: inside.map((row) => row.date),
        rainfallMm: inside.reduce((total, row) => total + row.precipitation_mm, 0),
      };
    },
  };
  return days;
}

/**
 * The seam between a recording and a reading of it.
 *
 * Called once where a forecast enters the engine, so that nothing downstream
 * holds the array at all: the whole guard is that a rule never has a list to
 * index in the first place.
 *
 * @param forecast - The forecast as it was fetched, recorded or stored.
 * @returns The same forecast, with its days reachable only by the calendar.
 */
export function readForecast(forecast: Forecast): ForecastReading {
  const { days, ...rest } = forecast;
  return { ...rest, days: forecastDays(days) };
}
