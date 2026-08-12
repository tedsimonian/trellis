import {
  createBottomTabNavigator,
  type BottomTabBarProps,
  type BottomTabNavigationProp,
} from '@react-navigation/bottom-tabs';
import { NavigationContainer, useNavigation } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAccount } from './account';
import { TAB_LABELS } from './day/copy';
import { signOut } from './google-auth';
import { AccountScreen } from './screens/account-screen';
import { DiaryScreen } from './screens/diary-screen';
import { GardenScreen } from './screens/garden-screen';
import { PlaceScreen } from './screens/place-screen';
import { TaskDetailScreen } from './screens/task-detail-screen';
import { TasksScreen } from './screens/tasks-screen';
import { YouScreen } from './screens/you-screen';
import { textStyle, useScheme, useThemed } from './theme';
import { DiaryIcon, GardenIcon, TasksIcon, YouIcon } from './ui/icons';
import { Pressable } from './ui/pressable';

/**
 * Four destinations, and nothing else competing with them.
 *
 * Each one is a different question a gardener arrives with, and none is a folder
 * of the others: Tasks asks what now, Garden asks what have I got, Diary asks
 * what happened, and You is where something gets changed. Tasks is home.
 *
 * There is no badge on the tab bar, ever. A count on a tab is a second,
 * competing claim about what is late, and the Tasks screen already answers that
 * question truthfully by handing over the most urgent job first.
 *
 * The current tab is drawn in ink rather than in colour: a short bar above the
 * icon, a full-contrast label, and nothing else. Chrome carries no hue in this
 * system, so the tab bar cannot be the one place it does.
 *
 * **Two screens are pushed over You, for the same reason.** A You row that
 * carries a chevron means the screen changes, so each chevron on that tab is a
 * screen in this stack: the zone row opens the place the garden is in, and the
 * account row opens the account. `component-sign-out.html` puts the one control
 * that ends the session on the second of those rather than at the foot of the
 * list.
 *
 * **The task detail view is a screen pushed over Tasks, not a fifth
 * destination.** It is one job in full, reached by tapping the card that job is
 * on, and it belongs to that tab in the way a page belongs to the chapter it is
 * in. While it is up the tab bar is not drawn at all, which is what the design
 * system's own prototype does: the screen is the whole of the phone for as long
 * as the gardener is on it, and the way out of it is the back control in its
 * own bar rather than a tab.
 */

/** The glyph and the word each destination carries, in the order the bar draws them. */
const TABS = {
  Tasks: { label: TAB_LABELS.tasks, Icon: TasksIcon },
  Garden: { label: TAB_LABELS.garden, Icon: GardenIcon },
  Diary: { label: TAB_LABELS.diary, Icon: DiaryIcon },
  You: { label: TAB_LABELS.you, Icon: YouIcon },
} as const;

/**
 * The four destinations. None of them takes a parameter.
 *
 * Derived from `TABS` rather than declared beside it, so a fifth destination
 * cannot exist in one and not the other. A `Record` of the four names also keeps
 * the lookup in the tab bar total, which an index signature would not.
 */
type TabParamList = Record<keyof typeof TABS, undefined>;

const Tab = createBottomTabNavigator<TabParamList>();

/**
 * What sits inside the Tasks tab: the day, and one job in full over it.
 *
 * The first screen carries the tab's own name, because the browser title on the
 * web is the innermost focused route and a day that titled itself anything else
 * would be a screen calling itself something the tab bar does not.
 *
 * The detail takes the job's identifier rather than the job. A navigation
 * parameter has to survive being written down and read back, and a task carries
 * two instants; the screen looks the job up in the day it belongs to, which is
 * the same reading the card it was opened from came out of.
 */
interface TasksStackParamList extends Record<string, object | undefined> {
  Tasks: undefined;
  Task: { taskId: string };
}

const TasksStack = createNativeStackNavigator<TasksStackParamList>();

/**
 * What sits inside the You tab: the list, and the two screens over it.
 *
 * The first screen carries the tab's own name for the same reason the Tasks
 * stack's does: the browser title on the web is the innermost focused route.
 * Neither of the other two takes a parameter, because each one is about the one
 * account the tab is already showing.
 */
interface YouStackParamList extends Record<string, object | undefined> {
  You: undefined;
  Place: undefined;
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
    },
    // The mark on the current destination: a short bar above the icon, at the
    // meaningful weight, which is what the tab bar draws it at. Which tab you
    // are on is meaning and not state, so it is not the heavy weight the status
    // rule takes. It keeps its place on every tab so the row does not move as
    // the current one changes.
    mark: {
      borderRadius: tokens.radius.pill,
      height: tokens.border.meaningful,
      width: tokens.icon.size.md,
    },
    markCurrent: {
      backgroundColor: color('text.primary', scheme),
    },
    label: {
      ...textStyle('labelSmall'),
    },
    // One destination. The system sets the bar's own floor at the control
    // height rather than the 48dp minimum every target has to clear, because a
    // tab carries a glyph above a word and the two need the room.
    tab: {
      alignItems: 'center',
      flexGrow: 1,
      flexShrink: 1,
      gap: tokens.space['2xs'],
      justifyContent: 'center',
      minHeight: tokens.touch.control,
      paddingTop: tokens.space.xs,
    },
    tabPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The tab bar.
 *
 * The height includes the bottom inset rather than a fixed value, because
 * Android gesture navigation and three-button navigation give different insets
 * on the same device.
 */
