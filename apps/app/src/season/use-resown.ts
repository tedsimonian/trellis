import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../store/season';

import { resowingsFrom } from '../store/resown';

export function useResownPlantings(): void {
  const { resow } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    resow(resowingsFrom(season, log), today);
  });
}
