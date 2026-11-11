import type { DayScreenModel } from '../../day/day-screen-model';
import type { DayHandle } from '../../day/use-day';
import { closeKeptGardenNote, useKeptGardenNote } from '../../account/kept-garden-note';
import { ADD_A_SPACE } from '../../garden/copy';
import { KEPT_YOUR_GARDEN } from '../../sign-in/copy';
import { Band } from '../../ui/band';
import { NoticeStrip } from '../../garden/notice-strip';
import { RestAskCard } from '../../garden/rest/rest-ask-card';
import type { RestAskAnswers } from '../../garden/rest/use-rest-ask';
import { SetupCardsView, type SetupCards } from './setup-cards-view';

export function DayNotice({
  screen,
  day,
  askAnswers,
  cards,
  onAddSpace,
}: {
  readonly screen: DayScreenModel;
  readonly day: DayHandle;
  readonly askAnswers: RestAskAnswers;
  readonly cards: SetupCards;
  readonly onAddSpace: () => void;
}): React.JSX.Element {
  const ask = screen.ask;
  const keptGarden = useKeptGardenNote();
  return (
    <>
      {keptGarden ? (
        <Band
          action={{ label: ADD_A_SPACE, onPress: onAddSpace }}
          hue="rest"
          mark="leaf"
          onClose={closeKeptGardenNote}
          sentence={KEPT_YOUR_GARDEN}
        />
      ) : null}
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
