import { useClock } from '../../device/use-clock';
import { deviceDateOf } from '../../model/calendar';
import type { RestNotice } from '../../model/notice';
import { useAnswerLog } from '../../store/answer-log';
import { useSeason } from '../../store/season';
import { comingBackQuestion } from './coming-back';
import { gardenRestOffer } from './offer-to-rest';

export function useRestNotice(): RestNotice {
  const season = useSeason();
  const clock = useClock();
  const log = useAnswerLog().shown;
  const today = deviceDateOf(clock);
  return {
    offer:
      log === null
        ? null
        : gardenRestOffer({ spaces: season.spaces, days: season.days, log, today }),
    comingBack: comingBackQuestion(season.spaces),
  };
}
