import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../use-season';

import { shadingsFrom } from './shaded';

export function useShadedBeds(): void {
  const { shade } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    shade(shadingsFrom(season, log), today);
  });
}
