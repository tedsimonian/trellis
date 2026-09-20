import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../store/season';

import { stockingsFrom } from '../store/stocked';

export function useStockedSupplies(): void {
  const { stock } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    stock(stockingsFrom(season, log), today);
  });
}
