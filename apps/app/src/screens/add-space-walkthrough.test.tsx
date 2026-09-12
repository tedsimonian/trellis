import { NavigationContainer } from '@react-navigation/native';
import { render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import {
  FREE_GARDEN_SPACES,
  PLAN_ALLOWANCES,
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  type GardenSpace,
  type PlanAllowances,
} from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BACK } from '../day/copy';
import { loadSeason, type Season, type Spaces } from '../day/season';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import { capHeading } from '../entitlement/copy';
import type * as PlanModule from '../entitlement/plan';
import { ADD_A_SPACE, UP_TO_GARDEN } from '../garden/copy';
import { gardenSpaceOf } from '../garden/garden.test-helper';
import { GardenTab } from '../navigation';
import {
  ADD_THIS_SPACE,
  EVERY_PLANT_THERE_IS,
  NEXT,
  OUTDOORS,
  SEE_EVERYTHING_ELSE,
  WHAT_DO_YOU_CALL_THIS_SPACE,
  WHERE_IT_GROWS,
} from '../onboarding/copy';
import { RecordProvider } from '../record/provider';
import { ThemeProvider } from '../theme';
import { ONBOARDING_PAGE_ID } from '../ui/onboarding';
import { SeasonContextForTests, type SeasonHandle } from '../use-season';

/**
 * Adding a space, reached the way a gardener reaches it.
 *
 * The five-step flow behind the add card was finished work nobody could get to.
 * `PLAN_ALLOWANCES.free.garden.spaces` was one, every gardener is on the free
 * tier because nothing in the product can put them on another, and so pressing
 * the card on the Garden tab landed on the screen that refuses it, always. The
 * walkthrough of 17 August 2026 called that a permanent dead end, the captain
 * raised the allowance for it, and on 18 August 2026 took every plan out of
 * force for the MVP.
 *
 * So this file presses the real card. It names no route: it mounts the Garden
 * stack, finds the control the design system puts at the end of the row under
 * the plot, and reads what is on the screen afterwards. That is the one thing
 * `caps.test.ts` cannot say, because a cap that is right in a pure module is
 * still a cap nobody can reach.
 *
 * Both sides are here, because both matter, and it is the same garden on each.
 * With nothing in force it reaches the first question, which is what the MVP
 * promises. With the captain's own table put back behind the route it reaches
 * the refusal, which is what proves the screen, the sentence and the door in
 * front of the flow are all still built and still wired.
 *
 * The last case walks the whole flow rather than its first screen, because the
 * screen the flow ends on is a claim only a walk can make. Adding a bed ends on
 * the name it asks for, and the shortlist is the fourth of its five steps, so a
 * shortlist that drew the control planting the garden ended the flow one screen
 * early and the bed was written with the phrase the gardener never confirmed.
 * Nothing is ticked on that walk, because nought picks is legal on this flow and
 * is the state the defect was reachable from.
 *
 * Everything stood in for is outside the app: the phone's clock, its storage,
 * the light sensor, what the phone reserves for itself, and the account. The
 * navigator, the ladder, the cap, the add row and every screen in the walk are
 * the real ones.
 */

/**
 * Which allowances the two Garden routes measure a garden against.
 *
 * Left alone it is the app's own answer, which is no plan at all. A case that
 * sets it puts a real plan behind the real route, which is the only thing in
 * the walk that moves: the ladder, the add row, the card, the door and every
 * screen behind it are untouched.
 */
const planInForce = vi.hoisted((): { allowances: PlanAllowances | null } => ({ allowances: null }));

vi.mock('../entitlement/plan', async (importOriginal) => {
  const actual = await importOriginal<typeof PlanModule>();
  return {
    ...actual,
    get CURRENT_ALLOWANCES(): PlanAllowances {
      return planInForce.allowances ?? actual.CURRENT_ALLOWANCES;
    },
  };
});

afterEach(() => {
  planInForce.allowances = null;
});

/** The gardener's units, stated rather than read off the device. */
const UNITS = defaultUnitPreferences('US');

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

/**
 * The day this walk happens on.
 *
 * The first day of the committed season, so the garden the tab draws is the one
 * the artefact was built for rather than whichever day the suite happens to run.
 */
const TODAY = new Date('2026-08-09T09:00:00.000Z');

vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => NO_INSETS,
}));

vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

vi.mock('../use-clock', () => ({ useClock: () => TODAY }));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: () => Promise.resolve(null),
    setItem: () => Promise.resolve(),
  },
}));

