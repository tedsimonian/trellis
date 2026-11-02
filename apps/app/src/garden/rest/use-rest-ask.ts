import { deviceDateOf } from '../../model/calendar';
import type { RestAsk } from '../../model/notice';
import { useClock } from '../../device/use-clock';
import { useSeasonStore } from '../../store/season';

export interface RestAskAnswers {
  readonly yes: (ask: RestAsk) => void;
  readonly no: (ask: RestAsk) => void;
}

export function useRestAskAnswers(onResume: (spaceId: string) => void): RestAskAnswers {
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  return {
    yes: (ask) => {
      if (ask.kind === 'comingBack') onResume(ask.comingBack.spaceId);
      else store.rest(ask.offer.spaceId, today, today);
    },
    no: (ask) => {
      if (ask.kind === 'comingBack') {
        store.rest(ask.comingBack.spaceId, ask.comingBack.since, today);
      } else {
        store.sayStillTending(ask.offer.spaceId, today);
      }
    },
  };
}
