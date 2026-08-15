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
import { gardenCaps, heldFromAddingASpace, roomForAnotherSpace } from './entitlement/caps';
import { CURRENT_ALLOWANCES } from './entitlement/plan';
import { gardenOf } from './garden/garden';
import { signOut } from './google-auth';
import { carriedFrom } from './onboarding/carry-over';
import { AccountScreen } from './screens/account-screen';
import { DailyMessageScreen } from './screens/daily-message-screen';
import { DiaryScreen } from './screens/diary-screen';
import { GardenScreen } from './screens/garden-screen';
import { AddSpaceScreen } from './screens/onboarding-screen';
import { PlaceScreen } from './screens/place-screen';
import { PlanHeldScreen } from './screens/plan-held-screen';
import { SpacePurposeScreen } from './screens/space-purpose-screen';
import { TaskDetailScreen } from './screens/task-detail-screen';
import { TasksScreen } from './screens/tasks-screen';
import { YouScreen } from './screens/you-screen';
import { textStyle, useScheme, useThemed } from './theme';
import { useSeason, useSeasonStore } from './use-season';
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
 * **Three screens are pushed over You, for the same reason.** A You row that
 * carries a chevron means the screen changes, so each chevron on that tab is a
 * screen in this stack: the zone row opens the place the garden is in, the
 * account row opens the account, and the daily-message row opens what the
 * product sends. `component-sign-out.html` puts the one control that ends the
 * session on the second of those rather than at the foot of the list. The third
 * is registered and unreachable, because the row that would open it carries no
 * handler until the design system draws its two controls: see
 * `you/message-entry.ts`.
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
 * What sits inside the You tab: the list, and the three screens over it.
 *
 * The first screen carries the tab's own name for the same reason the Tasks
 * stack's does: the browser title on the web is the innermost focused route.
 * None of the other three takes a parameter, because each one is about the one
 * account the tab is already showing.
 */
interface YouStackParamList extends Record<string, object | undefined> {
  You: undefined;
  Place: undefined;
  Message: undefined;
  Account: undefined;
}