/**
 * The Expo manifest, which is what a build publishes its environment into.
 *
 * The navigator reaches every screen the app has, so loading it loads the
 * Supabase client and the reachability watch, and both read the manifest at
 * import. A test bundle has none, so this is the manifest an installed build
 * would carry. The values go through the real `env-contract` schema, which is
 * why they are shaped like the real ones rather than left blank.
 */
vi.mock('expo-constants', () => ({
  default: {
    expoConfig: {
      extra: {
        [PUBLIC_ENV_EXTRA_KEY]: {
          EXPO_PUBLIC_SUPABASE_URL: 'https://project.supabase.co',
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_walkthrough',
          EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'walkthrough.apps.googleusercontent.com',
        },
      },
    },
  },
}));

/**
 * The database, which this walk never reaches.
 *
 * The navigator reaches every screen the app has, and half a dozen of them
 * import this client for a read or a write none of them makes while a walk is
 * in progress. It is one stand-in rather than one per caller because there is
 * one client: it pulls a URL polyfill in that expects a bundler rather than
 * Node, so the module cannot load here at all. Nothing below presses a control
 * that would call it.
 */
vi.mock('../supabase', () => ({ supabase: null }));

/**
 * The notification permission, which is `expo-notifications` and an `AppState`
 * subscription. The module cannot be loaded in this runner at all, which is why
 * `notify/use-push` is replaced beside it, and the You tab's daily-message row
 * draws this answer. `notify/permission-watch.test.ts` holds the rule.
 */
vi.mock('../notify/use-permission', () => ({
  useNotificationPermission: () => 'granted',
  refreshNotificationPermission: () => undefined,
}));

/**
 * The phone's own location, which adding a space never asks for.
 *
 * Where the garden is is an account fact carried over from the season, so this
 * flow has no step that reads a fix. The module still loads with the screens,
 * and each stand-in below refuses rather than answering, so a change that
 * started asking fails loudly instead of quietly.
 */
vi.mock('expo-location', () => ({
  Accuracy: { Low: 1 },
  requestForegroundPermissionsAsync: () => Promise.reject(new Error('The phone was never asked.')),
  getCurrentPositionAsync: () => Promise.reject(new Error('The phone was never asked.')),
  reverseGeocodeAsync: () => Promise.reject(new Error('The phone was never asked.')),
}));

/**
 * The way out of the product, which the You tab's stack wires up.
 *
 * The navigator imports it, so loading it loads Play Services and the Supabase
 * client, neither of which a walk through the Garden stack ever calls.
 * `sign-out.test.ts` is where the act itself is held.
 */
vi.mock('../google-auth', () => ({
  signOut: () => Promise.reject(new Error('The walk never signs out.')),
  signOutWithinTheBudget: () => Promise.reject(new Error('The walk never signs out.')),
}));

/**
 * The account, which is a Supabase session and two settings read off the device.
 *
 * None of the three is what this file is about, and the session in particular
 * cannot be built without a client. What the Garden stack actually reads is the
 * two unit settings and the city a new bed would be planned against, so that is
 * what this answers with.
 */
vi.mock('../account', () => ({
  useAccount: () => ({
    session: null,
    units: {
      preferences: UNITS,
      ready: true,
      setLength: () => undefined,
      setTemperature: () => undefined,
    },
    reach: { reach: null, ready: true, save: () => undefined },
    // Nothing changed, so every screen reads the city the garden is in.
    city: { stored: null, ready: true, change: () => undefined, saveFailed: false },
  }),
}));

/** One space with one bed and one sowing in it, which is a garden a gardener has. */
function planted(index: number): GardenSpace {
  const id = `space-${String(index)}`;
  return gardenSpaceOf({
    id,
    name: `Bed ${String(index)}`,
    containers: [{ id: `${id}-bed` }],
    plantings: [{ id: `${id}-row`, container: `${id}-bed`, crop: 'radish', quantity: 4 }],
  });
}

/**
 * The seeded season, re-spaced.
 *
 * The days, the climate and the forecast are the committed ones, because what
 * changes the answer here is how many spaces the garden holds and nothing else.
 * The weekly band is filled in because the seeded fixture leaves it null and
 * `carriedFrom` reads it: a garden nobody was ever asked about cannot hand a
 * second space a budget, and every gardener who came through setting up has one.
 *
 * @param count - How many spaces the gardener has.
 * @returns The season.
 */
function seasonOf(count: number): Season {
  const spaces = Array.from({ length: count }, (_, index) => planted(index));
  const [first, ...rest] = spaces;
  if (first === undefined) throw new Error('A season with no space is not a season.');
  return {
    ...loadSeason(),
    spaces: [first, ...rest] satisfies Spaces,
    timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
  };
}

