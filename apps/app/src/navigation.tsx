import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';

import { useAccount } from './account/account';
import { useNavigationRail } from './layout/use-width';
import { DiaryScreen } from './screens/diary-screen';
import { GardenTab } from './screens/routes/garden-stack';
import type { TabParamList } from './screens/routes/params';
import { THEMES } from './screens/routes/route-themes';
import { RemovalRoute, RootStack } from './screens/routes/root-stack';
import { renderTabBar } from './screens/routes/tab-bar';
import { TasksTab } from './screens/routes/tasks-stack';
import { YouTab } from './screens/routes/you-stack';
import { useHeadPadding } from './ui/screen-edges';
import { useThemed } from './ui/theme';

const Tab = createBottomTabNavigator<TabParamList>();

function DiaryTab(): React.JSX.Element {
  const { units } = useAccount();
  return <DiaryScreen units={units.preferences} />;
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