function TabBar({ state, navigation }: BottomTabBarProps): React.JSX.Element | null {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const insets = useSafeAreaInsets();

  if (coveredByAScreen(state)) return null;

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
      {state.routes.map((route, index) => {
        const tab = TABS[route.name as keyof typeof TABS];
        const current = state.index === index;
        const ink = color(current ? 'text.primary' : 'text.muted', scheme);
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: current }}
            key={route.key}
            onPress={() => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!current && !event.defaultPrevented) navigation.navigate(route.name);
            }}
            style={({ pressed }) => [styles.tab, pressed && styles.tabPressed]}
          >
            <View style={[styles.mark, current && styles.markCurrent]} />
            <tab.Icon color={ink} size={tokens.icon.size.md} />
            <Text style={[styles.label, { color: ink }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Whether the tab that is showing has a screen pushed over it.
 *
 * Read off the navigation state rather than tracked separately, so there is one
 * answer to where the gardener is. A tab whose nested navigator has not drawn
 * yet carries no state at all, which is the same answer as a stack sitting on
 * its first screen: nothing is over the tab, so the bar is drawn.
 */
function coveredByAScreen(state: BottomTabBarProps['state']): boolean {
  const nested = state.routes[state.index]?.state;
  return nested !== undefined && (nested.index ?? 0) > 0;
}

/** The day itself, wired to the account and to the two places it leads. */
function DayScreenRoute({
  navigation,
}: NativeStackScreenProps<TasksStackParamList, 'Tasks'>): React.JSX.Element {
  const { units } = useAccount();
  const tabs = useNavigation<BottomTabNavigationProp<TabParamList>>();
  return (
    <TasksScreen
      onOpenDiary={() => {
        tabs.navigate('Diary');
      }}
      onOpenTask={(taskId) => {
        navigation.navigate('Task', { taskId });
      }}
      units={units.preferences}
    />
  );
}

/** One job in full, over the day it came off. */
function TaskDetailRoute({
  navigation,
  route,
}: NativeStackScreenProps<TasksStackParamList, 'Task'>): React.JSX.Element {
  const { units } = useAccount();
  return (
    <TaskDetailScreen
      onClose={() => {
        navigation.popTo('Tasks');
      }}
      taskId={route.params.taskId}
      units={units.preferences}
    />
  );
}

/** The Tasks tab: the day, with the detail view pushed over it. */
function TasksTab(): React.JSX.Element {
  return (
    <TasksStack.Navigator screenOptions={{ headerShown: false }}>
      <TasksStack.Screen component={DayScreenRoute} name="Tasks" />
      <TasksStack.Screen component={TaskDetailRoute} name="Task" />
    </TasksStack.Navigator>
  );
}

/** The Garden tab, which draws the gardener's own spaces. */
function GardenTab(): React.JSX.Element {
  const { units } = useAccount();
  return <GardenScreen units={units.preferences} />;
}

/** The Diary tab: one book for the whole garden, filed by date. */
function DiaryTab(): React.JSX.Element {
  const { units } = useAccount();
  return <DiaryScreen units={units.preferences} />;
}

/** The list itself, wired to the account and to the two places it leads. */
function YouScreenRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'You'>): React.JSX.Element {
  const { session, units } = useAccount();
  const tabs = useNavigation<BottomTabNavigationProp<TabParamList>>();
  return (
    <YouScreen
      onOpenAccount={() => {
        navigation.navigate('Account');
      }}
      onOpenGarden={() => {
        tabs.navigate('Garden');
      }}
      onOpenPlace={() => {
        navigation.navigate('Place');
      }}
      session={session}
      units={units}
    />
  );
}

/** Where the garden is and what its climate record says, over the list it came off. */
function PlaceRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'Place'>): React.JSX.Element {
  const { units } = useAccount();
  return (
    <PlaceScreen
      onBack={() => {
        navigation.popTo('You');
      }}
      units={units.preferences}
    />
  );
}

/** The account in full, over the list it was opened from. */
function AccountRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'Account'>): React.JSX.Element {
  const { session } = useAccount();
  return (
    <AccountScreen
      email={session.user.email ?? null}
      onBack={() => {
        navigation.popTo('You');
      }}
      // A sign-out that works ends the session, which takes this whole tree
      // down and leaves the sign-in screen in its place. Nothing here has to
      // navigate for that: `useSession` is what is watching.
      onSignOut={signOut}
    />
  );
}

/** The You tab, which holds the garden's own facts, its settings and the account. */
function YouTab(): React.JSX.Element {
  return (
    <YouStack.Navigator screenOptions={{ headerShown: false }}>
      <YouStack.Screen component={YouScreenRoute} name="You" />
      <YouStack.Screen component={PlaceRoute} name="Place" />
      <YouStack.Screen component={AccountRoute} name="Account" />
    </YouStack.Navigator>
  );
}

/** Drawn once rather than inline, so the navigator does not remount its bar each render. */
function renderTabBar(props: BottomTabBarProps): React.JSX.Element | null {
  return <TabBar {...props} />;
}

/**
 * The four-tab shell, with Tasks as home.
 */
export function TabShell(): React.JSX.Element {
  return (
    <NavigationContainer>
      <Tab.Navigator
        initialRouteName="Tasks"
        screenOptions={{ headerShown: false }}
        tabBar={renderTabBar}
      >
        <Tab.Screen component={TasksTab} name="Tasks" />
        <Tab.Screen component={GardenTab} name="Garden" />
        <Tab.Screen component={DiaryTab} name="Diary" />
        <Tab.Screen component={YouTab} name="You" />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