const YouStack = createNativeStackNavigator<YouStackParamList>();

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The row of destinations. `.tabbar` is `gap: 4px; padding: 0 8px`, and
    // both figures are why the four tabs divide 396dp of a 412dp phone rather
    // than the whole of it: without them each destination is 103dp wide and
    // every centre after the first drifts right of where the design puts it,
    // even once the four are equal.
    bar: {
      backgroundColor: color('bg.raised', scheme),
      borderTopColor: color('border.hairline', scheme),
      borderTopWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space['2xs'],
      paddingHorizontal: tokens.space.xs,
    },
    // The mark on the current destination: a short bar hung off the top edge of
    // the destination, at the meaningful weight, which is what the tab bar
    // draws it at. Which tab you are on is meaning and not state, so it is not
    // the heavy weight the status rule takes.
    //
    // **It is out of the column, not the first row of it.** `.tabbar button` in
    // the design system's shared stylesheet draws this as a `::before` at
    // `position: absolute; top: 0`, so it takes no height of its own and does
    // not pay the column's 4dp gap either. Standing it in the flex column made
    // the whole bar 2 plus 4 taller than the drawing's on every tabbed screen,
    // which is the 6dp the comparison register measured on 2026-08-14, and it
    // put the mark 9dp below the hairline rather than against it. The two lower
    // corners alone are rounded, for the same reason: the mark hangs off an
    // edge rather than floating clear of one.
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
    label: {
      ...textStyle('labelSmall'),
    },
    // One destination. The system sets the bar's own floor at the control
    // height rather than the 48dp minimum every target has to clear, because a
    // tab carries a glyph above a word and the two need the room.
    //
    // `flexBasis: 0` is what makes the four destinations equal: `.tabbar button`
    // is `flex: 1 1 0`, and growing from each label's own width instead shares
    // only the free space, which sizes every tab by the length of its word and
    // leaves no two touch targets the same. The padding is the design's own
    // `padding: 8px 0`, top and bottom alike, so the row stands where it is
    // drawn rather than 8dp lower.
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
 *
 * It reads the inset directly rather than through `useFootPadding`, because it
 * is the one surface that adds no gap of its own: the bar grows to swallow
 * exactly what the phone reserved. Every other surface that reaches the bottom
 * of the glass owes the same strip plus its own gap, and takes it from there.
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
      onOpenGarden={() => {
        tabs.navigate('Garden');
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

/**
 * What sits inside the Garden tab: the gardener's spaces, and the one answer on
 * a space that is theirs to change.
 *
 * The first screen carries the tab's own name for the same reason the Tasks and
 * You stacks' first screens do: the browser title on the web is the innermost
 * focused route.
 *
 * Which space is open stays state inside `GardenScreen` rather than becoming a
 * route, which is `useGarden`'s own rule: stepping into a space is not a new
 * place in the product. The purpose screen is a route because it is: it is
 * pushed over the tab, it takes the tab bar off the screen while it is up, and
 * Android's own back control leaves it.
 *
 * It takes the space's identifier and not the space, for the reason the task
 * detail route takes a task's: a navigation parameter has to survive being
 * written down and read back.
 *
 * **Adding a space is the third, and it takes no parameter at all.** Everything
 * it inherits is read off the season it is being added to. It is a route rather
 * than a state inside the tab for the same reason the purpose screen is: it is
 * pushed over the tab, the tab bar goes off the screen while it is up, and
 * Android's own back control leaves it.
 */
interface GardenStackParamList extends Record<string, object | undefined> {
  Garden: undefined;
  Purpose: { spaceId: string };
  AddSpace: undefined;
}

const GardenStack = createNativeStackNavigator<GardenStackParamList>();

/** The gardener's own spaces, drawn. */
function GardenScreenRoute({
  navigation,
}: NativeStackScreenProps<GardenStackParamList, 'Garden'>): React.JSX.Element {
  const { units } = useAccount();
  return (
    <GardenScreen
      onAddSpace={() => {
        navigation.navigate('AddSpace');
      }}
      onOpenPurpose={(spaceId) => {
        navigation.navigate('Purpose', { spaceId });
      }}
      units={units.preferences}
    />
  );
}

/**
 * The six steps that describe one more space, over the garden it joins.
 *
 * Both ways out land on the same screen, and both are the gardener's own act:
 * stepping back off the first question is leaving, and finishing is the space
 * being added. What separates them is what the garden looks like afterwards,
 * which is the whole of the visible consequence the design system asks for.
 *
 * A season that names no week draws nothing and is stepped out of. That is the
 * seeded garden and only the seeded garden: it is a fixture with nobody behind
 * it, so nobody was ever asked, and a shortlist sized from a band nobody gave
 * would be the product guessing. See `carriedFrom`.
 */
function AddSpaceRoute({
  navigation,
}: NativeStackScreenProps<GardenStackParamList, 'AddSpace'>): React.JSX.Element | null {
  const { units } = useAccount();
  const season = useSeason();
  const carried = carriedFrom(season);
  const caps = gardenCaps(season.spaces, CURRENT_ALLOWANCES);
  const held = heldFromAddingASpace(caps);
  const back = (): void => {
    navigation.popTo('Garden');
  };

  // Before the flow rather than inside it. The plan is asked once, here, so a
  // gardener whose plan holds no more garden is told so instead of being walked
  // through six questions and refused at the end of them.
  if (held !== null) return <PlanHeldScreen cap={held.cap} ceiling={held.ceiling} onBack={back} />;
  if (carried === null) return null;
  return (
    <AddSpaceScreen
      carried={carried}
      onFinished={back}
      onLeave={back}
      room={roomForAnotherSpace(caps)}
      units={units.preferences}
    />
  );
}

/**
 * What one space is for, over the space it belongs to.
 *
 * Choosing records the answer and leaves, which is the whole act: the row this
 * was opened from already stated what stood, so there is nothing further to do
 * here once a different answer has been pressed.
 *
 * A space the identifier no longer names draws nothing and is stepped out of.
 * It is reachable only if the space went while the screen was up, which is a
 * race rather than a fault, and the space behind it is the honest place to land.
 */
function SpacePurposeRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Purpose'>): React.JSX.Element | null {
  const season = useSeason();
  const store = useSeasonStore();
  // Found by identifier and never by falling back to the first space. `spaceOf`
  // does fall back, deliberately, because the tab always has a space open; a
  // screen that changes one named space must not write to a different one.
  const space = gardenOf(season).spaces.find((held) => held.id === route.params.spaceId);
  const back = (): void => {
    navigation.popTo('Garden');
  };

  if (space?.purpose === undefined) return null;
  return (
    <SpacePurposeScreen
      chosen={space.purpose}
      onBack={back}
      onChoose={(purpose) => {
        store.setPurpose(space.id, purpose);
        back();
      }}
      spaceName={space.name}
    />
  );
}

/** The Garden tab: the gardener's spaces, with one answer's screen over them. */
function GardenTab(): React.JSX.Element {
  return (
    <GardenStack.Navigator screenOptions={{ headerShown: false }}>
      <GardenStack.Screen component={GardenScreenRoute} name="Garden" />
      <GardenStack.Screen component={SpacePurposeRoute} name="Purpose" />
      <GardenStack.Screen component={AddSpaceRoute} name="AddSpace" />
    </GardenStack.Navigator>
  );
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
  const { session, units, reach } = useAccount();
  const tabs = useNavigation<BottomTabNavigationProp<TabParamList>>();
  return (
    <YouScreen
      onOpenAccount={() => {
        navigation.navigate('Account');
      }}
      onOpenGarden={() => {
        tabs.navigate('Garden');
      }}
      onOpenMessage={() => {
        navigation.navigate('Message');
      }}
      onOpenPlace={() => {
        navigation.navigate('Place');
      }}
      reach={reach}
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

/**
 * What the product sends and when, over the list it was opened from.
 *
 * The setting is read from the account rather than from this screen, so the row
 * behind it and the answers on it are one copy: see `account.tsx`. Nothing is
 * confirmed and there is no way out but back, because each press is the whole
 * change and the row already states what stands.
 */
function DailyMessageRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'Message'>): React.JSX.Element {
  const { reach } = useAccount();
  return (
    <DailyMessageScreen
      onBack={() => {
        navigation.popTo('You');
      }}
      reach={reach}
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
      <YouStack.Screen component={DailyMessageRoute} name="Message" />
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