/** A store over that season, which records nothing because the walk writes nothing. */
function storeOf(count: number): SeasonHandle {
  return {
    season: seasonOf(count),
    reading: false,
    plant: () => undefined,
    setSpaceName: () => undefined,
    setContainerLabel: () => undefined,
    rest: () => undefined,
    restContainer: () => undefined,
    restWhileAway: () => undefined,
    sayRestOffered: () => undefined,
    sayStillTending: () => undefined,
    setSun: () => undefined,
    setFitting: () => undefined,
    setContainerSize: () => undefined,
    setContainerCount: () => undefined,
    setContainerFilled: () => undefined,
    addContainer: () => undefined,
    movePlanting: () => undefined,
    setCount: () => undefined,
    addPlanting: () => undefined,
    sow: () => undefined,
    stock: () => undefined,
    setSupplyMark: () => undefined,
    observe: () => undefined,
    work: () => undefined,
    settle: () => undefined,
    pick: () => undefined,
    water: () => undefined,
    shade: () => undefined,
    grow: () => undefined,
    addSpace: () => undefined,
    refreshForecast: () => undefined,
    remove: () => undefined,
    sayPlanMoved: () => undefined,
    saveFailed: false,
  };
}

/**
 * Opens the Garden tab on a garden of this many spaces, and presses the add card.
 *
 * The overview is the one shape that carries the card since the captain's
 * playtest of 11 September 2026: "remove '+ add a space' button since we are now
 * showing that add a space button on the garden overview section". A garden of
 * one space still opens on its own bed rather than on a list of one, so the walk
 * steps up through the control in that bed's own bar, which is exactly the route
 * `opensOnIndex` in `garden/screen.ts` argues has to exist at every count or a
 * garden of one is a garden that can never grow.
 *
 * The step is taken off what is on the glass rather than off the count, because
 * which shape the tab opens on is a fact `garden/screen.ts` owns and a walk that
 * decided it here would be this file carrying a second copy of the ladder.
 *
 * @param spaces - How many spaces the garden holds.
 */
async function pressTheAddCard(spaces: number): Promise<void> {
  await render(
    <ThemeProvider>
      <RecordProvider>
        <SeasonContextForTests.Provider value={storeOf(spaces)}>
          <NavigationContainer>
            <GardenTab />
          </NavigationContainer>
        </SeasonContextForTests.Provider>
      </RecordProvider>
    </ThemeProvider>,
  );
  // The garden reads what the gardener has marked before it draws, which takes
  // a frame, so neither shape is on the glass on the first one.
  await waitFor(() => {
    expect(
      screen.queryByRole('button', { name: ADD_A_SPACE }) ??
        screen.queryByRole('button', { name: UP_TO_GARDEN }),
    ).not.toBeNull();
  });

  const upToTheOverview = screen.queryByRole('button', { name: UP_TO_GARDEN });
  if (upToTheOverview !== null) await userEvent.press(upToTheOverview);

  await userEvent.press(screen.getByRole('button', { name: ADD_A_SPACE }));
}

/**
 * The flow's own page, so a press can never land on the garden standing behind it.
 *
 * The stack keeps the tab mounted under the screen it pushed, so an unscoped
 * query for the last control on the glass reaches the Garden tab's own row.
 *
 * @returns The queries, bounded to the frame every onboarding screen is drawn in.
 */
function theFlow(): ReturnType<typeof within> {
  return within(screen.getByTestId(ONBOARDING_PAGE_ID));
}

/**
 * Presses the control with these words on it, wherever in the flow it is.
 *
 * @param label - The words on the control.
 */
async function press(label: string): Promise<void> {
  await userEvent.press(theFlow().getByRole('button', { name: label }));
}

/**
 * Presses the last answer on the screen in front of the gardener.
 *
 * The last rather than one named per screen, which is the rule
 * `onboarding-walkthrough.test.tsx` keeps and for the same reason: naming one
 * per screen would be this file carrying its own copy of tables `questions.ts`
 * already owns. The way forward is drawn under the answers, so where a screen
 * has one the last control is it.
 */
async function answerTheQuestion(): Promise<void> {
  const offered = theFlow()
    .queryAllByRole('button')
    .filter((control) => control.props['accessibilityLabel'] !== BACK);
  const last = offered.at(-1);
  if (last === undefined) throw new Error('The screen offered nothing to press.');
  await userEvent.press(last);
}

/**
 * How many screens a walk may pass before it has plainly gone wrong.
 *
 * Well past the longest run this flow can ask for, so it names a flow that
 * never arrives rather than bounding one that does.
 */
