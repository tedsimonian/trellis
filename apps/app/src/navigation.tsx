import {
  createBottomTabNavigator,
  type BottomTabBarProps,
  type BottomTabNavigationProp,
} from '@react-navigation/bottom-tabs';
import {
  NavigationContainer,
  type NavigatorScreenParams,
  StackActions,
  useIsFocused,
  useNavigation,
} from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackNavigationProp,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type Container,
  type GardenSpace,
  isResting,
  type Planting,
  positiveInt,
} from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CROP_CATALOGUE } from './generated/crop-catalogue';
import { useAccount } from './account/account';
import { dayStartOf, deviceDateOf } from './model/calendar';
import { moveOfferedBy } from './day/moving';
import { weatherOf } from './model/season';
import { theDayStillCarries } from './day/still-carries';
import { useDay } from './day/use-day';
import { TAB_LABELS } from './day/copy';
import { BACK } from './ui/copy';
import {
  gardenCaps,
  heldFromAddingAContainer,
  heldFromAddingAPlant,
  heldFromAddingASpace,
  roomForAContainer,
  roomForAnotherSpace,
} from './entitlement/caps';
import {
  ADDING_A_CONTAINER_IS_PAID,
  ADDING_A_SPACE_IS_PAID,
  GROWING_MORE_IS_PAID,
} from './entitlement/copy';
import { CURRENT_ALLOWANCES } from './entitlement/plan';
import {
  WHAT_YOU_CALL,
  ADD_A_PLANT,
  ADD_A_SPACE,
  BACK_FROM_ADD_MORE,
  BACK_FROM_CHANGE_COUNT,
  BACK_FROM_MOVE,
  movedToLine,
  BACK_FROM_STAGE,
  BACK_FROM_CONTAINER_ANSWER,
  BACK_FROM_CONTAINERS,
  BACK_FROM_NAME,
  BACK_FROM_PLANT,
  BACK_FROM_CONTAINER_RESTING,
  BACK_FROM_CHECK_IN,
  BACK_FROM_RESTING,
  CHECK_IN_TITLE,
  BACK_FROM_SETTINGS,
  BACK_FROM_SETUP,
  BACK_FROM_GOAL,
  BACK_FROM_SUN,
  ADD_A_CONTAINER,
  CONTAINERS,
  HOW_FAR_ALONG,
  HOW_MANY_MORE,
  HOW_MANY_NOW,
  RESTING,
  SETTINGS,
  SUN,
  WHAT_YOU_NEED_TO_GET,
} from './garden/copy';
import {
  addContainerQuestions,
  containerFrom,
  everythingIsAsked,
  NOTHING_SAID,
  type AddContainerAnswers,
} from './garden/add-container';
import {
  growingListForContainer,
  growingPlantings,
  opensTheGrowingList,
} from './garden/already-growing';
import {
  containerAsk,
  containerList,
  containerScreen,
  containerSubtitle,
  containerSizeAfter,
  type ContainerQuestion,
} from './garden/containers';
import { useRestNotice } from './garden/use-rest-notice';
import { useResume, useResumeCheckIn } from './garden/use-resume';
import { moveScreen, moveSpaceScreen, moveToScreen, openSpacesFor } from './garden/move';
import {
  containerAfterRestAnswer,
  containerRestingScreen,
  restingScreen,
  spaceAfterRestAnswer,
} from './garden/resting';
import { fittingAfterPress, spaceSettings } from './garden/space-settings';
import {
  sunAnswer,
  sunQuestionAfter,
  sunRunAfter,
  sunScreen,
  type SunQuestion,
  type SunRun,
} from './garden/sun';
import { goalScreen } from './garden/goal';
import { sayWhoNoLongerFits } from './garden/light-warnings';
import { WHAT_TO_GROW } from './garden/onboarding-copy';
import { IT_IS_ALREADY_FILLED, type GrowingAnswer, type PurposeAnswer } from './model/answers';
import type { Question } from './garden/questions';
import {
  readAccountNames,
  readIdentities,
  rememberAccountName,
  rememberSpace,
} from './garden/identity-store';
import { postContainer, postPlanting, readOwnSpaces } from './garden/post-planting';
import { publishContainer } from './garden/publish-container';
import { publishPlantings } from './garden/publish-planting';
import { nameRowFor, type NameTarget } from './garden/naming';
import { gardenOf, spaceNamed } from './garden/garden';
import { plantGroups } from './garden/group';
import { useAddMore } from './garden/use-add-more';
import { useChangeCount } from './garden/use-change-count';
import { useStageCorrection } from './garden/use-stage-correction';
import type { PlantAction } from './garden/plant-actions';
import { usePlant } from './garden/use-plant';
import { useSetup } from './garden/use-setup';
import { signOutWithinTheBudget } from './account/google-auth';
import { useNavigationRail } from './layout/use-width';
import { carriedFrom } from './garden/carry-over';
import { lengthIn } from './garden/bands';
import { readBuildIdentity } from './device/read-build-identity';
import type { Removal } from './model/what-goes';
import { landingFor, screensToPop, type Landing } from './removal/landing';
import { useRemoval } from './removal/use-removal';
import { AccountScreen } from './screens/account-screen';
import { useAnswerSync } from './record/answer-sync';
import { AddMoreScreen } from './screens/add-more-screen';
import { ChangeCountScreen } from './screens/change-count-screen';
import { StageScreen } from './screens/stage-screen';
import { ResumeCheckInScreen } from './screens/check-in-screen';
import { DiaryScreen } from './screens/diary-screen';
import { AddPlantingScreen } from './screens/add-planting-screen';
import { GardenScreen, type GardenWaysOut } from './screens/garden-screen';
import { MissingAnswerScreen } from './screens/missing-answer-screen';
import { MoveScreen, MoveSpaceScreen } from './screens/move-screen';
import { PlantScreen } from './screens/plant-screen';
import { AddSpaceScreen } from './screens/onboarding-screen';
import { ChangeCityScreen } from './screens/change-city-screen';
import { PlanHeldScreen } from './screens/plan-held-screen';
import { RemovalScreen } from './screens/removal-screen';
import { NamingScreen } from './screens/naming-screen';
import { NotificationSettingsScreen } from './screens/notification-settings-screen';
import { AddContainerGrowingScreen, AddContainerScreen } from './screens/add-container-screen';
import { AskScreen } from './screens/ask-screen';
import { ContainerListScreen, ContainerScreen } from './screens/containers-screen';
import { RestingScreen } from './screens/resting-screen';
import { SpaceSettingsScreen } from './screens/space-settings-screen';
import { SpaceSetupScreen } from './screens/space-setup-screen';
import { TaskDetailScreen } from './screens/task-detail-screen';
import { TasksScreen } from './screens/tasks-screen';
import { TimeInvestmentScreen } from './screens/time-investment-screen';
import { YouScreen } from './screens/you-screen';
import { textStyle, useScheme, useThemed } from './ui/theme';
import { useClock } from './device/use-clock';
import { useSeason, useSeasonStore } from './store/season';
import { useSnackbar } from './ui/snackbar';
import { gardenCity } from './you/city';
import { movedTo } from './you/copy';
import { useChangeCity } from './you/use-change-city';
import { DiaryIcon, GardenIcon, TasksIcon, YouIcon } from './ui/icons';
import { Pressable } from './ui/pressable';
import { useHeadPadding } from './ui/screen-edges';

