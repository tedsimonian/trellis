import {
  createBottomTabNavigator,
  type BottomTabBarProps,
  type BottomTabNavigationProp,
} from '@react-navigation/bottom-tabs';
import { NavigationContainer, useIsFocused, useNavigation } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackNavigationProp,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Container, GardenSpace, Planting } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CROP_CATALOGUE } from './generated/crop-catalogue';
import { useAccount } from './account';
import { dayStartOf, deviceDateOf } from './day/calendar';
import { moveOfferedBy } from './day/moving';
import { weatherOf } from './day/season';
import { theDayStillCarries } from './day/still-carries';
import { useDay } from './day/use-day';
import { BACK, TAB_LABELS } from './day/copy';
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
  whatYouCall,
  ADD_A_PLANT,
  ADD_A_SPACE,
  BACK_FROM_ADD_MORE,
  BACK_FROM_CONTAINER_ANSWER,
  BACK_FROM_CONTAINERS,
  BACK_FROM_NAME,
  BACK_FROM_PLANT,
  BACK_FROM_PURPOSE,
  BACK_FROM_CONTAINER_RESTING,
  BACK_FROM_RESTING,
  BACK_FROM_SETTINGS,
  BACK_FROM_SETUP,
  BACK_FROM_SUN,
  ADD_A_CONTAINER,
  HOW_MANY_MORE,
  RESTING,
  SUN,
  WHAT_EACH_NEEDS,
  WHAT_IS_IN_THIS_BED,
  WHAT_I_PLAN_THIS_BED_AGAINST,
  WHAT_THIS_BED_IS_FOR,
} from './garden/copy';
import {
  addContainerQuestions,
  containerFrom,
  containerIsDescribed,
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
  containerSizeAfter,
  type ContainerQuestion,
} from './garden/containers';
import { comingBackScreen, restingAfterComingBack, type ComingBack } from './garden/coming-back';
import type { RestOffer } from './garden/offer-to-rest';
import { moveScreen } from './garden/move';
import {
  containerAfterRestAnswer,
  containerRestingScreen,
  restingScreen,
  restOfferScreen,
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
import { IT_IS_ALREADY_FILLED } from './onboarding/answers';
import type { Question } from './onboarding/questions';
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
import { SPACE_NOUN } from './onboarding/copy';
import { gardenOf } from './garden/garden';
import { plantGroups } from './garden/group';
import { useAddMore } from './garden/use-add-more';
import { usePlant } from './garden/use-plant';
import { useSetup } from './garden/use-setup';
import { signOutWithinTheBudget } from './google-auth';
import { useNavigationRail } from './layout/use-width';
import { carriedFrom } from './onboarding/carry-over';
import { lengthIn } from './onboarding/bands';
import { readBuildIdentity } from './read-build-identity';
import type { Removal } from './removal/ask';
import { useRemoval } from './removal/use-removal';
import { AccountScreen } from './screens/account-screen';
import { AddMoreScreen } from './screens/add-more-screen';
import { DiaryScreen } from './screens/diary-screen';
import { AddPlantingScreen } from './screens/add-planting-screen';
import { GardenScreen } from './screens/garden-screen';
import { MissingAnswerScreen } from './screens/missing-answer-screen';
import { MoveScreen } from './screens/move-screen';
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
import { SpacePurposeScreen } from './screens/space-purpose-screen';
import { TaskDetailScreen } from './screens/task-detail-screen';
import { TasksScreen } from './screens/tasks-screen';
import { TimeInvestmentScreen } from './screens/time-investment-screen';
import { YouScreen } from './screens/you-screen';
import { textStyle, useScheme, useThemed } from './theme';
import { useClock } from './use-clock';
import { useSeason, useSeasonStore } from './use-season';
import { cityOf } from './you/city';
import { useChangeCity } from './you/use-change-city';
import { DiaryIcon, GardenIcon, TasksIcon, YouIcon } from './ui/icons';
import { Pressable } from './ui/pressable';
import { useHeadPadding } from './ui/screen-edges';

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
 * **From `layout.bandMediumFrom` the bar stands on its left edge and becomes a
 * rail**, which `component-navigation-rail.html` states in full: the same four
 * destinations, the same four glyphs and the same mark, with 60dp of height
 * handed back to every screen and the app's navigation taken off the edge the
 * system's own navigation sits on. It is one component in two arrangements
 * rather than two components, so everything inside a destination is the bar's
 * own and unchanged and only the axis they run along is different. Which
 * arrangement is drawn is read from `useWindowDimensions` and never from a
 * device constant, because a window can be resized without the device changing.
 *
 * **Five screens are pushed over You, for the same reason.** A You row that
 * carries a chevron means the screen changes, and every chevron that tab draws
 * changes it to a screen in this stack: the city row opens the place the garden
 * is in, the weekly time budget row opens how much time the week holds, the
 * daily-message row opens what the product sends, and the account row opens the
 * account. `component-sign-out.html` puts the one control that ends the session
 * on the last of those rather than at the foot of the list. The fifth is opened
 * from one of those screens rather than from the list: a bed somewhere else is
 * a new bed, so which city a new one is planned against is changed from the
 * place screen that already states it. There was a spaces row that crossed to
 * the Garden tab rather than pushing anything here, until the captain removed
 * it on 3 September 2026: it took a gardener somewhere the tab bar already
 * reaches.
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
  /**
   * The offer to rest a bed, which the band on the day opens.
   *
   * It carries the offer whole rather than the bed's identifier, which is the
   * one place this file parts from the reading the confirmation's own parameter
   * keeps. The offer is four scalars and it is deliberately a snapshot: the
   * screen opens with the same words the band just said, "so the gardener knows
   * they arrived where they meant to", and a second reading taken here could
   * count a different number of jobs than the sentence they pressed.
   */
  Rest: { offer: RestOffer };
  /**
   * The bed the product rested while the gardener was away, which the band on
   * the day opens.
   *
   * It carries the question whole, for the reason the offer above it does: three
   * scalars, deliberately a snapshot, so the screen opens naming the same bed the
   * band just named. Unlike the offer it could be read again safely, because the
   * two fields behind it move only when this screen is answered; carrying it is
   * still the right reading, because one shape for the two bands is one thing to
   * understand rather than two.
   */
  ComingBack: { question: ComingBack };
  /**
   * Where a plant one job moved is standing now, which that job's card opens.
   *
   * It carries the job's own identifier and nothing else, which is the reading
   * the task detail route keeps rather than the offer's: everything the screen
   * needs is read back off the day, so a snapshot here would be a second copy
   * of a garden the gardener is in the middle of changing. A job the day no
   * longer carries, or one that has stopped moving anything, draws the ruled
   * card the pushed screens already draw for an answer that is not there.
   */
  Move: { taskId: string };
}

const TasksStack = createNativeStackNavigator<TasksStackParamList>();

