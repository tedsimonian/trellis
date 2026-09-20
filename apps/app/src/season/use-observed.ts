import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../store/season';

import { observationsFrom } from './observed';

export function useObservedPlantings(): void {
  const { observe } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    observe(observationsFrom(season, log), today);
  });
}
