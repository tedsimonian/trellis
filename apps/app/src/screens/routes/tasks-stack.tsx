import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';

import { useAccount } from '../../account/account';
import { moveOfferedBy } from '../../day/moving';
import { theDayStillCarries } from '../../day/still-carries';
import { TAB_LABELS } from '../../day/copy';
import { useDay } from '../../day/use-day';
import { moveScreenModel } from '../../garden/move';
import { useRestNotice } from '../../garden/rest/use-rest-notice';
import { useResume } from '../../garden/use-resume';
import { useSeasonStore } from '../../store/season';
import { BACK } from '../../ui/copy';
import { MissingAnswerScreen } from '../missing-answer-screen';
import { MoveScreen } from '../move-screen';
import { TaskDetailScreen } from '../task-detail-screen';
import { TasksScreen } from '../tasks/tasks-screen';
import type { TabParamList, TasksStackParamList } from './params';
import { SpaceSetupRoute } from './space-setup-route';
import { ResumeView } from './resume-view';
import { useOpenRemoval } from './use-open-removal';

const TasksStack = createNativeStackNavigator<TasksStackParamList>();

/**
 * Shows the day screen in the tasks tab. React Navigation keeps a tab mounted behind the one the gardener moved to, so `useIsFocused` is what says this screen is the one on the glass.
 */
function DayScreenRoute({
  navigation,
}: NativeStackScreenProps<TasksStackParamList, 'Tasks'>): React.JSX.Element {
  const { units } = useAccount();
  const tabs = useNavigation<BottomTabNavigationProp<TabParamList>>();
  const showing = useIsFocused();
  const openRemoval = useOpenRemoval();
  const resume = useResume((spaceId) => {
    navigation.navigate('Resume', { spaceId });
  });
  return (
    <TasksScreen
      onOpenGarden={() => {
        tabs.navigate('Garden');
      }}
      onAddSpace={() => {
        tabs.navigate('Garden', { screen: 'AddSpace', initial: false });
      }}
      onOpenSetup={(spaceId) => {
        navigation.navigate('Setup', { spaceId });
      }}
      onPlanYear={(spaceId) => {
        tabs.navigate('Garden', { screen: 'AddPlanting', params: { spaceId }, initial: false });
      }}
      onMovePlant={(taskId) => {
        navigation.navigate('Move', { taskId });
      }}
      onResume={resume}
      onOpenTask={(taskId) => {
        navigation.navigate('Task', { taskId });
      }}
      onOpenPlant={(spaceId, plantingId) => {
        tabs.navigate('Garden', {
          screen: 'Plant',
          params: { spaceId, plantingId },
          initial: false,
        });
      }}
      onTakeOut={openRemoval}
      showing={showing}
      units={units.preferences}
    />
  );
}

function TaskDetailRoute({
  navigation,
  route,
}: NativeStackScreenProps<TasksStackParamList, 'Task'>): React.JSX.Element {
  const { units } = useAccount();
  const openRemoval = useOpenRemoval();
  return (
    <TaskDetailScreen
      onClose={() => {
        navigation.popTo('Tasks');
      }}
      onMovePlant={(taskId) => {
        navigation.navigate('Move', { taskId });
      }}
      onTakeOut={openRemoval}
      taskId={route.params.taskId}
      units={units.preferences}
    />
  );
}

function TasksResumeRoute({
  navigation,
  route,
}: NativeStackScreenProps<TasksStackParamList, 'Resume'>): React.JSX.Element {
  return (
    <ResumeView
      onBack={() => {
        navigation.goBack();
      }}
      spaceId={route.params.spaceId}
    />
  );
}

function MovePlantRoute({
  navigation,
  route,
}: NativeStackScreenProps<TasksStackParamList, 'Move'>): React.JSX.Element {
  const { units } = useAccount();
  const store = useSeasonStore();
  const day = useDay(units.preferences, useRestNotice());
  const onTheDay =
    day.openJobs === null
      ? null
      : theDayStillCarries(day.season, day.openJobs, route.params.taskId);
  const subject = moveOfferedBy(onTheDay, day.season);
  const back = (): void => {
    navigation.goBack();
  };
  if (subject === null)
    return (
      <MissingAnswerScreen backLabel={BACK} missing="job" onBack={back} title={TAB_LABELS.tasks} />
    );
  return (
    <MoveScreen
      onAnswer={(containerId) => {
        store.movePlanting(
          { spaceId: subject.space.id, plantingId: subject.planting.id },
          { spaceId: subject.space.id, containerId },
          day.today,
        );
        back();
      }}
      onBack={back}
      state={moveScreenModel(subject.space, subject.planting, subject.crop, subject.plantName)}
      title={subject.space.name}
    />
  );
}

export function TasksTab(): React.JSX.Element {
  return (
    <TasksStack.Navigator screenOptions={{ headerShown: false }}>
      <TasksStack.Screen component={DayScreenRoute} name="Tasks" />
      <TasksStack.Screen component={TaskDetailRoute} name="Task" />
      <TasksStack.Screen component={TasksResumeRoute} name="Resume" />
      <TasksStack.Screen component={MovePlantRoute} name="Move" />
      <TasksStack.Screen component={SpaceSetupRoute} name="Setup" />
    </TasksStack.Navigator>
  );
}
