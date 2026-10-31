import type {
  HeldReasonKind,
  RainCoversWateringReason,
  RainFellReason,
  SowingOpensReason,
  TooLateToCropReason,
  SowingShutReason,
} from '@trellis/domain';

import { dayAndMonth } from '../model/calendar';

export function notSownUntilLine(opensOn: string, lastDay: string): string {
  return `You can sow it from ${opensOn} to ${lastDay}.`;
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
  sowing_opens: (reason: SowingOpensReason): string =>
    notSownUntilLine(dayAndMonth(reason.opens_on), dayAndMonth(reason.last_sowing_on)),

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