/**
 * What sits inside the You tab: the list, and the two screens over it.
 *
 * The first screen carries the tab's own name for the same reason the Tasks
 * stack's does: the browser title on the web is the innermost focused route.
 * Neither of the other two takes a parameter, because each one is about the one
 * account the tab is already showing.
 *
 * **There were five over it until 6 September 2026, and three of them held one
 * question each.** `Place` stated the city and offered a control that opened
 * `City`; `Time` was setting up's step 4 with the counter off; `Message` was
 * two answers and an hour. The captain's playtest of 5 September 2026 asked for
 * fewer presses, and a screen whose whole content is one question the row
 * behind it already states the answer to is a press spent reading what the
 * gardener has just read. So the city row opens `City` itself, and the weekly
 * band, the daily message and its hour were all answered on the tab from that
 * day; see `screens/you-screen.tsx`.
 *
 * **Two of them came back on 11 September 2026 and neither is a screen that
 * went.** `Time` is the amount, the unit and the period the captain asked for
 * that day, which is three controls no row can carry, so it is the case the
 * captain's own rule about a setting with more than one control reserves a view
 * for; what went by that name was one question the row had already answered.
 * `Notifications` is the opposite case rather than a reversal of that one: the
 * captain asked for every kind of message to be adjustable and for the answers
 * to have a view of their own, so what stands behind that row is a list of
 * answers that grows with the catalogue rather than one question the row
 * already states. The daily message and its hour are two rows of it.
 */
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
    // The same mark, read correctly for the other arrangement. The surfaces
    // card states it as "a 2px bar above the icon", and above is where the
    // content is when the bar is at the foot, so on a rail that edge is the
    // trailing one. It keeps `border.meaningful`, it keeps the glyph's own
    // 24dp measure taken across the axis the destinations run along, and its
    // two rounded corners still face into the chrome.
    railMark: {
      borderBottomLeftRadius: tokens.radius.pill,
      borderTopLeftRadius: tokens.radius.pill,
      height: tokens.icon.size.md,
      position: 'absolute',
      right: 0,
      width: tokens.border.meaningful,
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
    // The rail. `.railnav` is `flex-direction: column; justify-content: center;
    // gap: 4px; padding: 8px 0; width: var(--nav-rail-width); border-right:
    // 1px`, and the hairline is inside the 80 exactly as the bar's 60dp height
    // carries its own, which is what leaves a destination 79dp of ink.
    //
    // The run is centred on the rail's own height because that is the placement
    // farthest from both system bars, which is the whole reason the bar moved.
    // At the foot the lowest destination would stand beside the system's own
    // Back button again, which is the adjacency this arrangement removes.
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
    // One destination on the rail. Everything inside it is the bar's own and
    // unchanged: the 24dp glyph, the `2xs` gap, the `xs` padding and
    // `labelSmall` declared in full, which is what makes it 59dp of ink here
    // exactly as it is on the bar. What it does not take is the bar's `flex`,
    // because the four are a centred run on the rail rather than four equal
    // shares of a row.
    railTab: {
      alignItems: 'center',
      gap: tokens.space['2xs'],
      justifyContent: 'center',
      minHeight: tokens.touch.control,
      paddingBottom: tokens.space.xs,
      paddingTop: tokens.space.xs,
    },
    // The content region the navigator lays a screen out in, which is what
    // keeps the head strip now that the rail runs the full height of the glass.
    //
    // It states the canvas because the strip is the one part of this region no
    // screen paints over. React Navigation's own default theme paints
    // `rgb(242, 242, 242)` there, which is not a colour in either palette, and
    // it drew a grey band across the top of every tab the day the strip moved
    // here. Measured 17 August 2026 at 823dp: `#F2F2F2` against the canvas's
    // own `#F7F0E5`.
    scene: {
      backgroundColor: color('bg.canvas', scheme),
    },
    // The whole page in the canvas colour, and nothing on it. It is what a
    // route draws for the one frame before the answer log has landed: see
    // `PlantRoute`, and `GardenScreen` for the same frame one level up.
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** What one destination needs, whichever axis the four are running along. */
interface DestinationProps {
  readonly name: keyof typeof TABS;
  readonly current: boolean;
  /** True while the four stand on the leading edge rather than at the foot. */
  readonly rail: boolean;
  readonly onPress: () => void;
}

/**
 * One destination: its glyph, its word, and the mark when it is the current one.
 *
 * One component for both arrangements, because they are one component in the
 * design system too. The mark is drawn on every destination and coloured only
 * on the current one, so the run does not shift as the gardener moves between
 * them, and it is out of the flex line rather than the first thing in it: on
 * the bar it hangs off the top edge and on the rail off the trailing edge, and
 * standing it in the line would make the whole chrome 2 plus 4 larger than the
 * drawing on every screen.
 */
function Destination({ name, current, rail, onPress }: DestinationProps): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const tab = TABS[name];
  const ink = color(current ? 'text.primary' : 'text.muted', scheme);
  const mark = rail ? styles.railMark : styles.mark;
  return (
    <Pressable
      accessibilityRole="button"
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

/**
 * The four destinations, in the arrangement this width asks for.
 *
 * The bar goes away behind a pushed screen because the two want the same edge
 * of one column, and a pushed screen has already replaced everything the bar
 * would sit under. **The rail stays**, because it is on the other axis: a
 * pushed screen replaces the content region beside it and nothing competes.
 * Taking it away and putting it back on every push would also slide the whole
 * content region 80dp sideways twice per visit, which is a larger movement than
 * the one it would be hiding.
 *
 * The bar's height includes the bottom inset rather than a fixed value, because
 * Android gesture navigation and three-button navigation give different insets
 * on the same device. It reads the inset directly rather than through
 * `useFootPadding`, because it is the one surface that adds no gap of its own:
 * the bar grows to swallow exactly what the phone reserved.
 *
 * **A rail is nearest three edges instead of one, and it pays two of them.**
 * The top it does not pay at all: the captain answered on 17 August 2026 that
 * the rail runs the full height of the glass, so its band, its hairline and its
 * background reach the top edge of the window and the head strip is kept by the
 * content region beside it instead. See `TabShell` below and `HeadStrip` in
 * `app.tsx`. The leading edge is the display cutout, which is nothing in
 * portrait and is where the rail stands in landscape, and it is paid as width
 * rather than out of the destination so that a destination is 79dp of ink on
 * every configuration. The bottom is whatever the phone reserved for its own
 * navigation. The reserve and the clearance stay two figures: the run keeps its
 * `space.xs` at each end whether the phone reserved anything or not, and it is
 * now centred on the whole window rather than on what was left under a strip.
 */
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
    // Both figures are worked out here rather than in the style, because the
    // lint rule that keeps a size on the scale reads arithmetic inside one as a
    // size landing on the scale by accident. The end of the run is the run's own
    // clearance over whatever the phone reserved, and the width grows by the
    // leading inset so that a destination keeps its 79dp of ink whatever the
    // cutout takes.
    const runEnd = insets.bottom + tokens.space.xs;
    const railWidth = tokens.layout.navRailWidth + insets.left;
    return (
      <View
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
  return <View style={[styles.bar, { paddingBottom: insets.bottom }]}>{destinations}</View>;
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

/**
 * The day itself, wired to the account and to the two places it leads.
 *
 * It is told whether it is the screen on the glass, which is the one thing the
 * day cannot work out for itself: a tab the gardener has left stays mounted
 * behind the one they went to, so the strip would otherwise write the
 * plan-moved line down as said to nobody. `useIsFocused` is React Navigation's
 * own answer and it accounts for the tab as well as for the detail view pushed
 * over this screen, so it is read here rather than in the screen, which is what
 * keeps the navigator this file's alone. See `day/use-plan-moved.ts`.
 */
function DayScreenRoute({
  navigation,
}: NativeStackScreenProps<TasksStackParamList, 'Tasks'>): React.JSX.Element {
  const { units } = useAccount();
  const tabs = useNavigation<BottomTabNavigationProp<TabParamList>>();
  const showing = useIsFocused();
  // The day's one door into the destructive surface, which opens after the
  // gardener answers that a crop is finished. It is on the root stack above the
  // tabs, so it is reached the way the two rows in the garden reach it rather
  // than through this tab's own stack; see `useOpenRemoval`.
  const openRemoval = useOpenRemoval();
  return (
    <TasksScreen
      onOpenGarden={() => {
        tabs.navigate('Garden');
      }}
      onMovePlant={(taskId) => {
        navigation.navigate('Move', { taskId });
      }}
      onComingBack={(question) => {
        navigation.navigate('ComingBack', { question });
      }}
      onOfferRest={(offer) => {
        navigation.navigate('Rest', { offer });
      }}
      onOpenTask={(taskId) => {
        navigation.navigate('Task', { taskId });
      }}
      onTakeOut={openRemoval}
      showing={showing}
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
      onMovePlant={(taskId) => {
        navigation.navigate('Move', { taskId });
      }}
      taskId={route.params.taskId}
      units={units.preferences}
    />
  );
}

/**
 * The screen the offer band opens, which is the resting screen with the offer's
 * own two sentences in front of it.
 *
 * One screen and two doors: `scenario-offer-to-pause.html` is explicit that this
 * is "the resting screen with an extra block above the answers, so there is one
 * implementation of the two answers rather than two". The other door is the
 * `Resting` route on the Garden tab, reached from the bed's own settings.
 *
 * Both answers are written down and both close the screen. Saying the bed is
 * still being tended writes a date of its own rather than nothing, because it is
 * what stops the offer coming back next week: "A gardener who says they are
 * still tending a bed and is asked again seven days later has been told the
 * product was not listening."
 *
 * There is no third control. The band was ignorable and this screen is leavable,
 * and neither writes anything; a drawn `Ask me later` would do what leaving
 * already does.
 */
function RestOfferRoute({
  navigation,
  route,
}: NativeStackScreenProps<TasksStackParamList, 'Rest'>): React.JSX.Element {
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  const { offer } = route.params;
  const back = (): void => {
    navigation.goBack();
  };
  return (
    <RestingScreen
      onAnswer={(answer) => {
        if (answer === 'rest') store.rest(offer.spaceId, today, today);
        else store.sayStillTending(offer.spaceId, today);
        back();
      }}
      onBack={back}
      state={restOfferScreen(offer)}
      title={offer.spaceName}
    />
  );
}

/**
 * The screen the coming-back band opens, which asks whether to pick a bed back
 * up.
 *
 * The third door onto the resting screen, and the same argument as the second:
 * one implementation of the two answers, with the block above them saying why
 * the product is asking. The captain asked for it on 25 August 2026, so that an
 * unpause is its own moment with its own questions rather than the plan carrying
 * on from where it stood a season ago.
 *
 * Both answers go through `rest`, which folds through `withResting` and clears
 * the product's own mark whichever way it was answered. So the question ends
 * when it is answered, and the plan is rebuilt from the answer against this
 * week's weather rather than resumed.
 *
 * **Nothing here says anything about a plant.** Leaving the screen writes
 * nothing at all, which leaves the bed resting and the question owed, and it is
 * asked again tomorrow rather than the product deciding a second time.
 */
function ComingBackRoute({
  navigation,
  route,
}: NativeStackScreenProps<TasksStackParamList, 'ComingBack'>): React.JSX.Element {
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  const { question } = route.params;
  const back = (): void => {
    navigation.goBack();
  };
  return (
    <RestingScreen
      onAnswer={(answer) => {
        store.rest(question.spaceId, restingAfterComingBack(question, answer), today);
        back();
      }}
      onBack={back}
      state={comingBackScreen(question)}
      title={question.spaceName}
    />
  );
}

/**
 * The screen a card that moves a plant opens, which asks where it went.
 *
 * The captain's instruction of 24 August 2026: a card that calls for a move
 * offers the move, and the gardener picks the destination from the containers
 * that space actually has. Which containers those are is `garden/move.ts`, and
 * whether this job moves anything at all is `day/moving.ts`; neither is decided
 * here.
 *
 * Everything is read off the day rather than carried in the parameter, so the
 * job, the plant and the bed are the ones the gardener is looking at now. A job
 * the day no longer carries draws the ruled card, exactly as the task detail
 * view does when the day moves on under it.
 *
 * The write is folded into the season and the plan is rebuilt with it, which is
 * `movePlanting`; the account hears about it through the ordinary garden edits,
 * like every other change to a garden the gardener already has.
 */
function MovePlantRoute({
  navigation,
  route,
}: NativeStackScreenProps<TasksStackParamList, 'Move'>): React.JSX.Element {
  const { units } = useAccount();
  const store = useSeasonStore();
  const day = useDay(units.preferences);
  const onTheDay =
    day.openJobs === null
      ? null
      : theDayStillCarries(day.season, day.openJobs, route.params.taskId);
  const subject = moveOfferedBy(onTheDay, day.season);
  const back = (): void => {
    navigation.goBack();
  };
  // The day has moved on from the job, which is the same absence the task
  // detail view draws and the same card: the clock rebuilt the day underneath a
  // pushed screen, and there is nothing left to say where a plant went for.
  if (subject === null)
    return (
      <MissingAnswerScreen backLabel={BACK} missing="job" onBack={back} title={TAB_LABELS.tasks} />
    );
  return (
    <MoveScreen
      onAnswer={(containerId) => {
        store.movePlanting(subject.space.id, subject.planting.id, containerId, day.today);
        back();
      }}
      onBack={back}
      state={moveScreen(subject.space, subject.planting, subject.crop, subject.plantName)}
      title={subject.space.name}
    />
  );
}

/** The Tasks tab: the day, with the detail view pushed over it. */
function TasksTab(): React.JSX.Element {
  return (
    <TasksStack.Navigator screenOptions={{ headerShown: false }}>
      <TasksStack.Screen component={DayScreenRoute} name="Tasks" />
      <TasksStack.Screen component={TaskDetailRoute} name="Task" />
      <TasksStack.Screen component={RestOfferRoute} name="Rest" />
      <TasksStack.Screen component={ComingBackRoute} name="ComingBack" />
      <TasksStack.Screen component={MovePlantRoute} name="Move" />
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
 * **The naming screen is a route on the same three counts**, and it takes the
 * space and, where the row was a container's, the container inside it. Two
 * plain identifiers rather than the row itself, for the same reason: a
 * navigation parameter has to survive being written down and read back, and a
 * row carries prose the screen rebuilds from the garden anyway.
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
  Name: { spaceId: string; containerId?: string };
  AddSpace: undefined;
  /**
   * The one question that puts a plant in a bed the gardener already has.
   *
   * **The container is optional, and which of the two ways in was taken is the
   * whole of what it says.** Opened from the bed itself it is left off, and the
   * flow chooses a container per crop the way it always has; opened from one
   * container's own screen it names that container, and every crop the gardener
   * ticks goes into that one. The question the second asks is which crops go in
   * *this* one, which is the captain's own ask of 11 September 2026, so it is
   * one container for the run rather than one per tick.
   */
  AddPlanting: { spaceId: string; containerId?: string };
  /**
   * One plant, which is the screen a row of the bed's own list opens.
   *
   * Both identifiers, because a plant is reached through the bed that holds it:
   * that is how every write about a planting is addressed, and it is what lets
   * the screen say which of four beds the gardener is looking into.
   */
  Plant: { spaceId: string; plantingId: string };
  /**
   * How many more of one plant, which is what that plant's own control opens.
   *
   * The same two identifiers the plant carries, because the form is about that
   * one planting and every write about a planting is addressed through the bed
   * that holds it. How many more the gardener is asking for is deliberately not
   * a parameter: it is not a fact about the garden until it is committed, so it
   * is held by the screen and written by the one press that commits it.
   */
  AddMore: { spaceId: string; plantingId: string };
  /** What every plant in one bed needs to grow in. */
  Setup: { spaceId: string };
  /** What one bed is, which is the screen the last row of its block opens. */
  Settings: { spaceId: string };
  /** Whether the product is planning for that bed. */
  Resting: { spaceId: string };
  /** What there is in it to plant in. */
  Containers: { spaceId: string };
  /** One of those things. */
  Container: { spaceId: string; containerId: string };
  /** Whether the product is planning for that one thing. */
  ContainerResting: { spaceId: string; containerId: string };
  /**
   * One of that container's four answers, asked again on its own screen.
   *
   * The question is a parameter rather than a route of its own, because all four
   * are setting up's own screens with the counter taken off and a route each
   * would be four copies of one wiring.
   */
  ContainerAnswer: { spaceId: string; containerId: string; ask: ContainerQuestion };
  /**
   * One more thing to plant in, at the question the run has reached.
   *
   * The index rather than the question, because the list grows as the gardener
   * answers: question two cannot be built until question one has said what the
   * container is. That is the same shape setting up's own step 3 route takes.
   */
  AddContainer: {
    spaceId: string;
    at?: number;
    said?: AddContainerAnswers;
    /**
     * Whether this is the list behind question six's second screen.
     *
     * A parameter rather than a route of its own, for the reason setting up
     * draws it over the question rather than as a step: it is the second screen
     * of one question and it carries that question's own counter.
     */
    naming?: boolean;
  };
  /**
   * How much sun the bed gets, which is asked as a run of three screens.
   *
   * The answers already given travel in the parameters and the last screen
   * writes, so an interrupted run leaves the bed exactly as it was. Only the
   * first of the three can be read back out of what is stored, so the other two
   * are asked again rather than marked. See `garden/sun.ts`.
   */
  Sun: { spaceId: string; ask: SunQuestion } & SunRun;
}

const GardenStack = createNativeStackNavigator<GardenStackParamList>();

/** The gardener's own spaces, drawn. */
function GardenScreenRoute({
  navigation,
}: NativeStackScreenProps<GardenStackParamList, 'Garden'>): React.JSX.Element {
  const { units } = useAccount();
  return (
    <GardenScreen
      onAddContainer={(spaceId) => {
        navigation.navigate('AddContainer', { spaceId });
      }}
      onAddPlanting={(spaceId) => {
        navigation.navigate('AddPlanting', { spaceId });
      }}
      onAddSpace={() => {
        navigation.navigate('AddSpace');
      }}
      onOpenName={(target) => {
        // The key is left off rather than set to nothing, because the parameter
        // list is exact: a space's row names no container at all.
        navigation.navigate(
          'Name',
          target.thing === 'container'
            ? { spaceId: target.spaceId, containerId: target.containerId }
            : { spaceId: target.spaceId },
        );
      }}
      onOpenPlant={(spaceId, plantingId) => {
        navigation.navigate('Plant', { spaceId, plantingId });
      }}
      onOpenPurpose={(spaceId) => {
        navigation.navigate('Purpose', { spaceId });
      }}
      onOpenSettings={(spaceId) => {
        navigation.navigate('Settings', { spaceId });
      }}
      onOpenSetup={(spaceId) => {
        navigation.navigate('Setup', { spaceId });
      }}
      units={units.preferences}
    />
  );
}

/**
 * One plant, over the bed it stands in.
 *
 * A route rather than a sheet over the space, because what it answers is what
 * this plant is and how it is doing rather than one figure. The captain's
 * playtest of 3 September 2026 asked for exactly that: "Click on a plant again
 * with more information".
 */
function PlantRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Plant'>): React.JSX.Element {
  const { units } = useAccount();
  const styles = useThemed(THEMES);
  const { spaceId, plantingId } = route.params;
  // The bed is read beside the plant so the two absences are told apart, which
  // is the pair `useHeldContainer` already reads for the three routes reached by
  // two identifiers. `usePlant` answers null for a bed that has gone and for a
  // plant that has, and only one of those two sentences is true of each.
  const space = useHeldSpace(spaceId);
  const opened = usePlant(spaceId, plantingId, units.preferences);
  const plant = opened.plant;
  const back = (): void => {
    navigation.goBack();
  };

  // The one frame before the answer log lands, which is the same bare canvas the
  // Garden tab draws one level up. It is told apart from the plant being gone
  // rather than folded into it, because the other answer is a failure card and
  // every gardener opening a plant would read it for a frame.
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
    // `named` is the honest one of the five here and no sixth case is wanted:
    // the bed is standing, and the identifier the screen was opened with names
    // nothing in it, which is `REASON_BY_ANSWER.named` word for word. What the
    // gardener reads is the naming screen's own sentence, so its `nothing here
    // to name` clause is a design-system question rather than a case question;
    // it is a row of the `Design system catch-up` list in
    // `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.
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
      // The container's own screen, which is the one that already exists: the
      // captain asked for container settings on the plant, and firstmate settled
      // that this view reaches the routes the product already has rather than
      // growing a second surface saying the same things.
      onOpenContainer={(containerId) => {
        navigation.navigate('Container', { spaceId, containerId });
      }}
      plant={plant}
      units={units.preferences}
    />
  );
}

/**
 * How many more of one plant, over the plant it is about.
 *
 * A route rather than a sheet for the reason the plant under it is one: the
 * answer is not recorded until it is committed, so the screen needs a control to
 * commit on and a bar to leave by, and a scrim would take a half-answered
 * question away.
 *
 * It leaves the moment the count is written, so the gardener lands back on the
 * plant with the new number already stated on it, which is what makes the form a
 * form rather than a second place the count lives.
 */
function AddMoreRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'AddMore'>): React.JSX.Element {
  const { spaceId, plantingId } = route.params;
  // The bed is read beside the form so the two absences are told apart, exactly
  // as `PlantRoute` reads them: `useAddMore` answers null for a bed that has
  // gone and for a plant that has, and only one of those two sentences is true
  // of each.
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

/**
 * What every plant in one bed needs to grow in.
 *
 * The list of it was a block at the foot of the space until 3 September 2026,
 * and the captain's playtest of that day refused it: "instead of showing a huge
 * list of things that they need to do it is messy hard to read and hard to
 * follow". So the space carries one control and this is the screen behind it.
 * That control is drawn only where something is outstanding, and the row
 * `SpaceSettingsRoute` wires below is there at every count, because it is about
 * the record rather than about work still owed, so this route is opened on a bed
 * with nothing planted in it by an ordinary press rather than by a race.
 *
 * There is no frame to draw for: nothing on this screen is read out of the
 * answer log, because what a plant needs to grow in is a fact about the plant
 * and the container it stands in rather than about a day.
 */
function SpaceSetupRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Setup'>): React.JSX.Element {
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
        title={WHAT_EACH_NEEDS}
      />
    );
  }
  return <SpaceSetupScreen onBack={back} onMark={held.mark} setup={held.setup} />;
}

