import type { DayScreenModel } from '../../day/day-screen-model';
import type { DayHandle } from '../../day/use-day';
import { NoticeStrip } from '../../garden/notice-strip';
import { RestAskCard } from '../../garden/rest/rest-ask-card';
import type { RestAskAnswers } from '../../garden/rest/use-rest-ask';
import { SetupCardsView, type SetupCards } from './setup-cards-view';

export function DayNotice({
  screen,
  day,
  askAnswers,
  cards,
}: {
  readonly screen: DayScreenModel;
  readonly day: DayHandle;
  readonly askAnswers: RestAskAnswers;
  readonly cards: SetupCards;
}): React.JSX.Element {
  const ask = screen.ask;
  return (
    <>
      {screen.notice === null ? null : (
        <NoticeStrip notice={screen.notice} onRetry={day.retry} today={day.today} />
      )}
      {ask === null ? null : (
        <RestAskCard
          ask={ask}
          onNo={() => {
            askAnswers.no(ask);
          }}
          onYes={() => {
            askAnswers.yes(ask);
          }}
        />
      )}
      <SetupCardsView {...cards} />
    </>
  );
}