const TABS = {
  Tasks: { label: TAB_LABELS.tasks, Icon: TasksIcon },
  Garden: { label: TAB_LABELS.garden, Icon: GardenIcon },
  Diary: { label: TAB_LABELS.diary, Icon: DiaryIcon },
  You: { label: TAB_LABELS.you, Icon: YouIcon },
} as const;

type TabParamList = Record<Exclude<keyof typeof TABS, 'Garden'>, undefined> & {
  Garden: NavigatorScreenParams<GardenStackParamList> | undefined;
};

const Tab = createBottomTabNavigator<TabParamList>();

interface TasksStackParamList extends Record<string, object | undefined> {
  Tasks: undefined;
  Task: { taskId: string };
  Resume: { spaceId: string };
  Move: { taskId: string };
  Setup: { spaceId: string };
}

const TasksStack = createNativeStackNavigator<TasksStackParamList>();

interface YouStackParamList extends Record<string, object | undefined> {
  You: undefined;
  City: undefined;
  Time: undefined;
  Notifications: undefined;
  Account: undefined;
}

const YouStack = createNativeStackNavigator<YouStackParamList>();

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    bar: {
      backgroundColor: color('bg.raised', scheme),
      borderTopColor: color('border.hairline', scheme),
      borderTopWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space['2xs'],
      paddingHorizontal: tokens.space.xs,
    },
    mark: {
      borderBottomLeftRadius: tokens.radius.pill,
      borderBottomRightRadius: tokens.radius.pill,
      height: tokens.border.meaningful,
      position: 'absolute',
      top: 0,
      width: tokens.icon.size.md,
    },
    markCurrent: {
      backgroundColor: color('text.primary', scheme),
    },
    railMark: {
      borderBottomLeftRadius: tokens.radius.pill,
      borderTopLeftRadius: tokens.radius.pill,
      height: tokens.icon.size.md,
      position: 'absolute',
      right: 0,
      width: tokens.border.meaningful,
    },
    label: {
      ...textStyle('legend'),
      textAlign: 'center',
    },
    tab: {
      alignItems: 'center',
      flexBasis: 0,
      flexGrow: 1,
      flexShrink: 1,
      gap: tokens.space['2xs'],
      justifyContent: 'center',
      minHeight: tokens.touch.control,
      paddingBottom: tokens.space.xs,
      paddingTop: tokens.space.xs,
    },
    tabPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    rail: {
      backgroundColor: color('bg.raised', scheme),
      borderRightColor: color('border.hairline', scheme),
      borderRightWidth: tokens.border.hairline,
      flexGrow: 0,
      flexShrink: 0,
      gap: tokens.space['2xs'],
      justifyContent: 'center',
      width: tokens.layout.navRailWidth,
    },
    railTab: {
      alignItems: 'center',
      gap: tokens.space['2xs'],
      justifyContent: 'center',
      minHeight: tokens.touch.control,
      paddingBottom: tokens.space.xs,
      paddingTop: tokens.space.xs,
    },
    // React Navigation paints its own default theme colour behind a scene, which is in neither palette, so the canvas is stated here. https://reactnavigation.org/docs/themes
    scene: {
      backgroundColor: color('bg.canvas', scheme),
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

interface DestinationProps {
  readonly name: keyof typeof TABS;
  readonly current: boolean;
  readonly rail: boolean;
  readonly onPress: () => void;
}

function Destination({ name, current, rail, onPress }: DestinationProps): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const tab = TABS[name];
  const ink = color(current ? 'text.primary' : 'text.muted', scheme);
  const mark = rail ? styles.railMark : styles.mark;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: current }}
      onPress={onPress}
      style={({ pressed }) => [rail ? styles.railTab : styles.tab, pressed && styles.tabPressed]}
    >
      <View style={[mark, current && styles.markCurrent]} />
      <tab.Icon color={ink} size={tokens.icon.size.md} />
      <Text style={[styles.label, { color: ink }]}>{tab.label}</Text>
    </Pressable>
  );
}

// Android gesture navigation and three-button navigation reserve different bottom insets on the same device, so the bar's height includes the inset rather than a fixed figure.
function TabBar({ state, navigation }: BottomTabBarProps): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  const insets = useSafeAreaInsets();
  const rail = useNavigationRail();

  if (!rail && coveredByAScreen(state)) return null;

  const press = (route: BottomTabBarProps['state']['routes'][number], current: boolean): void => {
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (!current && !event.defaultPrevented) navigation.navigate(route.name);
  };

  const destinations = state.routes.map((route, index) => (
    <Destination
      current={state.index === index}
      key={route.key}
      name={route.name as keyof typeof TABS}
      onPress={() => {
        press(route, state.index === index);
      }}
      rail={rail}
    />
  ));

  if (rail) {
    const runEnd = insets.bottom + tokens.space.xs;
    const railWidth = tokens.layout.navRailWidth + insets.left;
    return (
      <View
        accessibilityRole="tablist"
        style={[
          styles.rail,
          {
            paddingBottom: runEnd,
            paddingLeft: insets.left,
            paddingTop: tokens.space.xs,
            width: railWidth,
          },
        ]}
      >
        {destinations}
      </View>
    );
  }
  return (
    <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: insets.bottom }]}>
      {destinations}
    </View>
  );
}