/**
 * The five steps that describe one more space, over the garden it joins.
 *
 * Both ways out land on the same screen, and both are the gardener's own act:
 * stepping back off the first question is leaving, and finishing is the space
 * being added. What separates them is what the garden looks like afterwards,
 * which is the whole of the visible consequence the design system asks for.
 *
 * A season that names no week says so and is left by the way back, rather than
 * drawing nothing. That is the seeded garden and only the seeded garden: it is
 * a fixture with nobody behind it, so nobody was ever asked, and a shortlist
 * sized from a band nobody gave would be the product guessing. See
 * `carriedFrom`, and `missing-answer.ts` for what is drawn instead: this
 * route answered `null` until 19 August 2026, which is a page with no bar, no
 * words and no drawn way off it.
 */
function AddSpaceRoute({
  navigation,
}: NativeStackScreenProps<GardenStackParamList, 'AddSpace'>): React.JSX.Element {
  const { units, city } = useAccount();
  const season = useSeason();
  const carried = carriedFrom(season, cityOf(season, city.stored));
  const caps = gardenCaps(season.spaces, CURRENT_ALLOWANCES);
  const held = heldFromAddingASpace(caps);
  const back = (): void => {
    navigation.popTo('Garden');
  };

  // Before the flow rather than inside it. The plan is asked once, here, so a
  // gardener whose plan holds no more garden is told so instead of being walked
  // through six questions and refused at the end of them.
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

/**
 * The one question that puts a plant in a space the gardener already has.
 *
 * The plan is asked before the flow starts, exactly as adding a space asks it,
 * and only the plantings ceiling is asked about: this flow describes no place
 * and buys no container, so the other two counts cannot move.
 *
 * A season that names no week says so and is left by the way back, for the
 * reason adding a space does the same: that is the seeded garden and only the
 * seeded garden, a fixture with nobody behind it, and a shortlist sized from a
 * band nobody gave would be the product guessing.
 *
 * A space the identifier no longer names says so as well, and it is a different
 * card because it is a different fact: it is a race rather than a fault, and
 * the gardener is told the space went rather than being teleported. Both used
 * to be one `null`, which is the blank page the walkthrough of 19 August 2026
 * met three times. See `missing-answer.ts`.
 *
 * **A container the route names and the bed no longer holds says so too**, in
 * the same words `ContainerRoute` says it one screen back, because the flow was
 * opened from that container's own screen and every crop the gardener ticks is
 * going into it: planting them somewhere else instead would be the product
 * answering a question nobody asked.
 */
function AddPlantingRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'AddPlanting'>): React.JSX.Element {
  const { units } = useAccount();
  const season = useSeason();
  // The app's one clock, as every other surface reads it. The list of what is
  // already growing states one fact about the calendar, so it needs the day.
  const today = deviceDateOf(useClock());
  const caps = gardenCaps(season.spaces, CURRENT_ALLOWANCES);
  const held = heldFromAddingAPlant(caps);
  const { spaceId, containerId } = route.params;
  const space = season.spaces.find((held_) => held_.id === spaceId);
  // Nothing where the bed itself opened the flow, which is the flow choosing a
  // container per crop exactly as it always has.
  const container =
    containerId === undefined
      ? null
      : (space?.containers.find((held_) => held_.id === containerId) ?? undefined);
  const back = (): void => {
    navigation.popTo('Garden');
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
      onLeave={back}
      // `AddPlanting` and `Plant` are both on this stack, so opening a plant
      // from here pushes its own screen over this one and the way back is the
      // bar it already carries.
      onOpenPlant={(plantingId) => {
        navigation.navigate('Plant', { spaceId: route.params.spaceId, plantingId });
      }}
      roomLeft={caps.plantings.left}
      // The season's own reading for today rather than a fresh one, because the
      // question asked here is about the day the gardener is standing in and the
      // plan behind this screen was built against that same forecast.
      soilTemperatureC={weatherOf(season, today)?.soil_temperature_c ?? null}
      space={space}
      timeInvestment={season.timeInvestment}
      units={units.preferences}
    />
  );
}

