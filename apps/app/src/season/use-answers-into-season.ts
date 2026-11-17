import { useNewAnswers } from '../answer-sync/use-new-answers';
import { useSeasonStore } from '../store/season';

import { observationsFrom } from '../store/observed';
import { oneTimeJobsFrom } from '../store/once';
import { pickingAnswersFrom } from '../store/picking';
import { resowingsFrom } from '../store/resown';
import { shadingsFrom } from '../store/shaded';
import { sowingsFrom } from '../store/sown';
import { stockingsFrom } from '../store/stocked';
import { wateringsFrom } from '../store/watered';
import { workDoneFrom } from '../store/worked';

export function useAnswersIntoSeason(): void {
  const { sow, stock, observe, resow, work, markOneTimeJobsDone, pick, water, shade } =
    useSeasonStore();

  useNewAnswers((season, log, today, cards) => {
    sow(sowingsFrom(season, log), today);
    stock(stockingsFrom(season, log), today);
    observe(observationsFrom(season, log), today);
    resow(resowingsFrom(log), today);
    work(workDoneFrom(season, log, cards), today);
    markOneTimeJobsDone(oneTimeJobsFrom(season, log), today);
    pick(pickingAnswersFrom(season, log, cards), today);
    water(wateringsFrom(season, log), today);
    shade(shadingsFrom(season, log), today);
  });
}
