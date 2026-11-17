import type { DayScreenModel } from '../../day/day-screen-model';
import type { DayHandle } from '../../day/use-day';
import { closeKeptGardenNote, useKeptGardenNote } from '../../account/kept-garden-note';
import { ADD_A_SPACE } from '../../garden/copy';
import { KEPT_YOUR_GARDEN } from '../../sign-in/copy';
import { Callout } from '../../ui/callout';
import { RestAskCard } from '../../garden/rest/rest-ask-card';
import type { RestAskAnswers } from '../../garden/rest/use-rest-ask';
import { NoticeStrip } from '../../garden/notice-strip';
import { SetupCardsView, type SetupCards } from './setup-cards-view';

export function DayNotice({
  screen,
  day,
  onAddSpace,
}: {
  readonly screen: DayScreenModel;
  readonly day: DayHandle;
  readonly onAddSpace: () => void;
}): React.JSX.Element {
  const keptGarden = useKeptGardenNote();
  return (
    <>
      {keptGarden ? (
        <Callout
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
    </>
  );
}

export function DaySetup({ cards }: { readonly cards: SetupCards }): React.JSX.Element {
  return <SetupCardsView {...cards} />;
}

export function DayAsk({
  screen,
  askAnswers,
}: {
  readonly screen: DayScreenModel;
  readonly askAnswers: RestAskAnswers;
}): React.JSX.Element | null {
  const ask = screen.ask;
  if (ask === null) return null;
  return (
    <RestAskCard
      ask={ask}
      onNo={() => {
        askAnswers.no(ask);
      }}
      onYes={() => {
        askAnswers.yes(ask);
      }}
    />
  );
}
