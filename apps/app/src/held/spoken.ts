import type {
  HeldReasonKind,
  RainCoversWateringReason,
  SowingOpensReason,
  TooLateToCropReason,
} from '@trellis/domain';

import { dayAndMonth } from '../model/calendar';

export function notSownUntilLine(opensOn: string, lastDay: string): string {
  return `I will not sow it until ${opensOn}, and I will take no sowing after ${lastDay}.`;
}

const RAIN_HORIZON_IS_TODAY = 1;

const RAIN_COVERS_WATERING_TODAY = 'rain today covers the watering';

type HeldSentenceTable = Readonly<Record<HeldReasonKind, unknown>>;

export const HELD_SENTENCE = {
  sowing_opens: (reason: SowingOpensReason): string =>
    notSownUntilLine(dayAndMonth(reason.opens_on), dayAndMonth(reason.last_sowing_on)),

  rain_covers_watering: (reason: RainCoversWateringReason): string =>
    reason.forecast_days === RAIN_HORIZON_IS_TODAY
      ? RAIN_COVERS_WATERING_TODAY
      : `rain in the next ${String(reason.forecast_days)} days covers the watering`,

  watered_recently: null,

  list_opens: null,

  too_late_to_crop: (reason: TooLateToCropReason): string =>
    `It's too late this year. It needs ${String(reason.needs_days)} days from planting out, and I count ${String(reason.left_days)} before the first frost.`,
} satisfies HeldSentenceTable;
