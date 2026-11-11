import type { UnitPreferences } from '@trellis/domain';
import { View } from 'react-native';

import { askOn, noticeOn } from '../../day/day-screen-model';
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
import type { Removal } from '../../model/what-goes';
import { useThemed } from '../../ui/theme';
import { DayView } from './day-view';
import { TASKS_THEMES } from './styles';

export interface TasksScreenProps {
  readonly units: UnitPreferences;
  readonly onOpenGarden: () => void;
  readonly onAddSpace: () => void;
  readonly onOpenSetup: (spaceId: string) => void;
  readonly onPlanYear: (spaceId: string) => void;
  readonly onOpenTask: (taskId: string) => void;
  readonly onOpenPlant: (spaceId: string, plantingId: string) => void;
  readonly onResume: (spaceId: string) => void;
  readonly onMovePlant: (taskId: string) => void;
  readonly onTakeOut: (removal: Removal) => void;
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
  ...waysOut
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
      {...waysOut}
      askAnswers={askAnswers}
      onResume={onResume}
      day={day}
      key={screen.date}
      cards={{
        planters: setupCard.onTasks ? planters : null,
        settledPlanters: setupCard.settled ? planterLine(gardenOf(day.season), units) : null,
        planYear: planYearCall(gardenOf(day.season), day.today),
        onOpenSetup: waysOut.onOpenSetup,
        onPlanYear: waysOut.onPlanYear,
        onAnswerPlanters: (mark) => {
          for (const unanswered of planters?.unanswered ?? []) {
            store.setSupplyMark(unanswered.spaceId, unanswered.plantingId, 'container', mark);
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
