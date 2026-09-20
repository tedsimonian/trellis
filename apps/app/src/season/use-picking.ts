import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../store/season';

import { pickingAnswersFrom } from '../store/picking';

export function usePickingAnswers(): void {
  const { pick } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    pick(pickingAnswersFrom(season, log), today);
  });
}
