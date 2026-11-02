import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer, StackActions } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackNavigationProp,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';

import { useAccount } from './account/account';
import { signOutWithinTheBudget } from './account/google-auth';
import { readBuildIdentity } from './device/read-build-identity';
import { useNavigationRail } from './layout/use-width';
import { landingFor, screensToPop, type Landing } from './removal/landing';
import { useRemoval } from './removal/use-removal';
import { useAnswerSync } from './record/answer-sync';
import { AccountScreen } from './screens/account-screen';
import { ChangeCityScreen } from './screens/change-city-screen';
import { DiaryScreen } from './screens/diary-screen';
import { NotificationSettingsScreen } from './screens/notification-settings-screen';
import { RemovalScreen } from './screens/removal-screen';
import { TimeInvestmentScreen } from './screens/time-investment-screen';
import { YouScreen } from './screens/you-screen';
import { GardenTab } from './screens/routes/garden-stack';
import type { RootStackParamList, TabParamList, YouStackParamList } from './screens/routes/params';
import { THEMES } from './screens/routes/route-themes';
import { renderTabBar } from './screens/routes/tab-bar';
import { TasksTab } from './screens/routes/tasks-stack';
import { useOpenRemoval } from './screens/routes/use-open-removal';
import { useSeason, useSeasonStore } from './store/season';
import { useHeadPadding } from './ui/screen-edges';
import { useSnackbar } from './ui/snackbar';
import { useThemed } from './ui/theme';
import { gardenCity } from './you/city';
import { APPLE, GOOGLE, movedTo } from './you/copy';
import { useChangeCity } from './you/use-change-city';

const Tab = createBottomTabNavigator<TabParamList>();

const YouStack = createNativeStackNavigator<YouStackParamList>();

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
      signedInWith={session.user.app_metadata.provider === 'apple' ? APPLE : GOOGLE}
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

const RootStack = createNativeStackNavigator<RootStackParamList>();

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
