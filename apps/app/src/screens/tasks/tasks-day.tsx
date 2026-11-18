import type { UnitPreferences } from '@trellis/domain';
import { View } from 'react-native';

import { askOn, noticeOn } from '../../day/day-screen-model';
import type { TaskWaysOut } from '../../day/task-on-the-day';
import type { DayHandle } from '../../day/use-day';
import { usePlanMoved } from '../../day/use-plan-moved';
import { useRestOffered } from '../../day/use-rest-offered';
import { useSetupCard } from '../../day/use-setup-card';
import { gardenOf } from '../../garden/garden';
import { planYearCall } from '../../garden/plan-this-year';
import { useRestAskAnswers } from '../../garden/rest/use-rest-ask';
import { planterLine, planterQuestion, unansweredPlantingIds } from '../../garden/space-setup';
import { useSeasonSheet } from '../../season/use-sheet';
import { PLANTERS_NOTED } from '../../garden/containers/copy';
import { useSeasonStore } from '../../store/season';
import { useSnackbar, type SaySnackbar } from '../../ui/snackbar';
import { useThemed } from '../../ui/theme';
import { DayView } from './day-view';
import { TASKS_THEMES } from './styles';

export interface TasksScreenProps {
  readonly units: UnitPreferences;
  readonly onOpenGarden: () => void;
  readonly onAddSpace: () => void;
  readonly onOpenSetup: (spaceId: string) => void;
  readonly onPlanYear: (spaceId: string) => void;
  readonly onOpenPlant: (spaceId: string, plantingId: string) => void;
  readonly onResume: (spaceId: string) => void;
  readonly waysOut: TaskWaysOut;
  readonly showing: boolean;
}

function sayNoted(say: SaySnackbar, noted: string | null): void {
  if (noted !== null) say(noted);
}

export function TasksDay({
  day,
  units,
  onResume,
  showing,
  ...dayView
}: TasksScreenProps & { readonly day: DayHandle }): React.JSX.Element {
  const styles = useThemed(TASKS_THEMES);
  const sheet = useSeasonSheet(units);
  const screen = day.screen;
  const askAnswers = useRestAskAnswers(onResume);
  const store = useSeasonStore();
  const say = useSnackbar();
  const planters = planterQuestion(gardenOf(day.season), units);
  const setupCard = useSetupCard(day.today, unansweredPlantingIds(gardenOf(day.season), units));
  usePlanMoved(noticeOn(screen), day.today, showing);
  useRestOffered(askOn(screen), day.today, showing);

  if (screen === null) return <View style={styles.page} />;

  return (
    <DayView
      {...dayView}
      askAnswers={askAnswers}
      onResume={onResume}
      day={day}
      key={screen.date}
      cards={{
        planters: setupCard.onTasks ? planters : null,
        settledPlanters: setupCard.settled ? planterLine(gardenOf(day.season), units) : null,
        planYear: planYearCall(gardenOf(day.season), day.today),
        onOpenSetup: dayView.onOpenSetup,
        onPlanYear: dayView.onPlanYear,
        onAnswerPlanters: (mark) => {
          for (const unanswered of planters?.unanswered ?? []) {
            store.setSupplyMark(unanswered, 'container', mark);
          }
          sayNoted(say, PLANTERS_NOTED[mark]);
        },
        onHideSetup: setupCard.hide,
      }}
      screen={screen}
      sheet={sheet}
      units={units}
    />
  );
}