/**
 * The space one pushed screen is about, found by the identifier the route names.
 *
 * **Found by identifier and never by falling back to the first space.** `spaceOf`
 * does fall back, deliberately, because the tab always has a space open; a
 * screen that changes one named space must not write to a different one, so
 * every route below reads this instead and draws the ruled card where it
 * answers nothing.
 *
 * One reading rather than eight, because eight copies of a lookup is eight
 * places for that rule to be relaxed one at a time.
 *
 * @param spaceId - The identifier the route carries.
 * @returns The space, or undefined where the garden holds no such bed.
 */
function useHeldSpace(spaceId: string): GardenSpace | undefined {
  const season = useSeason();
  return gardenOf(season).spaces.find((held) => held.id === spaceId);
}

/** One thing to plant in, and the bed the identifier says holds it. */
interface HeldContainer {
  /** The bed, or undefined where the identifier names none. */
  readonly space: GardenSpace | undefined;
  /** The thing in it, or undefined where either identifier names none. */
  readonly container: Container | undefined;
}

/**
 * The container two identifiers name, with the bed that holds it.
 *
 * Three routes reach a container by a pair of identifiers and every one of them
 * has to say which half of the pair went missing, so the pair is read once here
 * rather than three times: `missing` on the card is `space` where the bed itself
 * has gone and `named` where the bed is there and the group in it is not.
 *
 * Both halves can be undefined at once and that is a race rather than a fault:
 * the bed or the group went while the screen was opening. See `useHeldSpace`.
 *
 * @param spaceId - The bed.
 * @param containerId - The thing in it.
 * @returns Both, either of which may be undefined.
 */
