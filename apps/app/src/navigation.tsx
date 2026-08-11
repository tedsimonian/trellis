import {
  createBottomTabNavigator,
  type BottomTabBarProps,
  type BottomTabNavigationProp,
} from '@react-navigation/bottom-tabs';
import { NavigationContainer, useNavigation } from '@react-navigation/native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAccount } from './account';
import { TAB_LABELS } from './day/copy';
import { DiaryScreen } from './screens/diary-screen';
import { GardenScreen } from './screens/garden-screen';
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

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    bar: {
      backgroundColor: color('bg.raised', scheme),
      borderTopColor: color('border.hairline', scheme),
      borderTopWidth: tokens.border.hairline,
      flexDirection: 'row',
    },
    // The mark on the current destination: a short bar above the icon, at the
    // one line weight in this system that carries state. It keeps its place on
    // every tab so the row does not move as the current one changes.
    mark: {
      borderRadius: tokens.radius.pill,
      height: tokens.border.strong,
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
function TabBar({ state, navigation }: BottomTabBarProps): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const insets = useSafeAreaInsets();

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

/** The Tasks tab, wired to the account and to the destination its quiet day offers. */
function TasksTab(): React.JSX.Element {
  const { units } = useAccount();
  const navigation = useNavigation<BottomTabNavigationProp<TabParamList>>();
  return (
    <TasksScreen
      onOpenDiary={() => {
        navigation.navigate('Diary');
      }}
      units={units.preferences}
    />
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

/** The You tab, which holds the garden's own facts, the account and its settings. */
function YouTab(): React.JSX.Element {
  const { session, units } = useAccount();
  const navigation = useNavigation<BottomTabNavigationProp<TabParamList>>();
  return (
    <YouScreen
      onOpenGarden={() => {
        navigation.navigate('Garden');
      }}
      session={session}
      units={units}
    />
  );
}

/** Drawn once rather than inline, so the navigator does not remount its bar each render. */
function renderTabBar(props: BottomTabBarProps): React.JSX.Element {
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
