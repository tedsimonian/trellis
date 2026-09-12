import { render, screen, userEvent } from '@testing-library/react-native';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  type GardenSpace,
  type TimeInvestment,
} from '@trellis/domain';
import type * as ReactNavigation from '@react-navigation/native';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { loadSeason, type Season, type Spaces } from '../day/season';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import { gardenSpaceOf } from '../garden/garden.test-helper';
import { NOTHING_PLANTED, RESTING, SETUP, SUN } from '../garden/copy';
import { cityRow } from '../garden/space-city';
import { removalRow } from '../garden/removal-row';
import { sunAnswer, sunQuestionsFor, sunScreen, type SunQuestion } from '../garden/sun';
import { BACK_FROM_SUN } from '../garden/copy';
import { GARDEN_ROUTES_FOR_TESTS } from '../navigation';
import { NO_LET_IT_REST, YES_KEEP_IT_ON_MY_LIST } from '../garden/copy';
import { ThemeProvider } from '../theme';
import { SeasonContextForTests, type SeasonHandle } from '../use-season';

/**
 * Where the two acts at the foot of a bed's own settings lead.
 *
 * The captain's ruling of 24 August 2026 puts every destructive act in this
 * product through one confirmation, and the brief's own amendment separates the
 * two: resting a bed is reversible, so it has its own two-answer screen, and
 * only deleting goes through the surface `component-confirm-destructive.html`
 * draws. `garden/space-settings.ts` and `garden/resting.ts` each prove their own
 * half of that as a decision; what neither can say is that the row a gardener
 * presses reaches the screen the decision is about.
 *
 * That is this file, and it is a claim about the wiring rather than about a
 * screen. The confirmation is registered above the tabs and every door into it
 * is on a screen inside one, so the delete row goes up the tree through
 * `useNavigation` while the resting row stays on the Garden tab's own stack.
 * Both are recorded here rather than performed, for the reason
 * `missing-answer-routes.test.tsx` states in full: React Navigation is a
 * stand-in in this runner, a press moves no focus, and handing a route its own
 * two props is the only way to press the way through one.
 */

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

/** The first day of the committed season, so the garden drawn is the seeded one. */
const TODAY = new Date('2026-08-09T09:00:00.000Z');

/** The bed the settings are opened on. */
const SPACE_ID = 'space-0';

/** What that bed is called, which is what the bar carries. */
const SPACE_NAME = 'Back beds';

/** The second bed, which is what leaves the delete row a control rather than a statement. */
const OTHER_SPACE_ID = 'space-1';

/**
 * The week the seeded gardener gave, so nothing on the screen is sized from nothing.
 *
 * A band's own investment rather than three parts written out here, so the season
 * below holds exactly what setting up's own sheet would have written.
 */
const WEEK: TimeInvestment = TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes;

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
 * The way up the tree, which is how the confirmation is opened from a tab.
 *
 * `useOpenRemoval` is a hook rather than a prop threaded down through two
 * navigators, so the only place its call can be read is here. Everything else
 * this module exports is left alone, because loading the navigator loads every
 * screen the app has.
 */
vi.mock('@react-navigation/native', async () => {
  const real = await vi.importActual<typeof ReactNavigation>('@react-navigation/native');
  return {
    ...real,
    useNavigation: () => ({
      navigate: (name: string, params: unknown) => {
        wentUp.push({ name, params });
      },
    }),
  };
});

/** The Expo manifest, which the Supabase client and the reachability watch read at import. */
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

/** The database, which neither of these screens reaches. */
vi.mock('../supabase', () => ({ supabase: null }));

/** The notification permission, which cannot be loaded in this runner at all. */
vi.mock('../notify/use-permission', () => ({
  useNotificationPermission: () => 'granted',
  refreshNotificationPermission: () => undefined,
}));

/** The phone's own location, which neither of these screens asks for. */
vi.mock('expo-location', () => ({
  Accuracy: { Low: 1 },
  requestForegroundPermissionsAsync: () => Promise.reject(new Error('The phone was never asked.')),
  getCurrentPositionAsync: () => Promise.reject(new Error('The phone was never asked.')),
  reverseGeocodeAsync: () => Promise.reject(new Error('The phone was never asked.')),
}));

/** The way out of the product, which the You tab's stack wires up and this never presses. */
vi.mock('../google-auth', () => ({
  signOut: () => Promise.reject(new Error('The walk never signs out.')),
  signOutWithinTheBudget: () => Promise.reject(new Error('The walk never signs out.')),
}));