function coveredByAScreen(state: BottomTabBarProps['state']): boolean {
  const nested = state.routes[state.index]?.state;
  return nested !== undefined && (nested.index ?? 0) > 0;
}

// React Navigation keeps a tab mounted behind the one the gardener moved to, so useIsFocused is what says this screen is the one on the glass. https://reactnavigation.org/docs/use-is-focused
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

function ResumeView({
  spaceId,
  onBack,
}: {
  readonly spaceId: string;
  readonly onBack: () => void;
}): React.JSX.Element {
  const space = useHeldSpace(spaceId);
  const asked = useResumeCheckIn(spaceId);
  if (space === undefined || asked.checkIn === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CHECK_IN}
        missing="space"
        onBack={onBack}
        title={CHECK_IN_TITLE}
      />
    );
  }
  return (
    <ResumeCheckInScreen
      checkIn={asked.checkIn}
      onBack={onBack}
      onDone={() => {
        asked.resume();
        onBack();
      }}
      title={space.name}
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
          subject.space.id,
          subject.planting.id,
          { spaceId: subject.space.id, containerId },
          day.today,
        );
        back();
      }}
      onBack={back}
      state={moveScreen(subject.space, subject.planting, subject.crop, subject.plantName)}
      title={subject.space.name}
    />
  );
}

function TasksTab(): React.JSX.Element {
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

interface GardenStackParamList extends Record<string, object | undefined> {
  Garden: undefined;
  Space: { spaceId: string; plantingId?: string };
  Name: { spaceId: string; containerId?: string };
  AddSpace: undefined;
  AddPlanting: { spaceId: string; containerId?: string };
  Plant: { spaceId: string; plantingId: string };
  AddMore: { spaceId: string; plantingId: string };
  ChangeCount: { spaceId: string; plantingId: string };
  Stage: { spaceId: string; plantingId: string };
  MovePlant: { spaceId: string; plantingId: string; toSpaceId?: string };
  Setup: { spaceId: string };
  Settings: { spaceId: string };
  Resting: { spaceId: string };
  Resume: { spaceId: string };
  Containers: { spaceId: string };
  Container: { spaceId: string; containerId: string };
  ContainerResting: { spaceId: string; containerId: string };
  ContainerAnswer: { spaceId: string; containerId: string; ask: ContainerQuestion };
  AddContainer: {
    spaceId: string;
    at?: number;
    said?: AddContainerAnswers;
    naming?: boolean;
  };
  Sun: { spaceId: string; ask: SunQuestion } & SunRun;
  Goal: { spaceId: string };
}

const GardenStack = createNativeStackNavigator<GardenStackParamList>();

function backToSpace(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
  spaceId: string,
  held: boolean,
  plantingId?: string,
): void {
  const open = navigation
    .getState()
    .routes.some(
      (route) =>
        route.name === 'Space' &&
        (route.params as { spaceId?: string } | undefined)?.spaceId === spaceId,
    );
  if (held && open) {
    navigation.popTo('Space', plantingId === undefined ? { spaceId } : { spaceId, plantingId });
  } else navigation.popTo('Garden');
}

function SpaceRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Space'>): React.JSX.Element | null {
  const { units } = useAccount();
  const { spaceId } = route.params;
  const space = useHeldSpace(spaceId);
  const resume = useGardenResume(navigation);
  const back = (): void => {
    navigation.goBack();
  };
  if (space === undefined) return null;
  return (
    <GardenScreen
      {...gardenWaysOut(navigation, resume)}
      onLeave={back}
      openSpaceId={spaceId}
      showPlantingId={route.params.plantingId ?? null}
      units={units.preferences}
    />
  );
}

function useGardenResume(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
): (spaceId: string) => void {
  return useResume((spaceId) => {
    navigation.navigate('Resume', { spaceId });
  });
}

function gardenWaysOut(
  navigation: NativeStackNavigationProp<GardenStackParamList>,
  onResume: (spaceId: string) => void,
): GardenWaysOut {
  return {
    onResume,
    onAddContainer: (spaceId) => {
      navigation.navigate('AddContainer', { spaceId });
    },
    onAddPlanting: (spaceId) => {
      navigation.navigate('AddPlanting', { spaceId });
    },
    onAddSpace: () => {
      navigation.navigate('AddSpace');
    },
    onOpenContainer: (spaceId, containerId) => {
      navigation.navigate('Container', { spaceId, containerId });
    },
    onOpenName: (target) => {
      navigation.navigate(
        'Name',
        target.thing === 'container'
          ? { spaceId: target.spaceId, containerId: target.containerId }
          : { spaceId: target.spaceId },
      );
    },
    onOpenPlant: (spaceId, plantingId) => {
      navigation.navigate('Plant', { spaceId, plantingId });
    },
    onOpenSettings: (spaceId) => {
      navigation.navigate('Settings', { spaceId });
    },
    onOpenSetup: (spaceId) => {
      navigation.navigate('Setup', { spaceId });
    },
    onOpenSpace: (spaceId) => {
      navigation.navigate('Space', { spaceId });
    },
  };
}

function GardenScreenRoute({
  navigation,
}: NativeStackScreenProps<GardenStackParamList, 'Garden'>): React.JSX.Element {
  const { units } = useAccount();
  const resume = useGardenResume(navigation);
  return (
    <GardenScreen
      {...gardenWaysOut(navigation, resume)}
      onLeave={null}
      openSpaceId={null}
      units={units.preferences}
    />
  );
}

function PlantRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Plant'>): React.JSX.Element {
  const { units } = useAccount();
  const styles = useThemed(THEMES);
  const { spaceId, plantingId } = route.params;
  const space = useHeldSpace(spaceId);
  const opened = usePlant(spaceId, plantingId, units.preferences);
  const openRemoval = useOpenRemoval();
  const plant = opened.plant;
  const back = (): void => {
    navigation.goBack();
  };
  const choose = (action: PlantAction): void => {
    if (action === 'count') navigation.navigate('ChangeCount', { spaceId, plantingId });
    else if (action === 'stage') navigation.navigate('Stage', { spaceId, plantingId });
    else if (action === 'move') navigation.navigate('MovePlant', { spaceId, plantingId });
    else if (action === 'remove') openRemoval({ kind: 'planting', spaceId, plantingId });
    else openRemoval({ kind: 'planting', spaceId, plantingId, ending: action });
  };

  if (opened.reading) return <View style={styles.page} />;
  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_PLANT}
        missing="space"
        onBack={back}
        title={TAB_LABELS.garden}
      />
    );
  }
  if (plant === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_PLANT}
        missing="named"
        onBack={back}
        title={TAB_LABELS.garden}
      />
    );
  }
  return (
    <PlantScreen
      at={opened.at}
      onAddMore={() => {
        navigation.navigate('AddMore', { spaceId, plantingId });
      }}
      onBack={back}
      onChoose={choose}
      onOpenContainer={(containerId) => {
        navigation.navigate('Container', { spaceId, containerId });
      }}
      plant={plant}
      units={units.preferences}
    />
  );
}

function ChangeCountRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'ChangeCount'>): React.JSX.Element {
  const { spaceId, plantingId } = route.params;
  const space = useHeldSpace(spaceId);
  const asked = useChangeCount(spaceId, plantingId);
  const back = (): void => {
    navigation.goBack();
  };

  if (asked.form === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CHANGE_COUNT}
        missing={space === undefined ? 'space' : 'named'}
        onBack={back}
        title={HOW_MANY_NOW}
      />
    );
  }
  return (
    <ChangeCountScreen
      form={asked.form}
      onBack={back}
      onSave={() => {
        asked.save();
        back();
      }}
      onStep={asked.step}
    />
  );
}

function StageRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Stage'>): React.JSX.Element {
  const { units } = useAccount();
  const { spaceId, plantingId } = route.params;
  const space = useHeldSpace(spaceId);
  const opened = usePlant(spaceId, plantingId, units.preferences);
  const correct = useStageCorrection(spaceId, plantingId);
  const styles = useThemed(THEMES);
  const back = (): void => {
    navigation.goBack();
  };

  if (opened.reading) return <View style={styles.page} />;
  if (opened.plant === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_STAGE}
        missing={space === undefined ? 'space' : 'named'}
        onBack={back}
        title={HOW_FAR_ALONG}
      />
    );
  }
  return (
    <StageScreen
      onBack={back}
      onPick={(stageKey) => {
        correct(stageKey);
        back();
      }}
      plant={opened.plant}
    />
  );
}

function MovePlantToSpaceRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'MovePlant'>): React.JSX.Element {
  const { spaceId, plantingId, toSpaceId } = route.params;
  const store = useSeasonStore();
  const garden = gardenOf(useSeason());
  const today = deviceDateOf(useClock());
  const say = useSnackbar();
  const { units } = useAccount();
  const from = spaceNamed(garden, spaceId);
  const planting = from?.plantings.find((held) => held.id === plantingId);
  const crop = planting === undefined ? undefined : garden.crops.get(planting.crop_slug);
  const open = from === null ? [] : openSpacesFor(garden.spaces, from);
  const onlyOpen = open.length === 1 ? open[0] : undefined;
  const destination = toSpaceId === undefined ? (onlyOpen ?? null) : spaceNamed(garden, toSpaceId);
  const screensOpened = toSpaceId === undefined ? 2 : 3;
  const back = (): void => {
    navigation.goBack();
  };
  if (from === null || planting === undefined || crop === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_MOVE}
        missing={from === null ? 'space' : 'named'}
        onBack={back}
        title={TAB_LABELS.garden}
      />
    );
  }
  const labelOf = (to: GardenSpace, containerId: string): string =>
    to.containers.find((held) => held.id === containerId)?.label ?? to.name;
  // Leaves the stack as it was before the move began, then opens the plant where it now stands.
  const finish = (to: GardenSpace, containerId: string, screens: number): void => {
    const stays = to.id === from.id;
    if (!(stays && containerId === planting.container_id)) {
      store.movePlanting(from.id, planting.id, { spaceId: to.id, containerId }, today);
      say(movedToLine(stays ? labelOf(to, containerId) : to.name));
    }
    navigation.pop(stays ? screens - 1 : screens);
    if (!stays) navigation.push('Plant', { spaceId: to.id, plantingId });
  };
  if (destination !== null) {
    return (
      <MoveScreen
        onAnswer={(containerId) => {
          finish(destination, containerId, screensOpened);
        }}
        onBack={back}
        state={moveToScreen(destination, planting, crop, units.preferences)}
        title={crop.common_name}
      />
    );
  }
  return (
    <MoveSpaceScreen
      onAnswer={(chosenId) => {
        const chosen = spaceNamed(garden, chosenId);
        if (chosen === null) return;
        const only = chosen.containers.length === 1 ? chosen.containers[0] : undefined;
        if (only === undefined) {
          navigation.push('MovePlant', { spaceId, plantingId, toSpaceId: chosen.id });
        } else {
          finish(chosen, only.id, 2);
        }
      }}
      onAdd={() => {
        navigation.navigate('AddSpace');
      }}
      onBack={back}
      state={moveSpaceScreen(garden.spaces, from, crop.common_name.toLowerCase())}
      title={crop.common_name}
    />
  );
}

function AddMoreRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'AddMore'>): React.JSX.Element {
  const { spaceId, plantingId } = route.params;
  const space = useHeldSpace(spaceId);
  const asked = useAddMore(spaceId, plantingId);
  const back = (): void => {
    navigation.goBack();
  };

  if (asked.form === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_ADD_MORE}
        missing={space === undefined ? 'space' : 'named'}
        onBack={back}
        title={HOW_MANY_MORE}
      />
    );
  }
  return (
    <AddMoreScreen
      form={asked.form}
      onAdd={() => {
        asked.add();
        back();
      }}
      onAdding={asked.adding}
      onBack={back}
    />
  );
}

function SpaceSetupRoute({
  navigation,
  route,
}:
  | NativeStackScreenProps<TasksStackParamList, 'Setup'>
  | NativeStackScreenProps<GardenStackParamList, 'Setup'>): React.JSX.Element {
  const { units } = useAccount();
  const { spaceId } = route.params;
  const held = useSetup(spaceId, units.preferences);
  const back = (): void => {
    navigation.goBack();
  };

  if (held.setup === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_SETUP}
        missing="space"
        onBack={back}
        title={WHAT_YOU_NEED_TO_GET}
      />
    );
  }
  return <SpaceSetupScreen onBack={back} onMark={held.mark} setup={held.setup} />;
}

