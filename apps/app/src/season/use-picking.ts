import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../use-season';

import { pickingAnswersFrom } from './picking';

export function usePickingAnswers(): void {
  const { pick } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    pick(pickingAnswersFrom(season, log), today);
  });
}