/** The account, of which these routes read the two unit settings and nothing else. */
vi.mock('../account', () => ({
  useAccount: () => ({
    session: null,
    units: {
      preferences: defaultUnitPreferences('US'),
      ready: true,
      setLength: () => undefined,
      setTemperature: () => undefined,
    },
    reach: { reach: null, ready: true, save: () => undefined },
  }),
}));

/** Every route the tree above the tabs was asked for, in the order it was asked. */
let wentUp: { readonly name: string; readonly params: unknown }[] = [];

/** Every route this tab's own stack was asked for, in the order it was asked. */
let wentAlong: { readonly name: string; readonly params: unknown }[] = [];

/** Every bed the store was asked to rest, and what it was asked to write. */
let rested: { readonly spaceId: string; readonly since: string | null }[] = [];

/** Every way off a screen the stack was asked for, in the order it was asked. */
let left: string[] = [];

/** Every bed the store was asked to write the sun onto, and what it was asked to write. */
let sunned: { readonly spaceId: string; readonly hours: number; readonly shade: string }[] = [];

beforeEach(() => {
  wentUp = [];
  wentAlong = [];
  rested = [];
  left = [];
  sunned = [];
});

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * One bed with one sowing in it.
 *
 * @param id - What the bed is called by the account.
 * @param name - What the gardener calls it.
 * @returns The space.
 */
function bed(id: string, name: string): GardenSpace {
  return gardenSpaceOf({
    id,
    name,
    containers: [{ id: `${id}-bed` }],
    plantings: [{ id: `${id}-row`, container: `${id}-bed`, crop: 'radish', quantity: 4 }],
  });
}

/**
 * The seeded season, holding as many beds as the case is about.
 *
 * How many there are is what decides whether the delete row leads anywhere: a
 * season names at least one space, so the last one is refused rather than
 * deleted.
 *
 * @param spaces - The beds.
 * @returns The season.
 */
function seasonOf(spaces: readonly GardenSpace[]): Season {
  return { ...loadSeason(), spaces: spaces as unknown as Spaces, timeInvestment: WEEK };
}