function useHeldContainer(spaceId: string, containerId: string): HeldContainer {
  const space = useHeldSpace(spaceId);
  return { space, container: space?.containers.find((held) => held.id === containerId) };
}

/**
 * What one space is for, over the space it belongs to.
 *
 * Choosing records the answer and leaves, which is the whole act: the row this
 * was opened from already stated what stood, so there is nothing further to do
 * here once a different answer has been pressed.
 *
 * **A space the identifier no longer names says so, and the way back is the
 * bar.** It is reachable only if the space went while the screen was opening,
 * which is a race rather than a fault. This route drew nothing at all and this
 * comment claimed it stepped out; it did neither, so what a gardener got was a
 * page with no bar, no words and no drawn way off it. Stepping out is not the
 * fix either, because a screen that closes itself is as silent as a blank one:
 * the gardener pressed a row and would be handed back the garden with nothing
 * said about why. So it states the fact and leaves the leaving to them.
 *
 * A space that is here and states no purpose is the other half of the same
 * guard and gets its own card, because it is a different fact: nothing has gone
 * anywhere and there is simply no answer yet to change. Nothing reaches it
 * today, because the row that opens this screen is not drawn on a space with no
 * purpose, and it is kept whole for the day something else opens it. See
 * `missing-answer.ts`.
 */
function SpacePurposeRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Purpose'>): React.JSX.Element {
  const store = useSeasonStore();
  // Found by identifier and never by falling back to the first space. `spaceOf`
  // does fall back, deliberately, because the tab always has a space open; a
  // screen that changes one named space must not write to a different one.
  const space = useHeldSpace(route.params.spaceId);
  const back = (): void => {
    navigation.popTo('Garden');
  };

  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_PURPOSE}
        missing="space"
        onBack={back}
        title={WHAT_THIS_BED_IS_FOR}
      />
    );
  }
  if (space.purpose === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_PURPOSE}
        missing="purpose"
        onBack={back}
        title={space.name}
      />
    );
  }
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

