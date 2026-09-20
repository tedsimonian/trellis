import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../store/season';

import { wateringsFrom } from './watered';

export function useWateredPlants(): void {
  const { water } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    water(wateringsFrom(season, log), today);
  });
}