/** A store over that season, which records the one write these two screens make. */
function storeOf(season: Season): SeasonHandle {
  return {
    season,
    reading: false,
    plant: () => undefined,
    setPurpose: () => undefined,
    setSpaceName: () => undefined,
    setContainerLabel: () => undefined,
    rest: (spaceId: string, since: string | null) => {
      rested.push({ spaceId, since });
    },
    restContainer: () => undefined,
    restWhileAway: () => undefined,
    sayRestOffered: () => undefined,
    sayStillTending: () => undefined,
    setSun: (spaceId: string, hours: number, shade: string) => {
      sunned.push({ spaceId, hours, shade });
    },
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
 * The two props a stack hands a route, with its own calls recorded.
 *
 * @param name - The route's own name.
 * @param spaceId - The bed it was opened on.
 * @returns The props, for one of the two below to name.
 */
function stackProps(name: string, spaceId: string): unknown {
  return {
    navigation: {
      navigate: (destination: string, params: unknown) => {
        wentAlong.push({ name: destination, params });
      },
      popTo: (destination: string) => {
        left.push(`popTo ${destination}`);
      },
      goBack: () => {
        left.push('goBack');
      },
    },
    route: { key: name, name, params: { spaceId } },
  };
}

/**
 * What the stack hands the sun run, standing on one of its questions.
 *
 * The run carries what it has been told so far in the route's own parameters,
 * so a case that is about the last question has to open on it with the earlier
 * answers already in hand.
 *
 * @param ask - Which of the questions the run is standing on.
 * @param held - What the run has gathered before it.
 * @returns The props.
 */
function sunOn(
  ask: SunQuestion,
  held: Record<string, string> = {},
): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.SunRoute> {
  const props = stackProps('Sun', SPACE_ID) as {
    readonly navigation: unknown;
    readonly route: { readonly params: Record<string, unknown> };
  };
  return {
    ...props,
    route: { ...props.route, params: { ...props.route.params, ...held, ask } },
  } as React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.SunRoute>;
}

/**
 * The first answer one of the run's questions offers, so a case presses a real one.
 *
 * Read off `sunScreen` rather than written again here, because the words and
 * the identities behind them are the six questions' own and this file is a
 * claim about the wiring rather than about what is asked.
 *
 * @param ask - Which question.
 * @returns The identity the press records and the words on the control.
 */
function firstSunAnswer(ask: SunQuestion): { readonly value: string; readonly label: string } {
  const drawn = sunScreen(bed(SPACE_ID, SPACE_NAME), ask);
  if (drawn?.answered.kind !== 'list') throw new Error(`The sun run does not ask ${ask}.`);
  const option = drawn.answered.options[0];
  if (option === undefined) throw new Error(`The ${ask} question offers nothing.`);
  return option;
}

/**
 * What the stack hands the bed's own settings.
 *
 * @param spaceId - The bed it was opened on.
 * @returns The props.
 */
function settingsOn(
  spaceId: string,
): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.SpaceSettingsRoute> {
  return stackProps('Settings', spaceId) as React.ComponentProps<
    typeof GARDEN_ROUTES_FOR_TESTS.SpaceSettingsRoute
  >;
}

/**
 * What the stack hands the screen that row opens.
 *
 * @param spaceId - The bed it was opened on.
 * @returns The props.
 */
function setupOn(
  spaceId: string,
): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.SpaceSetupRoute> {
  return stackProps('Setup', spaceId) as React.ComponentProps<
    typeof GARDEN_ROUTES_FOR_TESTS.SpaceSetupRoute
  >;
}

/**
 * The same for the screen that asks whether to plan for a bed at all.
 *
 * @param spaceId - The bed it was opened on.
 * @returns The props.
 */
function restingOn(
  spaceId: string,
): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.RestingRoute> {
  return stackProps('Resting', spaceId) as React.ComponentProps<
    typeof GARDEN_ROUTES_FOR_TESTS.RestingRoute
  >;
}

/**
 * Whatever a route is drawn inside, which is the season and the palette.
 *
 * @param season - The gardener's garden.
 * @param children - The route.
 * @returns The tree.
 */
function on(season: Season, children: React.ReactNode): React.JSX.Element {
  return (
    <ThemeProvider>
      <SeasonContextForTests.Provider value={storeOf(season)}>
        {children}
      </SeasonContextForTests.Provider>
    </ThemeProvider>
  );
}

/**
 * The row whose heading is this, as a whole phrase.
 *
 * A row's accessible name is its heading, its value and its line joined, which
 * is `accessibleName` in `ui/pick-row.tsx` and is deliberate: a screen reader
 * hears one phrase rather than three fragments. So a case here names the
 * heading and matches the phrase that opens with it.
 *
 * @param label - The row's own heading.
 * @returns What to look the row up by.
 */
function rowNamed(label: string): RegExp {
  return new RegExp(`^${label.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`)}`, 'u');
}

/** A garden of two beds, which is the garden every case below stands on. */
function twoBeds(): readonly GardenSpace[] {
  return [bed(SPACE_ID, SPACE_NAME), bed(OTHER_SPACE_ID, 'Front bed')];
}

describe('the two acts that close a bed own settings', () => {
  it('sends the delete row through the one confirmation, naming this bed', async () => {
    const spaces = twoBeds();
    await render(
      on(
        seasonOf(spaces),
        <GARDEN_ROUTES_FOR_TESTS.SpaceSettingsRoute {...settingsOn(SPACE_ID)} />,
      ),
    );

    await userEvent.press(
      screen.getByRole('button', { name: rowNamed(removalRow(spaces.length).label) }),
    );

    expect(wentUp).toEqual([
      { name: 'Remove', params: { removal: { kind: 'space', spaceId: SPACE_ID } } },
    ]);
    // Up the tree and never along this tab's own stack: the confirmation is
    // given the whole screen, so a route on the tab would keep the bar or the
    // rail beside it.
    expect(wentAlong).toEqual([]);
  });

  it('sends the resting row to its own screen instead, which asks nothing twice', async () => {
    const spaces = twoBeds();
    await render(
      on(
        seasonOf(spaces),
        <GARDEN_ROUTES_FOR_TESTS.SpaceSettingsRoute {...settingsOn(SPACE_ID)} />,
      ),
    );

    expect(spaces[0]).toBeDefined();
    await userEvent.press(screen.getByRole('button', { name: rowNamed(RESTING) }));

    expect(wentAlong).toEqual([{ name: 'Resting', params: { spaceId: SPACE_ID } }]);
    // Reversible, so it goes nowhere near the confirmation.
    expect(wentUp).toEqual([]);
  });

  it('keeps one door on the last bed too, and says on the row why it will not open', async () => {
    const spaces = [bed(SPACE_ID, SPACE_NAME)];
    await render(
      on(
        seasonOf(spaces),
        <GARDEN_ROUTES_FOR_TESTS.SpaceSettingsRoute {...settingsOn(SPACE_ID)} />,
      ),
    );

    // The row keeps its place and says the reason, which is the shape
    // `garden-containers.html` publishes for the last container in a bed. The
    // refusal itself is on the other side of the one confirmation rather than
    // here, so there is one door into taking a space out and not two.
    expect(screen.getByText(removalRow(1).caption)).toBeTruthy();
    await userEvent.press(screen.getByRole('button', { name: rowNamed(removalRow(1).label) }));

    expect(wentUp).toEqual([
      { name: 'Remove', params: { removal: { kind: 'space', spaceId: SPACE_ID } } },
    ]);
  });
});

describe('the rows on those settings that cannot be changed', () => {
  it('names the city and states it, and explains nothing about why it stays', async () => {
    // It carried a sentence saying the whole season is planned against the
    // weather there until 6 September 2026. The row is a name and its answer
    // now, and what a gardener needs from it is which city the bed is in.
    const spaces = twoBeds();
    const space = spaces[0];
    if (space === undefined) throw new Error('The garden holds the bed the case is about.');
    await render(
      on(
        seasonOf(spaces),
        <GARDEN_ROUTES_FOR_TESTS.SpaceSettingsRoute {...settingsOn(SPACE_ID)} />,
      ),
    );

    expect(screen.getByText(cityRow(space).label)).toBeTruthy();
    expect(screen.getByText(cityRow(space).caption)).toBeTruthy();
  });

  it('leads nowhere from that row, because a bed somewhere else is a new bed', async () => {
    // `garden-space-settings.html` states it outright: the city "stays as it is
    // for as long as this bed does". So the row is the statement `PickRow`
    // draws for a row with no handler, rather than a control that is shut. The
    // claim was made against the foot of a space until this branch, and it
    // moved here with the row itself.
    const spaces = twoBeds();
    const space = spaces[0];
    if (space === undefined) throw new Error('The garden holds the bed the case is about.');
    await render(
      on(
        seasonOf(spaces),
        <GARDEN_ROUTES_FOR_TESTS.SpaceSettingsRoute {...settingsOn(SPACE_ID)} />,
      ),
    );

    expect(screen.queryByRole('button', { name: rowNamed(cityRow(space).label) })).toBeNull();
  });
});

describe('the row that says what the plants are standing in', () => {
  it('opens the setup screen, which is the way in the control on the bed cannot be', async () => {
    // The control on the space itself is drawn only while something is
    // outstanding, so once the last card is answered this row is the only way
    // back to what every plant is standing in. `navigate('Setup')` is written in
    // two places in `navigation.tsx` now, and this is the second of them.
    await render(
      on(
        seasonOf(twoBeds()),
        <GARDEN_ROUTES_FOR_TESTS.SpaceSettingsRoute {...settingsOn(SPACE_ID)} />,
      ),
    );

    await userEvent.press(screen.getByRole('button', { name: rowNamed(SETUP) }));

    expect(wentAlong).toEqual([{ name: 'Setup', params: { spaceId: SPACE_ID } }]);
    expect(wentUp).toEqual([]);
  });

  it('names the bed the settings were opened on, and never the first one in the garden', async () => {
    await render(
      on(
        seasonOf(twoBeds()),
        <GARDEN_ROUTES_FOR_TESTS.SpaceSettingsRoute {...settingsOn(OTHER_SPACE_ID)} />,
      ),
    );

    await userEvent.press(screen.getByRole('button', { name: rowNamed(SETUP) }));

    expect(wentAlong).toEqual([{ name: 'Setup', params: { spaceId: OTHER_SPACE_ID } }]);
  });

  it('is drawn on a bed with nothing planted in it, and opens the screen that says so', async () => {
    // The row is about the record rather than about work still owed, so it is
    // there at every count and nought is one of them. Reaching the setup screen
    // with nothing planted is therefore an ordinary press rather than a garden
    // that changed under a standing screen, which is what the empty branch on
    // that screen is for.
    const bare = gardenSpaceOf({
      id: SPACE_ID,
      name: SPACE_NAME,
      containers: [{ id: `${SPACE_ID}-bed` }],
    });
    const season = seasonOf([bare, bed(OTHER_SPACE_ID, 'Front bed')]);
    await render(
      on(season, <GARDEN_ROUTES_FOR_TESTS.SpaceSettingsRoute {...settingsOn(SPACE_ID)} />),
    );

    await userEvent.press(screen.getByRole('button', { name: rowNamed(SETUP) }));

    expect(wentAlong).toEqual([{ name: 'Setup', params: { spaceId: SPACE_ID } }]);

    await render(on(season, <GARDEN_ROUTES_FOR_TESTS.SpaceSetupRoute {...setupOn(SPACE_ID)} />));

    expect(screen.getByText(NOTHING_PLANTED)).toBeTruthy();
  });
});

describe('the screen the resting row opens', () => {
  it('is the two answers and no confirmation at all', async () => {
    await render(
      on(seasonOf(twoBeds()), <GARDEN_ROUTES_FOR_TESTS.RestingRoute {...restingOn(SPACE_ID)} />),
    );

    expect(screen.getByRole('button', { name: NO_LET_IT_REST })).toBeTruthy();
    expect(screen.getByRole('button', { name: YES_KEEP_IT_ON_MY_LIST })).toBeTruthy();
  });

  it('writes the day the bed went to rest, and takes the gardener back', async () => {
    await render(
      on(seasonOf(twoBeds()), <GARDEN_ROUTES_FOR_TESTS.RestingRoute {...restingOn(SPACE_ID)} />),
    );

    await userEvent.press(screen.getByRole('button', { name: NO_LET_IT_REST }));

    expect(rested).toEqual([{ spaceId: SPACE_ID, since: '2026-08-09' }]);
    expect(wentUp).toEqual([]);
  });
});

describe('the screen the sun row opens', () => {
  /** The questions this bed is asked, which is the run the cases below walk. */
  const ASKED = sunQuestionsFor(bed(SPACE_ID, SPACE_NAME));

  /** The last of them, which is the one that writes and then leaves. */
  const LAST = ASKED[ASKED.length - 1];

  it('is opened from the bed own settings, which is the one depth it is reached from', async () => {
    // The claim the two cases below rest on. `navigate('Sun')` is written in one
    // place in `navigation.tsx` and this row is what presses it, so the screen
    // under the run is always the settings it was opened from.
    const space = bed(SPACE_ID, SPACE_NAME);
    await render(
      on(
        seasonOf([space, bed(OTHER_SPACE_ID, 'Front bed')]),
        <GARDEN_ROUTES_FOR_TESTS.SpaceSettingsRoute {...settingsOn(SPACE_ID)} />,
      ),
    );

    await userEvent.press(screen.getByRole('button', { name: rowNamed(SUN) }));

    expect(wentAlong).toEqual([{ name: 'Sun', params: { spaceId: SPACE_ID, ask: 'sunHours' } }]);
  });

  it('goes back to those settings once the run is answered, rather than to the top of the garden', async () => {
    if (LAST === undefined) throw new Error('The bed asks nothing about the sun.');
    // Opened on the last question with the earlier answers in hand, because the
    // press that writes is the one that used to jump to the garden's root.
    const before = ASKED.slice(0, -1);
    const held = Object.fromEntries(
      before.map((ask) => [ask === 'sunHours' ? 'hours' : ask, firstSunAnswer(ask).value]),
    );
    const settled = sunAnswer({ ...held, [LAST]: firstSunAnswer(LAST).value });
    if (settled === null) throw new Error('The run gathered no answer.');
    await render(
      on(seasonOf(twoBeds()), <GARDEN_ROUTES_FOR_TESTS.SunRoute {...sunOn(LAST, held)} />),
    );

    await userEvent.press(screen.getByRole('button', { name: firstSunAnswer(LAST).label }));

    expect(sunned).toEqual([{ spaceId: SPACE_ID, hours: settled.hours, shade: settled.shade }]);
    // One step, which is the whole run: `navigate('Sun')` from the run's own
    // screen rewrites that route rather than pushing a second one, so the screen
    // under it is the settings whichever question was standing.
    expect(left).toEqual(['goBack']);
  });

  it('leaves the same way from the first question, which is where the run opens', async () => {
    await render(
      on(seasonOf(twoBeds()), <GARDEN_ROUTES_FOR_TESTS.SunRoute {...sunOn('sunHours')} />),
    );

    await userEvent.press(screen.getByRole('button', { name: BACK_FROM_SUN }));

    expect(sunned).toEqual([]);
    expect(left).toEqual(['goBack']);
  });
});
