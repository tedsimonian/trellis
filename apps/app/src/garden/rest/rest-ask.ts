import type { RestAsk } from '../../model/notice';
import {
  I_STOPPED_WHILE_YOU_WERE_AWAY,
  jobsHandedOverLine,
  NO_I_AM_STILL_TENDING,
  NO_LEAVE_IT_RESTING,
  ONLY_YOU_KNOW_WHAT_IS_OUT_THERE,
  ONLY_YOU_KNOW_WHICH,
  pickItUpLine,
  RESTING_CHANGES_NOTHING,
  shallIRestLine,
  YES_LET_IT_REST,
  YES_PICK_IT_UP,
} from '../copy';

export interface RestAskWords {
  readonly heading: string;
  readonly lines: readonly string[];
  readonly yes: string;
  readonly no: string;
}

export function restAskWords(ask: RestAsk): RestAskWords {
  if (ask.kind === 'comingBack') {
    return {
      heading: pickItUpLine(ask.comingBack.spaceName),
      lines: [`${I_STOPPED_WHILE_YOU_WERE_AWAY} ${ONLY_YOU_KNOW_WHAT_IS_OUT_THERE}`],
      yes: YES_PICK_IT_UP,
      no: NO_LEAVE_IT_RESTING,
    };
  }
  return {
    heading: shallIRestLine(ask.offer.spaceName),
    lines: [
      `${jobsHandedOverLine(ask.offer.jobs, ask.offer.since)} ${ONLY_YOU_KNOW_WHICH}`,
      RESTING_CHANGES_NOTHING,
    ],
    yes: YES_LET_IT_REST,
    no: NO_I_AM_STILL_TENDING,
  };
}
