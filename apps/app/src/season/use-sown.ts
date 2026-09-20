import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../store/season';

import { sowingsFrom } from '../store/sown';

export function useSownPlantings(): void {
  const { sow } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    sow(sowingsFrom(season, log), today);
  });
}
