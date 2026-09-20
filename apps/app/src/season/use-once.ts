import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../store/season';

import { oneTimeJobsFrom } from '../store/once';

export function useSettledJobs(): void {
  const { settle } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    settle(oneTimeJobsFrom(season, log), today);
  });
}
