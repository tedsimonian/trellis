import { NavigationContainer } from '@react-navigation/native';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { FREE_GARDEN_SPACES, defaultUnitPreferences, type GardenSpace } from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { describe, expect, it, vi } from 'vitest';

import { loadSeason, type Season, type Spaces } from '../day/season';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import { capHeading } from '../entitlement/copy';
import { ADD_A_SPACE } from '../garden/copy';
import { gardenSpaceOf } from '../garden/garden.test-helper';
import { GardenTab } from '../navigation';
import { WHERE_WILL_YOU_GROW } from '../onboarding/copy';
import { ThemeProvider } from '../theme';
import { SeasonContextForTests, type SeasonHandle } from '../use-season';

/**
 * Adding a space, reached the way a gardener reaches it.
 *
 * The six-step flow behind the add card was finished work nobody could get to.
 * `PLAN_ALLOWANCES.free.garden.spaces` was one, every gardener is on the free
 * tier because nothing in the product can put them on another, and so pressing
 * the card on the Garden tab landed on the screen that refuses it, always. The
 * walkthrough of 17 August 2026 called that a permanent dead end and the
 * captain raised the allowance for it.
 *
 * So this file presses the real card. It names no route: it mounts the Garden
 * stack, finds the control the design system puts at the end of the row under
 * the plot, and reads what is on the screen afterwards. That is the one thing
 * `caps.test.ts` cannot say, because a cap that is right in a pure module is
 * still a cap nobody can reach.
 *
 * Both sides are here, because both matter. A garden with room reaches the
 * first question, and a garden at the ceiling reaches the refusal, which is a
 * well-made screen that becomes correct again the day a paid tier exists and
 * must stay reachable until then.
 *
 * Everything stood in for is outside the app: the phone's clock, its storage,
 * the light sensor, what the phone reserves for itself, and the account. The
 * navigator, the ladder, the cap, the carousel and every screen in the walk are
 * the real ones.
 */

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
}));

/**
 * The account, which is a Supabase session and two settings read off the device.
 *
 * None of the three is what this file is about, and the session in particular
 * cannot be built without a client. What the Garden stack actually reads is the
 * two unit settings, so that is what this answers with.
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
    timeBudget: 'thirty_minutes',
  };
}

/** A store over that season, which records nothing because the walk writes nothing. */
function storeOf(count: number): SeasonHandle {
  return {
    season: seasonOf(count),
    reading: false,
    plant: () => undefined,
    setPurpose: () => undefined,
    setCount: () => undefined,
    addPlanting: () => undefined,
    addSpace: () => undefined,
    refreshForecast: () => undefined,
    saveFailed: false,
  };
}

/** Opens the Garden tab on a garden of this many spaces, and presses the add card. */
async function pressTheAddCard(spaces: number): Promise<void> {
  await render(
    <ThemeProvider>
      <SeasonContextForTests.Provider value={storeOf(spaces)}>
        <NavigationContainer>
          <GardenTab />
        </NavigationContainer>
      </SeasonContextForTests.Provider>
    </ThemeProvider>,
  );
  // The garden reads what the gardener has marked before it draws, which takes
  // a frame, so the row under the plot is not there on the first one.
  await waitFor(() => {
    expect(screen.getByRole('button', { name: ADD_A_SPACE })).toBeTruthy();
  });
  await userEvent.press(screen.getByRole('button', { name: ADD_A_SPACE }));
}

describe('the add card on the Garden tab', () => {
  it('opens the first of the six steps for a garden under the ceiling', async () => {
    await pressTheAddCard(FREE_GARDEN_SPACES - 1);

    // The question the flow opens on, and the refusal's own sentence nowhere on
    // the screen. Until 17 August 2026 this press landed on the refusal for
    // every gardener in the product.
    expect(screen.getByText(WHERE_WILL_YOU_GROW)).toBeTruthy();
    expect(screen.queryByText(capHeading('spaces', FREE_GARDEN_SPACES))).toBeNull();
  });

  it('opens the screen that refuses it for a garden at the ceiling', async () => {
    await pressTheAddCard(FREE_GARDEN_SPACES);

    // Still reachable by pressing the real control, which is what stops a wider
    // allowance quietly taking this screen out of the product: from one space
    // above the ceiling the Garden tab draws no add card at all.
    expect(screen.getByText(capHeading('spaces', FREE_GARDEN_SPACES))).toBeTruthy();
    expect(screen.queryByText(WHERE_WILL_YOU_GROW)).toBeNull();
  });
});
