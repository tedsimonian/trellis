import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../store/season';

import { shadingsFrom } from '../store/shaded';

export function useShadedBeds(): void {
  const { shade } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    shade(shadingsFrom(season, log), today);
  });
}