/**
 * What the gardener calls one thing, over the space it belongs to.
 *
 * Pressing the control records the name and leaves, which is the whole act, the
 * same way choosing ends the purpose screen beside it in the same block.
 *
 * **Two absences and two different cards.** A space the identifier no longer
 * names is the same race the purpose route guards, and gets the same card. A
 * space that is here and no longer holds the container the row was drawn on is
 * the other, and is a different fact, so it says a different thing. Both state
 * the fact and leave the leaving to the gardener, because a screen that closes
 * itself is as silent as a blank one. See `missing-answer.ts`.
 *
 * **The account is told the thing was called something else before the device's
 * own copy changes**, and that ordering is the whole of why this route does two
 * things rather than one. A garden written before the identities existed is
 * recognised by the name the account holds, so the record of that name has to be
 * written while it is still readable; a moment later the season carries the new
 * word and nothing on the handset remembers the old one. It is fire and forget,
 * like every other ledger write: what it costs when it is refused is the
 * recognition of one bed and never the name. See `accountNameFor` in
 * `garden/identities.ts`.
 */
function NamingRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Name'>): React.JSX.Element {
  const store = useSeasonStore();
  const { spaceId, containerId } = route.params;
  // Found by identifier and never by falling back to the first space, for the
  // reason the purpose route gives: a screen that names one thing must not write
  // to another.
  const space = useHeldSpace(spaceId);
  // One step back and never a jump to the garden's root, because this is the one
  // screen in the stack that is reached from two depths: a bed's own row opens it
  // from the Garden itself, and a container's row opens it from
  // Garden, Settings, Containers, Container. `popTo` threw the three screens
  // between those away, so a gardener who renamed a container was put back at the
  // top of the garden rather than on the container they had just named.
  const back = (): void => {
    navigation.goBack();
  };

  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_NAME}
        missing="space"
        onBack={back}
        title={whatYouCall(SPACE_NOUN)}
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

/**
 * What one bed is, and everything about it a gardener can change.
 *
 * The captain settled the split on 24 August 2026 and `garden-space-settings.html`
 * draws it: anything the task generator reads to decide what to grow and when is
 * fixed for the life of the space, so this screen states those facts and changes
 * none of them, and everything else about a bed is changed from here.
 *
 * **The confirmation is not on this stack, deliberately.** Every other screen
 * this tab opens is pushed over the tab and keeps the bar or the rail beside it;
 * `component-confirm-destructive.html` gives that one the whole screen with
 * nothing else on it, so it is registered above the tabs instead. See
 * `useOpenRemoval`.
 *
 * A space the identifier no longer names is the same race the purpose route
 * guards and gets the same card, for the same reason: a screen that closes
 * itself is as silent as a blank one.
 */
function SpaceSettingsRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Settings'>): React.JSX.Element {
  const season = useSeason();
  const store = useSeasonStore();
  const openRemoval = useOpenRemoval();
  const today = deviceDateOf(useClock());
  const garden = gardenOf(season);
  // Found by identifier and never by falling back to the first space, for the
  // reason the purpose route gives.
  const { spaceId } = route.params;
  const space = garden.spaces.find((held) => held.id === spaceId);
  const back = (): void => {
    navigation.popTo('Garden');
  };

  if (space === undefined) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_SETTINGS}
        missing="space"
        onBack={back}
        title={WHAT_I_PLAN_THIS_BED_AGAINST}
      />
    );
  }
  return (
    <SpaceSettingsScreen
      acts={{
        onSun: () => {
          // The first of the three, which is the figure the row itself states.
          // The two after it are what stands around the bed, and neither can be
          // read back out of what is stored, so both are asked again as part of
          // the same run. See `garden/sun.ts`.
          navigation.navigate('Sun', { spaceId, ask: 'sunHours' });
        },
        onContainers: () => {
          navigation.navigate('Containers', { spaceId });
        },
        onSetup: () => {
          // The second way to this screen and the one that is always open. The
          // control on the space itself is absent once nothing is outstanding,
          // so without this row a gardener who answered the last card could not
          // reach what their plants are standing in again. See `garden/setup.ts`.
          navigation.navigate('Setup', { spaceId });
        },
        onFitting: (fitting) => {
          const glass = space.greenhouse;
          if (glass === undefined) return;
          const fitted =
            fitting === 'thermometer' ? glass.thermometer !== 'none' : glass.ventilation !== 'none';
          store.setFitting(spaceId, fittingAfterPress(fitting, fitted), today);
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

/**
 * Whether the product is planning for one bed, asked as two answers.
 *
 * Resting is reversible, so it takes no confirmation: the whole of the answer is
 * the two choices, and one press on the same row undoes it. See
 * `garden/resting.ts`, which holds the captain's reasoning and the card's.
 */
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
        store.rest(
          spaceId,
          spaceAfterRestAnswer(space, answer, today).resting_since ?? null,
          today,
        );
        back();
      }}
      onBack={back}
      state={restingScreen(space)}
      title={space.name}
    />
  );
}

/**
 * How much sun the bed gets and what stands around it, asked as one run.
 *
 * Three screens, because the captain settled on 25 August 2026 that the hours
 * are the gardener's own answer rather than an assumption: the run opens on
 * that question, and the two about what is beside and above the bed follow it in
 * the order the six questions themselves are asked in. Setting up asks the hours
 * as a step of its own and asks neither of the other two at all since the
 * captain's playtest of 5 September 2026, so this run is the one place a
 * gardener answers them. The two after the first are asked again rather than
 * marked, because `garden_spaces.shade_level` is the heavier of them and neither
 * is readable back out of it.
 *
 * Each screen carries what has been answered so far in the route's own
 * parameters and the last one writes, so an interrupted run leaves the bed
 * exactly as it was.
 *
 * Under glass the run is two screens, because `questionsFor` never asks what is
 * above a place that is covered by definition, and `garden/sun.ts` takes this
 * run out of that one table rather than asking the exposure a second time.
 */
function SunRoute({
  navigation,
  route,
}: NativeStackScreenProps<GardenStackParamList, 'Sun'>): React.JSX.Element {
  const store = useSeasonStore();
  const { spaceId, ask, ...held } = route.params;
  const space = useHeldSpace(spaceId);
  // One step back and never a jump to the garden's root, for the reason the
  // naming route gives: this run is opened from the bed's own settings and from
  // nowhere else, so `popTo('Garden')` threw that screen away and put a gardener
  // who had just answered the sun back at the top of the garden.
  //
  // One step is the whole run, rather than one question of it. `navigate('Sun')`
  // from a screen that is already `Sun` reuses that route and rewrites its
  // parameters, so the run is one screen answering three questions in turn and
  // never three screens on the stack. The screen under it is the settings the
  // run was opened from, whichever question it is standing on.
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
    // Null is a run that was entered part way through, which nothing in the app
    // can do. It is abandoned rather than half written; `garden/sun.ts` says
    // why.
    const settled = sunAnswer(run);
    if (settled !== null) store.setSun(spaceId, settled.hours, settled.shade);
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

/** What there is in one bed to plant in, with the way in to adding one under it. */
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
        title={WHAT_IS_IN_THIS_BED}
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

/**
 * One of those things, and everything about it a gardener can change.
 *
 * The kind is fixed and the row says why, which is the same split the space's
 * own settings make one level up: a kind decides what fills a container, what
 * fits in it and how deep it goes, so a raised bed turning into a grow bag is a
 * different container rather than a correction.
 */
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
        title={WHAT_IS_IN_THIS_BED}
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
      title={container.label}
    />
  );
}

/**
 * Whether the product is planning for one thing in a bed, asked as two answers.
 *
 * The bed's own resting screen one level down, in the same drawing and with the
 * same two answers, because it is the same act on a smaller subject. Resting is
 * reversible, so it takes no confirmation here either.
 *
 * The bed is left exactly as it is. A bed whose every container is resting is
 * not a resting bed; see `garden/resting.ts`.
 */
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