const WALK_CEILING = 40;

/**
 * Answers whatever is asked until the whole catalogue is the screen in front.
 *
 * Named rather than counted, because how many screens stand between the first
 * question and the plants is a fact `questions.ts` owns: a grow bag is asked for
 * one size where a bed is asked for three.
 */
async function answerUntilThePlants(): Promise<void> {
  for (let screensPassed = 0; screensPassed < WALK_CEILING; screensPassed += 1) {
    if (theFlow().queryByText(EVERY_PLANT_THERE_IS) !== null) return;
    await answerTheQuestion();
  }
  throw new Error('The flow never reached the plants.');
}

/**
 * A garden far past the last rung of the ladder.
 *
 * The count the ruling of 25 August 2026 is measured at: `largeIndex` opens at
 * twelve and there is nothing above it, so forty is a garden the ladder has no
 * shape of its own for and the tab has to carry the way in anyway.
 */
const FORTY_SPACES = 40;

describe('the add card on the Garden tab', () => {
  it('opens the flow for a garden that held every space it may', async () => {
    await pressTheAddCard(FREE_GARDEN_SPACES);

    // The screen the flow opens on, and not one word about a plan. This is the
    // exact garden that met the refusal until 18 August 2026, so it is the one
    // press that says the gate is off rather than merely wider. What it opens
    // on is the flow's own first question. A preface screen saying what stays as
    // you set it stood in front of it from 24 August 2026 until the captain's
    // playtest of 5 September, which took it out as a whole screen read before
    // anything is asked; the band on the question itself is what is left of that
    // telling.
    expect(screen.getByText(WHERE_IT_GROWS)).toBeTruthy();
    expect(screen.queryByText(capHeading('spaces', FREE_GARDEN_SPACES))).toBeNull();
  });

  it('opens it for a garden of one space too, which is where every gardener starts', async () => {
    await pressTheAddCard(1);

    expect(screen.getByText(WHERE_IT_GROWS)).toBeTruthy();
  });

  it.each([1, 2, 4, 12, FORTY_SPACES])(
    'is pressed and opens the flow on a garden of %i spaces',
    async (spaces) => {
      // One count from each rung of the ladder, the first count that opens on
      // the overview, and then a garden far past the last rung. The captain's
      // ruling of 25 August 2026 is that nothing a gardener builds is capped by
      // a drawing, so the way in to the next space has to survive every count
      // there is rather than the counts the ladder happens to change shape at.
      // Two is there because it is where the tab stops opening on a space at
      // all from 11 September 2026, and that is the boundary a way in drawn on
      // one shape alone would fall through. `garden/screen.test.ts` holds the
      // same claim over the decisions half; this is the press itself.
      await pressTheAddCard(spaces);

      expect(screen.getByText(WHERE_IT_GROWS)).toBeTruthy();
    },
  );

  it('walks a bed with nothing ticked from the shortlist on to the name', async () => {
    await pressTheAddCard(1);
    // Outdoors by name rather than by taking whatever is last, because the
    // greenhouse answer opens a question of its own about the structure and
    // this walk is about where the flow ends rather than about that detour.
    await press(OUTDOORS);
    await answerUntilThePlants();
    await press(NEXT);

    // The shortlist, recognised by the escape route back to the catalogue,
    // which is the one control that screen draws and the one in front of it
    // does not.
    expect(theFlow().getByRole('button', { name: SEE_EVERYTHING_ELSE })).toBeTruthy();
    // The control that writes the bed is not here, because the name is still
    // owed. It was drawn here with nothing ticked, and pressing it wrote the
    // bed under the phrase the gardener was never shown.
    expect(theFlow().queryByRole('button', { name: ADD_THIS_SPACE })).toBeNull();

    await press(NEXT);

    expect(theFlow().getByText(WHAT_DO_YOU_CALL_THIS_SPACE)).toBeTruthy();
  });

  it('opens the screen that refuses it again the moment a plan is put back in force', async () => {
    planInForce.allowances = PLAN_ALLOWANCES.free;

    await pressTheAddCard(FREE_GARDEN_SPACES);

    // The same garden and the same press. The door in front of the flow, the
    // screen it opens instead and the sentence on it are all still here, so
    // turning plans back on is the one word in `entitlement/plan.ts` and
    // nothing else.
    expect(screen.getByText(capHeading('spaces', FREE_GARDEN_SPACES))).toBeTruthy();
    expect(screen.queryByText(WHERE_IT_GROWS)).toBeNull();
  });
});
