import type { HeldReasonKind, RainCoversWateringReason, SowingOpensReason } from '@trellis/domain';

import { dayAndMonth } from '../model/calendar';
import { countWord } from '../model/words';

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
      : `rain in the next ${countWord(reason.forecast_days)} days covers the watering`,

  watered_recently: null,

  list_opens: null,
} satisfies HeldSentenceTable;
