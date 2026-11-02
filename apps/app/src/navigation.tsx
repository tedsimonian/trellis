import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer, StackActions } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackNavigationProp,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';

import { useAccount } from './account/account';
import { useNavigationRail } from './layout/use-width';
import { landingFor, screensToPop, type Landing } from './removal/landing';
import { useRemoval } from './removal/use-removal';
import { DiaryScreen } from './screens/diary-screen';
import { RemovalScreen } from './screens/removal-screen';
import { GardenTab } from './screens/routes/garden-stack';
import type { RootStackParamList, TabParamList } from './screens/routes/params';
import { THEMES } from './screens/routes/route-themes';
import { renderTabBar } from './screens/routes/tab-bar';
import { TasksTab } from './screens/routes/tasks-stack';
import { YouTab } from './screens/routes/you-stack';
import { useSeason } from './store/season';
import { useHeadPadding } from './ui/screen-edges';
import { useThemed } from './ui/theme';

const Tab = createBottomTabNavigator<TabParamList>();

function DiaryTab(): React.JSX.Element {
  const { units } = useAccount();
  return <DiaryScreen units={units.preferences} />;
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
