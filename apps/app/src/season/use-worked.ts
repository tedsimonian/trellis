import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../store/season';

import { workDoneFrom } from '../store/worked';

export function useWorkedPlantings(): void {
  const { work } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    work(workDoneFrom(season, log), today);
  });
}
