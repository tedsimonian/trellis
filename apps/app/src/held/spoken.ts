import type {
  CalendarDay,
  HardeningWaitsForWeatherReason,
  HeldReasonKind,
  RainCoversWateringReason,
  RainFellReason,
  SowingOpensReason,
  SowingRange,
  TooLateToCropReason,
  SowingShutReason,
} from '@trellis/domain';

import { crossesAYear, dayAndMonth, dayMonthAndYear, daysBetween, yearOf } from '../model/calendar';
import { sentenceCase } from '../model/words';

const SHORTEST_WINDOW_DAYS = 7;

export function isNextYear(day: CalendarDay, today: CalendarDay): boolean {
  const year = yearOf(day);
  const thisYear = yearOf(today);
  return year !== null && thisYear !== null && year > thisYear;
}

type SowingRanges = Pick<SowingOpensReason, 'indoors' | 'outdoors'>;

function longEnough(range: SowingRange | null): SowingRange | null {
  if (range === null) return null;
  const span = daysBetween(range.opens_on, range.last_sowing_on);
  return span === null || span < SHORTEST_WINDOW_DAYS ? null : range;
}

function inTheYear(sentence: string, opensOn: CalendarDay, today: CalendarDay): string {
  return isNextYear(opensOn, today) ? `Next year, ${sentence}` : sentenceCase(sentence);
}

export function sowingWindowLine(ranges: SowingRanges, today: CalendarDay): string | null {
  const indoors = longEnough(ranges.indoors);
  const outdoors = longEnough(ranges.outdoors);
  const days = [indoors, outdoors].flatMap((range) =>
    range === null ? [] : [range.opens_on, range.last_sowing_on],
  );
  const spoken = crossesAYear(days) ? dayMonthAndYear : dayAndMonth;
  const span = (range: SowingRange): string =>
    `from ${spoken(range.opens_on)} to ${spoken(range.last_sowing_on)}`;
  if (indoors !== null && outdoors !== null) {
    const start = inTheYear(`start the seeds indoors ${span(indoors)}.`, indoors.opens_on, today);
    return `${start} Sow it outdoors ${span(outdoors)}.`;
  }
  if (indoors !== null) {
    return inTheYear(`you can start the seeds indoors ${span(indoors)}.`, indoors.opens_on, today);
  }
  if (outdoors !== null) {
    return inTheYear(`you can sow it ${span(outdoors)}.`, outdoors.opens_on, today);
  }
  return null;
}

function sowingOpensLine(reason: SowingOpensReason, today: CalendarDay): string {
  const range = sowingWindowLine(reason, today);
  if (range !== null) return range;
  const starts = `the time to sow it starts on ${dayAndMonth(reason.opens_on)}.`;
  return inTheYear(starts, reason.opens_on, today);
}

function sowingShutLine(reason: SowingShutReason): string {
  const ended = `The time to sow it ended on ${dayAndMonth(reason.shut_on)}.`;
  return reason.next_chance_on === null
    ? `${ended} I don't have another date for it.`
    : `${ended} The next chance is ${dayAndMonth(reason.next_chance_on)}.`;
}

const RAIN_HORIZON_IS_TODAY = 1;

const RAIN_COVERS_WATERING_TODAY = "today's rain is enough water";

const RAIN_FELL_YESTERDAY = "yesterday's rain";

const RAIN_TODAY = "today's rain";

function gaugeRainLine(reason: RainFellReason): string {
  const since =
    reason.days === RAIN_HORIZON_IS_TODAY ? 'yesterday' : `in the last ${String(reason.days)} days`;
  if (reason.forecast_days === 0) return `your gauge measured enough rain ${since}`;
  const ahead =
    reason.forecast_days === RAIN_HORIZON_IS_TODAY
      ? RAIN_TODAY
      : `rain in the next ${String(reason.forecast_days)} days`;
  return `your gauge measured rain ${since} and ${ahead} will be enough water`;
}

const HARDENING_WAITS_FOR_WEATHER = {
  frost: 'No hardening off tonight. Frost is likely.',
  cold_night: "No hardening off tonight. It's too cold for the plants to stay out.",
  cold_day: "No hardening off today. It's too cold for the plants to go out.",
  rain: 'No hardening off today. Heavy rain is forecast.',
  frost_unknown: "No hardening off tonight. The forecast doesn't say if it will freeze.",
  warmth_unknown: "No hardening off today. The forecast doesn't say if it will be warm enough.",
} as const satisfies Record<HardeningWaitsForWeatherReason['cause'], string>;

type HeldSentenceTable = Readonly<Record<HeldReasonKind, unknown>>;

export const HELD_SENTENCE = {
  sowing_opens: sowingOpensLine,

  sowing_shut: sowingShutLine,

  rain_covers_watering: (reason: RainCoversWateringReason): string =>
    reason.forecast_days === RAIN_HORIZON_IS_TODAY
      ? RAIN_COVERS_WATERING_TODAY
      : `rain in the next ${String(reason.forecast_days)} days will be enough water`,

  rain_fell: (reason: RainFellReason): string => {
    if (reason.measured_by === 'gauge') return gaugeRainLine(reason);
    const fell =
      reason.days === RAIN_HORIZON_IS_TODAY
        ? RAIN_FELL_YESTERDAY
        : `rain in the last ${String(reason.days)} days`;
    if (reason.forecast_days === 0) return `${fell} was enough water`;
    const ahead =
      reason.forecast_days === RAIN_HORIZON_IS_TODAY
        ? RAIN_TODAY
        : `rain in the next ${String(reason.forecast_days)} days`;
    return `${fell} and ${ahead} will be enough water`;
  },

  sowing_waits_for_warmth: (): string => 'Waiting for the soil to warm up before sowing.',

  sowing_waits_for_cooler_days: (): string => 'Waiting for the heat to pass before sowing.',

  plant_out_waits_for_warm_nights: (): string => 'Waiting for warmer nights before planting out.',

  hardening_waits_for_weather: (reason: HardeningWaitsForWeatherReason): string =>
    HARDENING_WAITS_FOR_WEATHER[reason.cause],

  watered_recently: null,

  list_opens: null,

  too_late_to_crop: (reason: TooLateToCropReason): string =>
    `It's too late this year. It needs ${String(reason.needs_days)} days from transplanting, and I count ${String(reason.left_days)} before the first frost.`,
} satisfies HeldSentenceTable;
