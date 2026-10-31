import type {
  CalendarDay,
  HeldReasonKind,
  RainCoversWateringReason,
  RainFellReason,
  SowingOpensReason,
  TooLateToCropReason,
  SowingShutReason,
} from '@trellis/domain';

import { crossesAYear, dayAndMonth, dayMonthAndYear, daysBetween } from '../model/calendar';

const SHORTEST_WINDOW_DAYS = 7;

export function sowingWindowLine(opensOn: CalendarDay, lastDay: CalendarDay): string | null {
  const span = daysBetween(opensOn, lastDay);
  if (span === null || span < SHORTEST_WINDOW_DAYS) return null;
  const spoken = crossesAYear([opensOn, lastDay]) ? dayMonthAndYear : dayAndMonth;
  return `You can sow it from ${spoken(opensOn)} to ${spoken(lastDay)}.`;
}

function sowingOpensLine(reason: SowingOpensReason): string {
  return (
    sowingWindowLine(reason.opens_on, reason.last_sowing_on) ??
    `The time to sow it starts on ${dayAndMonth(reason.opens_on)}.`
  );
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

type HeldSentenceTable = Readonly<Record<HeldReasonKind, unknown>>;

export const HELD_SENTENCE = {
  sowing_opens: sowingOpensLine,

  sowing_shut: sowingShutLine,

  rain_covers_watering: (reason: RainCoversWateringReason): string =>
    reason.forecast_days === RAIN_HORIZON_IS_TODAY
      ? RAIN_COVERS_WATERING_TODAY
      : `rain in the next ${String(reason.forecast_days)} days will be enough water`,

  rain_fell: (reason: RainFellReason): string => {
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

  watered_recently: null,

  list_opens: null,

  too_late_to_crop: (reason: TooLateToCropReason): string =>
    `It's too late this year. It needs ${String(reason.needs_days)} days from transplanting, and I count ${String(reason.left_days)} before the first frost.`,
} satisfies HeldSentenceTable;