function AddSpaceRoute({
  navigation,
}: NativeStackScreenProps<GardenStackParamList, 'AddSpace'>): React.JSX.Element {
  const { units } = useAccount();
  const season = useSeason();
  const carried = carriedFrom(season, gardenCity(season));
  const caps = gardenCaps(season.spaces, CURRENT_ALLOWANCES);
  const held = heldFromAddingASpace(caps);
  const back = (): void => {
    navigation.popTo('Garden');
  };

  if (held !== null) {
    return (
      <PlanHeldScreen
        body={ADDING_A_SPACE_IS_PAID}
        cap={held.cap}
        ceiling={held.ceiling}
        onBack={back}
        title={ADD_A_SPACE}
      />
    );
  }
  if (carried === null) {
    return (
      <MissingAnswerScreen backLabel={BACK} missing="week" onBack={back} title={ADD_A_SPACE} />
    );
  }
  return (
    <AddSpaceScreen
      carried={carried}
      gardenCell={season.climate.cell_key}
      onFinished={back}
      onLeave={back}
      room={roomForAnotherSpace(caps)}
      units={units.preferences}
    />
  );
}

function AddPlantingRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'AddPlanting'>): React.JSX.Element {
  const { units } = useAccount();
  const season = useSeason();
  const today = deviceDateOf(useClock());
  const caps = gardenCaps(season.spaces, CURRENT_ALLOWANCES);
  const held = heldFromAddingAPlant(caps);
  const { spaceId, containerId } = route.params;
  const space = season.spaces.find((held_) => held_.id === spaceId);
  const container =
    containerId === undefined
      ? null
      : (space?.containers.find((held_) => held_.id === containerId) ?? undefined);
  const back = (): void => {
    backToSpace(navigation, spaceId, space !== undefined);
  };

  if (held !== null) {
    return (
      <PlanHeldScreen
        body={GROWING_MORE_IS_PAID}
        cap={held.cap}
        ceiling={held.ceiling}
        onBack={back}
        title={ADD_A_PLANT}
      />
    );
  }
  if (space === undefined) {
    return (
      <MissingAnswerScreen backLabel={BACK} missing="space" onBack={back} title={ADD_A_PLANT} />
    );
  }
  if (container === undefined) {
    return (
      <MissingAnswerScreen backLabel={BACK} missing="named" onBack={back} title={ADD_A_PLANT} />
    );
  }
  if (season.timeInvestment === null) {
    return (
      <MissingAnswerScreen backLabel={BACK} missing="week" onBack={back} title={ADD_A_PLANT} />
    );
  }
  return (
    <AddPlantingScreen
      climate={season.climate}
      container={container}
      groups={plantGroups(space, season.crops, season.climate, today)}
      onFinished={(plantingId) => {
        backToSpace(navigation, spaceId, true, plantingId);
      }}
      onLeave={back}
      roomLeft={caps.plantings.left}
      soilTemperatureC={weatherOf(season, today)?.soil_temperature_c ?? null}
      space={space}
      timeInvestment={season.timeInvestment}
      units={units.preferences}
    />
  );
}

function useHeldSpace(spaceId: string): GardenSpace | undefined {
  const season = useSeason();
  return gardenOf(season).spaces.find((held) => held.id === spaceId);
}

interface HeldContainer {
  readonly space: GardenSpace | undefined;
  readonly container: Container | undefined;
}

function useHeldContainer(spaceId: string, containerId: string): HeldContainer {
  const space = useHeldSpace(spaceId);
  return { space, container: space?.containers.find((held) => held.id === containerId) };
}

function NamingRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Name'>): React.JSX.Element {
  const store = useSeasonStore();
  const { spaceId, containerId } = route.params;
  const space = useHeldSpace(spaceId);
  // popTo unwinds every screen between, and this one is reached from two depths, so the way back is a single step. https://reactnavigation.org/docs/stack-actions
  const back = (): void => {
    navigation.goBack();
  };

  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_NAME}
        missing="space"
        onBack={back}
        title={WHAT_YOU_CALL}
      />
    );
  }
  const target: NameTarget =
    containerId === undefined
      ? { thing: 'space', spaceId }
      : { thing: 'container', spaceId, containerId };
  const row = nameRowFor(space, target);
  if (row === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_NAME}
        missing="named"
        onBack={back}
        title={space.name}
      />
    );
  }
  return (
    <NamingScreen
      onBack={back}
      onName={(name) => {
        const named = target.thing === 'space' ? spaceId : containerId;
        void rememberAccountName(named ?? spaceId, row.label);
        if (target.thing === 'space') store.setSpaceName(spaceId, name);
        else store.setContainerLabel(spaceId, target.containerId, name);
        back();
      }}
      row={row}
    />
  );
}

function SpaceSettingsRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Settings'>): React.JSX.Element {
  const season = useSeason();
  const store = useSeasonStore();
  const openRemoval = useOpenRemoval();
  const say = useSnackbar();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const garden = gardenOf(season);
  const { spaceId } = route.params;
  const space = garden.spaces.find((held) => held.id === spaceId);
  const back = (): void => {
    backToSpace(navigation, spaceId, space !== undefined);
  };

  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_SETTINGS}
        missing="space"
        onBack={back}
        title={SETTINGS}
      />
    );
  }
  return (
    <SpaceSettingsScreen
      acts={{
        onSun: () => {
          navigation.navigate('Sun', { spaceId, ask: 'sunHours' });
        },
        onGoal: () => {
          navigation.navigate('Goal', { spaceId });
        },
        onContainers: () => {
          navigation.navigate('Containers', { spaceId });
        },
        onSetup: () => {
          navigation.navigate('Setup', { spaceId });
        },
        onFitting: (fitting, fitted) => {
          const pressed = fittingAfterPress(space, fitting, fitted);
          if ('growLight' in pressed) {
            sayWhoNoLongerFits(say, {
              space,
              change: { kind: 'growLight', growLight: pressed.growLight },
              catalogue: CROP_CATALOGUE,
              climate: season.climate,
              today: clock,
            });
          }
          store.setFitting(spaceId, pressed, today);
        },
        onResting: () => {
          navigation.navigate('Resting', { spaceId });
        },
        onDelete: () => {
          openRemoval({ kind: 'space', spaceId });
        },
      }}
      groups={spaceSettings(space, garden.spaces.length)}
      onBack={back}
      title={space.name}
    />
  );
}

function GardenResumeRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Resume'>): React.JSX.Element {
  return (
    <ResumeView
      onBack={() => {
        navigation.goBack();
      }}
      spaceId={route.params.spaceId}
    />
  );
}

function RestingRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Resting'>): React.JSX.Element {
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  const { spaceId } = route.params;
  const space = useHeldSpace(spaceId);
  const back = (): void => {
    navigation.goBack();
  };
  const resume = useResume((resumed) => {
    navigation.replace('Resume', { spaceId: resumed });
  }, back);

  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_RESTING}
        missing="space"
        onBack={back}
        title={RESTING}
      />
    );
  }
  return (
    <RestingScreen
      onAnswer={(answer) => {
        const resting = spaceAfterRestAnswer(space, answer, today).resting_since ?? null;
        if (resting === null && isResting(space)) {
          resume(spaceId);
          return;
        }
        store.rest(spaceId, resting, today);
        back();
      }}
      onBack={back}
      state={restingScreen(space)}
      title={space.name}
    />
  );
}

function SunRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Sun'>): React.JSX.Element {
  const store = useSeasonStore();
  const season = useSeason();
  const say = useSnackbar();
  const clock = useClock();
  const { spaceId, ask, ...held } = route.params;
  const space = useHeldSpace(spaceId);
  // Navigating to the route a screen is already on reuses it and rewrites its parameters rather than pushing another. https://reactnavigation.org/docs/navigation-actions
  const back = (): void => {
    navigation.goBack();
  };
  const screen = space === undefined ? null : sunScreen(space, ask);

  if (space === undefined || screen === null) {
    return (
      <MissingAnswerScreen backLabel={BACK_FROM_SUN} missing="space" onBack={back} title={SUN} />
    );
  }
  const answered = (value: string): void => {
    const run = sunRunAfter(held, ask, value);
    const next = sunQuestionAfter(space, ask);
    if (next !== null) {
      navigation.navigate('Sun', { ...run, spaceId, ask: next });
      return;
    }
    const settled = sunAnswer(space, run);
    if (settled !== null) {
      sayWhoNoLongerFits(say, {
        space,
        change: { kind: 'sun', hours: settled.hours },
        catalogue: CROP_CATALOGUE,
        climate: season.climate,
        today: clock,
      });
      store.setSun(spaceId, settled.hours, settled.shade);
    }
    back();
  };
  return (
    <AskScreen
      ask={screen}
      backLabel={BACK_FROM_SUN}
      onAnswer={answered}
      onBack={back}
      title={space.name}
    />
  );
}

function GoalRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Goal'>): React.JSX.Element {
  const store = useSeasonStore();
  const { spaceId } = route.params;
  const space = useHeldSpace(spaceId);
  const back = (): void => {
    navigation.goBack();
  };
  const screen = space === undefined ? null : goalScreen(space);

  if (space === undefined || screen === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_GOAL}
        missing="space"
        onBack={back}
        title={WHAT_TO_GROW}
      />
    );
  }
  return (
    <AskScreen
      ask={screen}
      backLabel={BACK_FROM_GOAL}
      onAnswer={(value) => {
        store.setPurpose(spaceId, value as PurposeAnswer);
        back();
      }}
      onBack={back}
      title={space.name}
    />
  );
}

function ContainerListRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Containers'>): React.JSX.Element {
  const { units } = useAccount();
  const { spaceId } = route.params;
  const space = useHeldSpace(spaceId);
  const back = (): void => {
    navigation.goBack();
  };

  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CONTAINERS}
        missing="space"
        onBack={back}
        title={CONTAINERS}
      />
    );
  }
  return (
    <ContainerListScreen
      list={containerList(space, units.preferences)}
      onAdd={() => {
        navigation.navigate('AddContainer', { spaceId });
      }}
      onBack={back}
      onOpen={(containerId) => {
        navigation.navigate('Container', { spaceId, containerId });
      }}
      title={space.name}
    />
  );
}

function ContainerRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Container'>): React.JSX.Element {
  const { units } = useAccount();
  const openRemoval = useOpenRemoval();
  const { spaceId, containerId } = route.params;
  const { space, container } = useHeldContainer(spaceId, containerId);
  const back = (): void => {
    navigation.goBack();
  };

  if (space === undefined || container === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CONTAINERS}
        missing={space === undefined ? 'space' : 'named'}
        onBack={back}
        title={CONTAINERS}
      />
    );
  }
  const openAnswer = (ask: ContainerQuestion): void => {
    navigation.navigate('ContainerAnswer', { spaceId, containerId, ask });
  };
  return (
    <ContainerScreen
      acts={{
        onCount: () => {
          openAnswer('count');
        },
        onLabel: () => {
          navigation.navigate('Name', { spaceId, containerId });
        },
        onSize: openAnswer,
        onFilled: () => {
          openAnswer('alreadyFilled');
        },
        onResting: () => {
          navigation.navigate('ContainerResting', { spaceId, containerId });
        },
        onRemove: () => {
          openRemoval({ kind: 'container', spaceId, containerId });
        },
      }}
      groups={containerScreen(space, container, units.preferences)}
      onAddPlant={() => {
        navigation.navigate('AddPlanting', { spaceId, containerId });
      }}
      onBack={back}
      subtitle={containerSubtitle(container, units.preferences)}
      title={container.label}
    />
  );
}

function ContainerRestingRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'ContainerResting'>): React.JSX.Element {
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  const { spaceId, containerId } = route.params;
  const { space, container } = useHeldContainer(spaceId, containerId);
  const back = (): void => {
    navigation.goBack();
  };

  if (container === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CONTAINER_RESTING}
        missing={space === undefined ? 'space' : 'named'}
        onBack={back}
        title={RESTING}
      />
    );
  }
  return (
    <RestingScreen
      onAnswer={(answer) => {
        store.restContainer(
          spaceId,
          containerId,
          containerAfterRestAnswer(container, answer, today).resting_since ?? null,
          today,
        );
        back();
      }}
      onBack={back}
      state={containerRestingScreen(container)}
      title={container.label}
    />
  );
}

function ContainerAnswerRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'ContainerAnswer'>): React.JSX.Element {
  const { units } = useAccount();
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  const { spaceId, containerId, ask } = route.params;
  const { space, container } = useHeldContainer(spaceId, containerId);
  const asked = container === undefined ? null : containerAsk(container, ask, units.preferences);
  const back = (): void => {
    navigation.goBack();
  };

  if (container === undefined || asked === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CONTAINER_ANSWER}
        missing={space === undefined ? 'space' : 'named'}
        onBack={back}
        title={CONTAINERS}
      />
    );
  }
  return (
    <AskScreen
      ask={{ ...asked, note: null }}
      backLabel={BACK_FROM_CONTAINER_ANSWER}
      onAnswer={(value) => {
        if (ask === 'count')
          store.setContainerCount(spaceId, containerId, positiveInt(Number(value)), today);
        else if (ask === 'alreadyFilled')
          store.setContainerFilled(spaceId, containerId, value === IT_IS_ALREADY_FILLED, today);
        else
          store.setContainerSize(
            spaceId,
            containerId,
            containerSizeAfter(container, ask, value, units.preferences),
            today,
          );
        back();
      }}
      onBack={back}
      title={container.label}
    />
  );
}

function AddContainerRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'AddContainer'>): React.JSX.Element {
  const { units } = useAccount();
  const season = useSeason();
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  const { spaceId, at = 0, said = NOTHING_SAID, naming = false } = route.params;
  const space = useHeldSpace(spaceId);
  const caps = gardenCaps(season.spaces, CURRENT_ALLOWANCES);
  const held = heldFromAddingAContainer(caps);
  const questions = space === undefined ? [] : addContainerQuestions(space, said);
  const question = questions[at];
  const back = (): void => {
    navigation.goBack();
  };

  if (held !== null) {
    return (
      <PlanHeldScreen
        body={ADDING_A_CONTAINER_IS_PAID}
        cap={held.cap}
        ceiling={held.ceiling}
        onBack={back}
        title={ADD_A_CONTAINER}
      />
    );
  }
  if (space === undefined || question === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CONTAINERS}
        missing="space"
        onBack={back}
        title={ADD_A_CONTAINER}
      />
    );
  }
  const write = (answers: AddContainerAnswers): void => {
    const container = containerFrom(space, answers, units.preferences);
    if (container === null) return;
    const growing = growingPlantings({
      idPrefix: `${container.id}-growing`,
      container,
      catalogue: CROP_CATALOGUE,
      named: answers.growing,
      today,
    });
    store.addContainer({
      spaceId,
      container,
      growing,
      crops: cropsNamed(answers.growing),
      today,
    });
    backToSpace(navigation, spaceId, true);
    void writeContainer(space, season.climate.cell_key, container, growing, answers.growing);
  };

  if (naming) {
    const container = containerFrom(space, said, units.preferences);
    if (container === null) {
      return (
        <MissingAnswerScreen
          backLabel={BACK_FROM_CONTAINERS}
          missing="space"
          onBack={back}
          title={ADD_A_CONTAINER}
        />
      );
    }
    return (
      <AddContainerGrowingScreen
        list={growingListForContainer({
          space,
          container,
          climate: season.climate,
          catalogue: CATALOGUE,
          depthOf: (centimetres) => lengthIn(centimetres, units.preferences),
          today: dayStartOf(today),
        })}
        onBack={back}
        onFinish={(named) => {
          write({ ...said, growing: named });
        }}
        question={question}
        questions={questions}
      />
    );
  }
  const onward = (answered: AddContainerAnswers): void => {
    if (everythingIsAsked(space, answered, at)) {
      write(answered);
      return;
    }
    navigation.push('AddContainer', { spaceId, at: at + 1, said: answered });
  };
  return (
    <AddContainerScreen
      answers={said}
      questions={questions}
      room={roomForAContainer(caps)}
      onAnswer={(value) => {
        const stored = valueForContainer(question, value);
        const answered = { ...said, [question.id]: stored };
        if (opensTheGrowingList(question.id, String(stored))) {
          navigation.push('AddContainer', { spaceId, at, said: answered, naming: true });
          return;
        }
        onward(answered);
      }}
      onBack={back}
      onSkip={() => {
        onward(said);
      }}
      question={question}
      units={units.preferences}
    />
  );
}

const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

async function writeContainer(
  space: GardenSpace,
  cellKey: string,
  container: Container,
  growing: readonly Planting[],
  named: readonly GrowingAnswer[],
): Promise<void> {
  const steps = {
    readIdentities,
    readAccountNames,
    readSpaces: readOwnSpaces,
    remember: rememberSpace,
  };
  const written = await publishContainer(
    { ...steps, addContainer: postContainer },
    space,
    cellKey,
    container,
  );
  if (written.kind !== 'written' || growing.length === 0) return;
  await publishPlantings(
    { ...steps, addPlanting: postPlanting },
    { space, cellKey, plantings: growing, crops: cropsNamed(named) },
  );
}

function cropsNamed(named: readonly GrowingAnswer[]): ReadonlyMap<string, CropRecord> {
  return new Map(
    named.flatMap(({ slug }) => {
      const crop = CROP_CATALOGUE[slug];
      return crop === undefined ? [] : [[slug, crop] as const];
    }),
  );
}

function valueForContainer(question: Question, value: string): string | number {
  return question.id === 'count' ? Number(value) : value;
}

function GardenTab(): React.JSX.Element {
  return (
    <GardenStack.Navigator screenOptions={{ headerShown: false }}>
      <GardenStack.Screen component={GardenScreenRoute} name="Garden" />
      <GardenStack.Screen component={SpaceRoute} name="Space" />
      <GardenStack.Screen component={PlantRoute} name="Plant" />
      <GardenStack.Screen component={AddMoreRoute} name="AddMore" />
      <GardenStack.Screen component={ChangeCountRoute} name="ChangeCount" />
      <GardenStack.Screen component={StageRoute} name="Stage" />
      <GardenStack.Screen component={MovePlantToSpaceRoute} name="MovePlant" />
      <GardenStack.Screen component={SpaceSetupRoute} name="Setup" />
      <GardenStack.Screen component={NamingRoute} name="Name" />
      <GardenStack.Screen component={AddSpaceRoute} name="AddSpace" />
      <GardenStack.Screen component={AddPlantingRoute} name="AddPlanting" />
      <GardenStack.Screen component={SpaceSettingsRoute} name="Settings" />
      <GardenStack.Screen component={RestingRoute} name="Resting" />
      <GardenStack.Screen component={GardenResumeRoute} name="Resume" />
      <GardenStack.Screen component={ContainerRestingRoute} name="ContainerResting" />
      <GardenStack.Screen component={SunRoute} name="Sun" />
      <GardenStack.Screen component={GoalRoute} name="Goal" />
      <GardenStack.Screen component={ContainerListRoute} name="Containers" />
      <GardenStack.Screen component={ContainerRoute} name="Container" />
      <GardenStack.Screen component={ContainerAnswerRoute} name="ContainerAnswer" />
      <GardenStack.Screen component={AddContainerRoute} name="AddContainer" />
    </GardenStack.Navigator>
  );
}