/**
 * One of a container's four answers, asked again on its own screen.
 *
 * The words are setting up's own: `containerAsk` takes the question out of
 * `questionsFor` rather than writing a second wording of a settled question, and
 * the band the stored figure falls in is what is marked.
 */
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
        // Which half went is read the way the other two container routes read
        // it. This said `named` whatever had gone, so a gardener whose bed went
        // while the screen was opening was told the group in it could not be
        // found, about a bed that was no longer there either.
        missing={space === undefined ? 'space' : 'named'}
        onBack={back}
        title={WHAT_IS_IN_THIS_BED}
      />
    );
  }
  return (
    <AskScreen
      ask={{ ...asked, note: null }}
      backLabel={BACK_FROM_CONTAINER_ANSWER}
      onAnswer={(value) => {
        if (ask === 'count') store.setContainerCount(spaceId, containerId, Number(value), today);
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

/**
 * The three questions behind the control at the foot of the container list.
 *
 * The run is held in the route's own parameters rather than in a store, because
 * a container half described is not a fact about the garden: stepping back off
 * the first question leaves nothing behind, and Android's own back control walks
 * the run backwards one answer at a time for free.
 *
 * The last answer is what writes. `containerFrom` refuses to build a container
 * while any answer is missing, so a run that is interrupted anywhere adds
 * nothing at all.
 */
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

  // Before the flow rather than inside it, exactly as adding a space and adding
  // a plant each ask it. This route had no gate at all until 25 August 2026,
  // which is the third of the three doors into a bigger garden and the one that
  // was left open: a gardener whose plan held no more container was walked
  // through three questions and had the container written anyway.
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
  // The last answer is what writes, and on a container the gardener says already
  // holds something the last answer is the list rather than the question: the
  // plants are part of the same description, so writing at the question would
  // add an empty bed and then plant it.
  const write = (answers: AddContainerAnswers): void => {
    const container = containerFrom(space, answers, units.preferences);
    if (container === null) return;
    const growing = growingPlantings({
      idPrefix: `${container.id}-growing`,
      container,
      exposure: space.exposure,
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
    navigation.popTo('Containers', { spaceId });
    // After the device holds it, and never before. Nothing is said about a
    // write that did not happen, because the bed is in the gardener's own
    // garden either way and there is nothing they could do about the rest.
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
        if (!containerIsDescribed(space, answered)) {
          navigation.push('AddContainer', { spaceId, at: at + 1, said: answered });
          return;
        }
        write(answered);
      }}
      onBack={back}
      question={question}
      units={units.preferences}
    />
  );
}

/** Every curated crop, as the list the growing narrowing reads. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/**
 * Sends the container, and then whatever is already growing in it.
 *
 * Two calls in that order rather than one, because `add_container` is what mints
 * the row a plant names as the container it stands in: `plantingTarget` reads
 * that identity out of the ledger the first write records it in, so a plant sent
 * before it would name a container the account has never heard of. A container
 * that did not land therefore sends no plants at all, which is the honest
 * outcome rather than half a bed.
 *
 * Neither call retries and neither says anything on any screen, for the reason
 * both modules state: the bed and its plants are in the gardener's own garden
 * whatever the network did.
 *
 * @param space - The space the container joined, as the device holds it.
 * @param cellKey - The climate cell the garden's place sits in.
 * @param container - The container.
 * @param growing - The plants the gardener said are already in it.
 * @param named - The slugs they named, which the records are read back from.
 */
async function writeContainer(
  space: GardenSpace,
  cellKey: string,
  container: Container,
  growing: readonly Planting[],
  named: readonly string[],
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

/**
 * The curated record behind each crop the gardener named, keyed by slug.
 *
 * The season's own catalogue has to learn a crop that entered the garden here,
 * because a rebuild reads it and a plant whose record it cannot find is a plant
 * no rule can speak for. A slug no record answers to is left out, which is the
 * same rule `growingPlantings` keeps about the same list.
 *
 * @param named - What the gardener named.
 * @returns The records, keyed by slug.
 */
function cropsNamed(named: readonly string[]): ReadonlyMap<string, CropRecord> {
  return new Map(
    named.flatMap((slug) => {
      const crop = CROP_CATALOGUE[slug];
      return crop === undefined ? [] : [[slug, crop] as const];
    }),
  );
}

/**
 * What one answer of that run is stored as.
 *
 * How many is the one answer that is a number, because it is the group\'s own
 * `quantity`. Everything else is stored as the identity it was offered under,
 * which is a band id or one of a closed pair. `valueOf` in
 * `screens/onboarding/space.tsx` says the same thing about the same answers, and
 * the two are not shared because that one writes into a different shape.
 *
 * @param question - The question being answered.
 * @param value - The identity of the option pressed.
 * @returns The answer.
 */
function valueForContainer(question: Question, value: string): string | number {
  return question.id === 'count' ? Number(value) : value;
}

/**
 * Every route of this stack that can be entered with nothing to draw.
 *
 * Exported for `screens/missing-answer-routes.test.tsx`, and mounted there with
 * the parameters and the season that used to make each one draw nothing. React
 * Navigation is a stand-in under the drawn test runner: every registered screen
 * renders at once whatever the state says, `initialParams` is the only way a
 * parameter reaches one, and the navigation object it hands a screen carries no
 * `popTo`. So a walk through `GardenTab` can neither tell them apart nor press
 * the way off any of them, and handing a route its own two props is what can. `SeasonContextForTests` in `use-season.tsx` is the same idiom.
 */
export const GARDEN_ROUTES_FOR_TESTS = {
  AddSpaceRoute,
  AddPlantingRoute,
  PlantRoute,
  SpaceSetupRoute,
  SpacePurposeRoute,
  NamingRoute,
  SpaceSettingsRoute,
  ContainerRestingRoute,
  RestingRoute,
  SunRoute,
  ContainerListRoute,
  ContainerRoute,
  ContainerAnswerRoute,
  AddContainerRoute,
} as const;

/**
 * The Garden tab: the gardener's spaces, with one answer's screen over them.
 *
 * Exported so that a walk can press the add card and land where a gardener
 * lands, rather than mounting a route by name. `screens/add-space-walkthrough.test.tsx`
 * is the one caller outside this file, and it is the stack rather than the tab
 * bar because what it walks is the five screens inside this navigator.
 */
export function GardenTab(): React.JSX.Element {
  return (
    <GardenStack.Navigator screenOptions={{ headerShown: false }}>
      <GardenStack.Screen component={GardenScreenRoute} name="Garden" />
      <GardenStack.Screen component={PlantRoute} name="Plant" />
      <GardenStack.Screen component={AddMoreRoute} name="AddMore" />
      <GardenStack.Screen component={SpaceSetupRoute} name="Setup" />
      <GardenStack.Screen component={SpacePurposeRoute} name="Purpose" />
      <GardenStack.Screen component={NamingRoute} name="Name" />
      <GardenStack.Screen component={AddSpaceRoute} name="AddSpace" />
      <GardenStack.Screen component={AddPlantingRoute} name="AddPlanting" />
      <GardenStack.Screen component={SpaceSettingsRoute} name="Settings" />
      <GardenStack.Screen component={RestingRoute} name="Resting" />
      <GardenStack.Screen component={ContainerRestingRoute} name="ContainerResting" />
      <GardenStack.Screen component={SunRoute} name="Sun" />
      <GardenStack.Screen component={ContainerListRoute} name="Containers" />
      <GardenStack.Screen component={ContainerRoute} name="Container" />
      <GardenStack.Screen component={ContainerAnswerRoute} name="ContainerAnswer" />
      <GardenStack.Screen component={AddContainerRoute} name="AddContainer" />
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
  const { session, units, timeInvestment, city } = useAccount();
  const season = useSeason();
  return (
    <YouScreen
      city={cityOf(season, city.stored)}
      // The city is a device key, so the one thing that can refuse a change is
      // storage, and the row it is about is on this tab.
      citySaveFailed={city.saveFailed}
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
      session={session}
      time={timeInvestment}
      units={units}
    />
  );
}

/**
 * Changing the city a new bed is planned against, over the tab it came off.
 *
 * The store is read from the account rather than from this screen, so the row
 * behind it and the change made here are one copy: see `account.tsx`. Both ways
 * off the flow land back on the tab, because the change reaches a bed that does
 * not exist yet and there is nothing there to look at afterwards.
 *
 * It landed on a screen that stated the city until 6 September 2026, and that
 * screen was one control and a disclosure; the row on the tab states the city
 * itself now, so this lands where the answer is drawn.
 */
function ChangeCityRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'City'>): React.JSX.Element {
  const { city } = useAccount();
  const season = useSeason();
  const flow = useChangeCity(city, () => {
    navigation.popTo('You');
  });
  return (
    <ChangeCityScreen
      beds={season.spaces.length}
      flow={flow}
      standing={cityOf(season, city.stored)}
    />
  );
}

/**
 * How much time the gardener will give, over the tab it came off.
 *
 * The store is read from the account rather than from this screen, so the row
 * behind it and the answer made here are one copy, which is the reading
 * `ChangeCityRoute` above already takes of the city.
 *
 * **Nothing is confirmed and nothing is committed on the way out**, because
 * every press on the view is itself the answer: `useTimeInvestment` writes it
 * through `account-writes.ts`, and the way back in the bar is the whole way
 * out. So a write the account would not take is said on the tab this was opened
 * from, over the row that states it, rather than on a screen the gardener has
 * already left.
 */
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

/**
 * Every kind of message the product sends, over the tab it came off.
 *
 * The store is read from the account rather than from this screen, so the one
 * row on the tab and every answer here are one copy of the account's own
 * reading: see `account.tsx`.
 */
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

/**
 * Which build is drawing all of this.
 *
 * Read once at module load rather than per render, the same reading the You tab
 * takes of the account's own settings: both halves are module constants on the
 * Expo side, so a copy cannot change build while it is running.
 */
const BUILD = readBuildIdentity();

/** The account in full, over the list it was opened from. */
function AccountRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'Account'>): React.JSX.Element {
  const { session } = useAccount();
  const openRemoval = useOpenRemoval();
  return (
    <AccountScreen
      build={BUILD}
      email={session.user.email ?? null}
      onBack={() => {
        navigation.popTo('You');
      }}
      // Nothing is navigated when the account really goes: the purge ends the
      // session, `useSession` is what is watching, and this whole tree is taken
      // down and replaced by the sign-in screen. The confirmation navigating
      // back would be a screen returning to a tab of an account that no longer
      // exists.
      onDeleteAccount={() => {
        openRemoval({ kind: 'account' });
      }}
      // A sign-out that works ends the session, which takes this whole tree
      // down and leaves the sign-in screen in its place. Nothing here has to
      // navigate for that: `useSession` is what is watching. One that never
      // answers releases the control instead, because the call handed over is
      // already bounded by the wait budget; the screen goes on taking its call
      // as an argument, so nothing about its own contract moves.
      onSignOut={signOutWithinTheBudget}
    />
  );
}

/** The You tab, which holds the garden's own facts, its settings and the account. */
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

/** Drawn once rather than inline, so the navigator does not remount its bar each render. */
function renderTabBar(props: BottomTabBarProps): React.JSX.Element | null {
  return <TabBar {...props} />;
}

/**
 * The root: the four tabs, and the one route that covers them.
 *
 * `Remove` is a route of this navigator rather than of the stack it is opened
 * from, which is what `component-confirm-destructive.html` asks for by name: it
 * is presented as a contained modal "so it covers the tab bar and the rail".
 * A route registered inside the Garden stack or the You stack would be laid out
 * inside the tab navigator's own content region, so the bar would still be
 * drawn under it and the rail beside it, and a gardener could walk to another
 * tab with a confirmation still open behind them.
 *
 * It takes what is going rather than the thing itself. A navigation parameter
 * has to survive being written down and read back, and the screen is pushed over
 * a tab that goes on rebuilding its own garden behind it, so a space handed over
 * whole would be the space as it stood when the row was pressed and the counts
 * under the ask would be a claim about a garden that has moved.
 */
interface RootStackParamList extends Record<string, object | undefined> {
  Tabs: undefined;
  Remove: { removal: Removal };
}

const RootStack = createNativeStackNavigator<RootStackParamList>();

/**
 * Opens the confirmation over whatever the gardener is looking at.
 *
 * A hook rather than a prop threaded down through two navigators, because the
 * route lives above both of them and every door into it is on a screen inside
 * one. `useNavigation` is React Navigation's own way up the tree, and it is
 * named here so that no screen in this app has to know it is in a navigator.
 *
 * @returns The way to ask about one removal.
 */
function useOpenRemoval(): (removal: Removal) => void {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (removal) => {
    navigation.navigate('Remove', { removal });
  };
}

/**
 * The confirmation itself, over whatever raised it.
 *
 * Both answers close the route and only one of them changes anything, which is
 * the whole of what this wiring does. Deleting the account is the one caller
 * that does not close onto the surface the thing was on: it takes the session
 * with it, so this tree goes and the sign-in screen stands where it was.
 * `useSession` is what is watching, exactly as it is for a sign-out.
 */
function RemovalRoute({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'Remove'>): React.JSX.Element {
  const removal = useRemoval(route.params.removal, () => {
    navigation.goBack();
  });
  return <RemovalScreen removal={removal} />;
}

/**
 * The four-tab shell, with Tasks as home.
 *
 * **The head strip is the navigator's to keep, not the shell's.** `sceneStyle`
 * is the style of the view the navigator wraps a screen in, which is the
 * content region: at the foot it is everything above the bar, and beside a rail
 * it is everything after it. Paying the strip there rather than above the whole
 * app is what lets the rail reach the top of the glass, which is the captain's
 * answer of 17 August 2026. The figure is `useHeadPadding` here as it is in
 * `app.tsx`, so the two surfaces cannot drift apart.
 *
 * Nothing moves below `layout.bandMediumFrom`. At the foot the content region
 * is the whole window less the bar, so a strip kept at the top of it and a
 * strip kept above it are the same strip in the same place.
 *
 * @returns The four destinations, and whichever screen is open in one of them.
 */
function Tabs(): React.JSX.Element {
  // Which edge the four destinations stand on. It is a screen option rather
  // than something the bar decides for itself, because the navigator is what
  // lays the chrome and the content region out: at the foot they stack, and
  // beside each other they are a row. Read from the window on every render, so
  // a phone unfolded while the app is open redraws rather than keeping the
  // arrangement it opened in.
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

/**
 * The whole navigator: the four tabs, and the confirmation that covers them.
 *
 * The tabs are a screen of a root stack rather than the root itself, so that one
 * route can be presented over the bar and the rail. Nothing else is registered
 * here and nothing else should be: a route that belongs inside a tab belongs in
 * that tab's own stack, and this level exists for the surfaces the design system
 * calls action moments.
 *
 * @returns The four destinations, and whichever screen is open in one of them.
 */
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
