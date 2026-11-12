import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_LABELS } from '../../day/copy';
import { useNavigationRail } from '../../layout/use-width';
import { DiaryIcon, GardenIcon, TasksIcon, YouIcon } from '../../ui/icons';
import { Pressable } from '../../ui/pressable';
import { textStyle, useScheme, useThemed } from '../../ui/theme';
import type { TabParamList } from './params';

const TABS = {
  Tasks: { label: TAB_LABELS.tasks, Icon: TasksIcon },
  Garden: { label: TAB_LABELS.garden, Icon: GardenIcon },
  Diary: { label: TAB_LABELS.diary, Icon: DiaryIcon },
  You: { label: TAB_LABELS.you, Icon: YouIcon },
} as const satisfies Record<keyof TabParamList, unknown>;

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

type TabStack = NonNullable<BottomTabBarProps['state']['routes'][number]['state']>;

function coveredByAScreen(state: BottomTabBarProps['state']): boolean {
  const nested = state.routes[state.index]?.state;
  return nested !== undefined && hidesTheTabBar(nested);
}

function hidesTheTabBar(stack: TabStack): boolean {
  const depth = stack.index ?? 0;
  return depth > 0 && stack.routes[depth]?.name !== 'Space';
}

export function renderTabBar(props: BottomTabBarProps): React.JSX.Element | null {
  return <TabBar {...props} />;
}