function DiaryTab(): React.JSX.Element {
  const { units } = useAccount();
  return <DiaryScreen units={units.preferences} />;
}

function YouScreenRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'You'>): React.JSX.Element {
  const { session, units, timeInvestment, reach } = useAccount();
  const season = useSeason();
  return (
    <YouScreen
      city={gardenCity(season)}
      onOpenAccount={() => {
        navigation.navigate('Account');
      }}
      onOpenCity={() => {
        navigation.navigate('City');
      }}
      onOpenNotifications={() => {
        navigation.navigate('Notifications');
      }}
      onOpenTime={() => {
        navigation.navigate('Time');
      }}
      reach={reach}
      session={session}
      time={timeInvestment}
      units={units}
    />
  );
}

function ChangeCityRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'City'>): React.JSX.Element {
  const season = useSeason();
  const { moveBeds } = useSeasonStore();
  const say = useSnackbar();
  const flow = useChangeCity(
    (moved) => {
      moveBeds(moved);
      say(movedTo(moved.location.label));
    },
    () => {
      navigation.popTo('You');
    },
  );
  return <ChangeCityScreen flow={flow} standing={gardenCity(season)} />;
}

function TimeInvestmentRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'Time'>): React.JSX.Element {
  const { timeInvestment } = useAccount();
  return (
    <TimeInvestmentScreen
      investment={timeInvestment.investment}
      onBack={() => {
        navigation.popTo('You');
      }}
      onChange={timeInvestment.setInvestment}
    />
  );
}

function NotificationSettingsRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'Notifications'>): React.JSX.Element {
  const { reach } = useAccount();
  return (
    <NotificationSettingsScreen
      onBack={() => {
        navigation.popTo('You');
      }}
      reach={reach}
    />
  );
}

const BUILD = readBuildIdentity();

function AccountRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'Account'>): React.JSX.Element {
  const { session } = useAccount();
  const openRemoval = useOpenRemoval();
  const { owing } = useAnswerSync();
  return (
    <AccountScreen
      answersStillOnThisPhone={owing}
      build={BUILD}
      email={session.user.email ?? null}
      onBack={() => {
        navigation.popTo('You');
      }}
      onDeleteAccount={() => {
        openRemoval({ kind: 'account' });
      }}
      onSignOut={signOutWithinTheBudget}
    />
  );
}

function YouTab(): React.JSX.Element {
  return (
    <YouStack.Navigator screenOptions={{ headerShown: false }}>
      <YouStack.Screen component={YouScreenRoute} name="You" />
      <YouStack.Screen component={ChangeCityRoute} name="City" />
      <YouStack.Screen component={TimeInvestmentRoute} name="Time" />
      <YouStack.Screen component={NotificationSettingsRoute} name="Notifications" />
      <YouStack.Screen component={AccountRoute} name="Account" />
    </YouStack.Navigator>
  );
}

function renderTabBar(props: BottomTabBarProps): React.JSX.Element | null {
  return <TabBar {...props} />;
}

// A route registered inside a tab's own stack is laid out in the tab navigator's content region, so the bar would still be drawn under it and the rail beside it.
interface RootStackParamList extends Record<string, object | undefined> {
  Tabs: undefined;
  Remove: { removal: Removal };
}

const RootStack = createNativeStackNavigator<RootStackParamList>();

function useOpenRemoval(): (removal: Removal) => void {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (removal) => {
    navigation.navigate('Remove', { removal });
  };
}

function popGardenToSurvivor(
  navigation: NativeStackNavigationProp<RootStackParamList>,
  landing: Landing,
): void {
  const tabs = navigation.getState().routes.find((route) => route.name === 'Tabs')?.state;
  const garden = tabs?.routes.find((route) => route.name === 'Garden')?.state;
  if (garden?.key === undefined) return;
  const count = screensToPop(garden.routes, landing);
  const top = garden.routes.at(-1)?.key;
  if (count === 0 || top === undefined) return;
  // React Navigation pops a targeted POP from its `source` route, which defaults to the dispatching Remove route.
  navigation.dispatch({ ...StackActions.pop(count), source: top, target: garden.key });
}

function RemovalRoute({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'Remove'>): React.JSX.Element {
  const { removal: asked } = route.params;
  const { spaces } = useSeason();
  const removal = useRemoval(asked, (end) => {
    if (end === 'removed') popGardenToSurvivor(navigation, landingFor(spaces, asked));
    navigation.goBack();
  });
  return <RemovalScreen removal={removal} />;
}

function Tabs(): React.JSX.Element {
  const rail = useNavigationRail();
  const styles = useThemed(THEMES);
  const headPadding = useHeadPadding();
  return (
    <Tab.Navigator
      initialRouteName="Tasks"
      screenOptions={{
        headerShown: false,
        sceneStyle: [styles.scene, { paddingTop: headPadding }],
        tabBarPosition: rail ? 'left' : 'bottom',
      }}
      tabBar={renderTabBar}
    >
      <Tab.Screen component={TasksTab} name="Tasks" />
      <Tab.Screen component={GardenTab} name="Garden" />
      <Tab.Screen component={DiaryTab} name="Diary" />
      <Tab.Screen component={YouTab} name="You" />
    </Tab.Navigator>
  );
}

export function TabShell(): React.JSX.Element {
  return (
    <NavigationContainer>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        <RootStack.Screen component={Tabs} name="Tabs" />
        <RootStack.Screen
          component={RemovalRoute}
          name="Remove"
          options={{ presentation: 'containedModal' }}
        />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
