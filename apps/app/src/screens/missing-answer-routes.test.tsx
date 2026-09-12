import { render, screen, userEvent } from '@testing-library/react-native';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  type GardenSpace,
  type SpacePurpose,
  type TimeInvestment,
} from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BACK, TAB_LABELS } from '../day/copy';
import { loadSeason, type Season, type Spaces } from '../day/season';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import {
  ADD_A_PLANT,
  ADD_A_SPACE,
  ADD_MORE,
  BACK_FROM_NAME,
  BACK_FROM_PLANT,
  BACK_FROM_PURPOSE,
  BACK_FROM_SETUP,
  CALL_IT_THAT,
  NO_NAME_HEADING,
  NO_NAME_SENTENCE,
  NO_PURPOSE_HEADING,
  NO_PURPOSE_SENTENCE,
  NO_SPACE_HEADING,
  NO_SPACE_SENTENCE,
  NO_WEEK_HEADING,
  NO_WEEK_SENTENCE,
  PLANTS,
  plantStandsIn,
  TASKS,
  WHAT_EACH_NEEDS,
  WHAT_THIS_BED_IS_FOR,
  whatYouCall,
} from '../garden/copy';
import { gardenSpaceOf } from '../garden/garden.test-helper';
import { SCREEN_HAD_NOTHING_TO_DRAW } from '../missing-answer';
import { GARDEN_ROUTES_FOR_TESTS } from '../navigation';
import {
  askWhatYouCall,
  SPACE_NOUN,
  WHAT_IS_THIS_BED_FOR,
  WHERE_IT_GROWS,
} from '../onboarding/copy';
import { RecordProvider } from '../record/provider';
import { ThemeProvider } from '../theme';
import { SeasonContextForTests, type SeasonHandle } from '../use-season';

/**
 * Every screen over the Garden tab that could be opened with nothing to draw.
 *
 * The walkthrough of 19 August 2026 met a blank page four times: no bar, no
 * back control, no heading, no words and nothing in the log, with the system
 * back gesture the only way off it and its own affordance hidden. All three
 * routes answered `null`, which is the empty fragment `AGENTS.md` already names
 * as how a route stays invisible through nine slices, with the bar taken off as
 * well. The fourth is the naming screen, built afterwards and to the same
 * shape, which has two ways of being opened with nothing: the bed itself may
 * have gone, and so may the one thing in it the row was about.
 *
 * The tab gained two more on 3 September 2026, when the captain's playtest took
 * the drawn scene off it: one plant, which is what a row of the space's own list
 * opens, and what every plant in the bed needs to grow in, which is what the
 * setup control and the row on the bed's own settings both open. Each is a route
 * over a bed that can go while the screen is standing, so each is built to the
 * same shape rather than answering `null`, and each is here for the same reason
 * the four above are.
 *
 * It gained one more on 11 September 2026, and that one is not about a bed
 * going at all: the flow that adds a plant can now be opened from one
 * container's own screen, so a container the bed no longer holds is a flow whose
 * whole subject has gone while the bed it names is standing perfectly well.
 *
 * So every case here asserts the three things that were missing and none of
 * which a pure module can say: the screen states what is absent, it carries a
 * way off itself that reaches the garden, and a line for a maintainer goes out
 * beside it. The cases at the end are the other half of the same claim, that a
 * route with its answers in place still draws the screen it always did.
 *
 * **Each route is handed its own two props rather than walked to.** React
 * Navigation is a stand-in in this runner: every registered screen renders at
 * once whatever the navigation state says, a press changes no state, and the
 * navigation object a screen is handed carries no `popTo`. A walk through
 * `GardenTab` therefore cannot tell these three screens apart, cannot give one
 * of them a parameter, and cannot press the way off any of them. What it can
 * still prove is that the add card opens the flow, which is
 * `add-space-walkthrough.test.tsx` and stays there.
 *
 * Everything stood in for is outside the app: the phone's clock, its storage,
 * the light sensor, what the phone reserves for itself, the account and the
 * database. The routes, the guards, the frame, the card and every sentence on
 * it are the real ones.
 */

/** The gardener's units, stated rather than read off the device. */
const UNITS = defaultUnitPreferences('US');

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

/** The first day of the committed season, so the garden drawn is the seeded one. */
const TODAY = new Date('2026-08-09T09:00:00.000Z');

/** The one space every garden below holds, and the identifier a route is given. */
const SPACE_ID = 'space-0';

/** What that space is called, which is what a bar carries where it names one. */
const SPACE_NAME = 'Back beds';

/** An identifier no garden here holds, which is the space that went. */
const NO_SUCH_SPACE = 'space-that-went';

/** The one plant standing in that space, which is what a plant row opens. */
const PLANTING_ID = 'row';

/** An identifier that space does not hold, which is the plant that went. */
const NO_SUCH_PLANTING = 'a-plant-that-went';

/** The one thing in that space to plant in, which the flow can be opened from. */
const CONTAINER_ID = 'bed';

/** An identifier that space does not hold, which is the container that went. */
const NO_SUCH_CONTAINER = 'a-container-that-went';

/** Where all three routes land when the gardener leaves them. */
const THE_GARDEN = 'Garden';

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
 * Loading the navigator loads every screen the app has, so it loads the
 * Supabase client and the reachability watch, and both read the manifest at
 * import. A test bundle has none, so this is the manifest an installed build
 * would carry.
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

/** The database, which none of these screens reaches. */
vi.mock('../supabase', () => ({ supabase: null }));

/** The notification permission, which cannot be loaded in this runner at all. */
vi.mock('../notify/use-permission', () => ({
  useNotificationPermission: () => 'granted',
  refreshNotificationPermission: () => undefined,
}));

/** The phone's own location, which none of these screens asks for. */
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

/** The account, of which these routes read the two unit settings and the city. */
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

/** Every line the app wrote for a maintainer while one case ran. */
let logged: string[] = [];

/**
 * Every screen a route asked to be taken back to, in the order it asked.
 *
 * A route that jumps records the destination it named. A route that takes one
 * step records `ONE_STEP_BACK`, because the stack it would pop is what decides
 * where that lands and there is no stack in this runner.
 */
let leftFor: string[] = [];

/** What a route that steps back rather than jumping records. */
const ONE_STEP_BACK = 'back';

beforeEach(() => {
  logged = [];
  leftFor = [];
  vi.spyOn(console, 'warn').mockImplementation((...parts: unknown[]) => {
    logged.push(parts.map(String).join(' '));
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * One space with one bed and one sowing in it, which is a garden a gardener has.
 *
 * @param purpose - What they said it is for, or nothing where nobody asked.
 * @returns The space.
 */
function planted(purpose?: SpacePurpose): GardenSpace {
  return gardenSpaceOf({
    id: SPACE_ID,
    name: SPACE_NAME,
    containers: [{ id: 'bed' }],
    plantings: [{ id: 'row', container: 'bed', crop: 'radish', quantity: 4 }],
    // Spread rather than written through, because the fixture's own answer is
    // absent rather than undefined and the two are different under
    // `exactOptionalPropertyTypes`.
    ...(purpose === undefined ? {} : { purpose }),
  });
}

/**
 * The week a gardener came through setting up with.
 *
 * A band's own investment rather than three parts written out here, so a season
 * built below holds exactly what setting up's own sheet would have written.
 */
const WEEK: TimeInvestment = TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes;

/**
 * The seeded season, with the two facts these routes are guarded on stated.
 *
 * The days, the climate and the forecast are the committed ones, because what
 * changes the answer here is the gardener's week and the space and nothing
 * else. `timeInvestment: null` is the seeded fixture's own value, and it is what
 * the walkthrough was standing on.
 *
 * @param options.timeInvestment - The week the gardener gave, or null where
 *        nobody asked.
 * @param options.purpose - What the space is for, or nothing.
 * @returns The season.
 */
function seasonOf(options: {
  readonly timeInvestment: TimeInvestment | null;
  readonly purpose?: SpacePurpose;
}): Season {
  return {
    ...loadSeason(),
    spaces: [planted(options.purpose)] satisfies Spaces,
    timeInvestment: options.timeInvestment,
  };
}

/** A store over that season, which records nothing because none of these presses writes. */
function storeOf(season: Season): SeasonHandle {
  return {
    season,
    reading: false,
    plant: () => undefined,
    setPurpose: () => undefined,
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
 * The two props a stack hands a route, with the one call these three make
 * recorded instead of performed.
 *
 * Untyped here and given its route's own type by the three below, because a
 * stack navigation object is dozens of methods and every route in this file
 * calls one of two. What is asserted is which one, and where: that, and a drawn
 * control to reach it with, is the whole of what "the gardener can get off this
 * screen" means.
 *
 * Three of these routes jump to the garden's own name, because each is opened
 * from the garden and from nowhere else. The other three take one step. The
 * naming route takes one because it is the one screen in this stack opened from
 * two depths: a bed's own row opens it from the Garden and a container's row
 * opens it from Garden, Settings, Containers, Container. It jumped until 25
 * August 2026, and from the deeper of those two callers that threw three screens
 * away. The plant and the setup screen take one because each is pushed straight
 * off the bed, so one step is the bed and a jump would name a destination the
 * step already reaches.
 *
 * @param name - The route's own name.
 * @param params - What it was opened with, or nothing for a route that takes
 *        none.
 * @returns The props, for one of the three below to name.
 */
function stackProps(
  name: string,
  params?: {
    readonly spaceId: string;
    readonly containerId?: string;
    readonly plantingId?: string;
  },
): unknown {
  return {
    navigation: {
      popTo: (destination: string) => {
        leftFor.push(destination);
      },
      goBack: () => {
        leftFor.push(ONE_STEP_BACK);
      },
    },
    route: { key: name, name, params },
  };
}

/**
 * Whatever a route is drawn inside, which is the palette, the answer log and the
 * season.
 *
 * The log is here because the plant screen reads it: a job the gardener has
 * already dealt with is not still listed as asking on the plant it was about.
 * Device storage answers nothing in this runner, so the log lands empty, which
 * is a gardener who has answered nothing this morning.
 *
 * @param season - The gardener's garden.
 * @param children - The route.
 * @returns The tree.
 */
function on(season: Season, children: React.ReactNode): React.JSX.Element {
  return (
    <ThemeProvider>
      <RecordProvider>
        <SeasonContextForTests.Provider value={storeOf(season)}>
          {children}
        </SeasonContextForTests.Provider>
      </RecordProvider>
    </ThemeProvider>
  );
}

/**
 * Presses the way off the screen and says where it asked to be taken.
 *
 * @param backLabel - What a screen reader says in place of the chevron, which
 *        is how the one control on the bar is found.
 */
async function pressTheWayBack(backLabel: string): Promise<void> {
  await userEvent.press(screen.getByRole('button', { name: backLabel }));
}

/** What the log carries when a screen was opened with nothing to draw. */
function loggedLine(reason: string): string {
  return `trellis: ${SCREEN_HAD_NOTHING_TO_DRAW}: ${reason}`;
}

const NO_WEEK_REASON = 'the season names no weekly band, so nothing on the screen could be sized';
const NO_SPACE_REASON = 'the identifier the screen was opened with names no space in this garden';
const NO_PURPOSE_REASON =
  'the space names no purpose, so there was no answer on the screen to change';
const NO_NAME_REASON = 'the identifier the screen was opened with names nothing in that space';

/** What the stack hands the route that adds a space, which takes no parameter. */
function addingASpace(): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.AddSpaceRoute> {
  return stackProps('AddSpace') as React.ComponentProps<
    typeof GARDEN_ROUTES_FOR_TESTS.AddSpaceRoute
  >;
}

/**
 * The same for the route that adds a plant.
 *
 * @param spaceId - The space it was opened on.
 * @param containerId - The container it was opened from, or nothing where the
 *        bed itself opened it and the flow chooses one per crop.
 * @returns The props.
 */
function addingAPlant(
  spaceId: string,
  containerId?: string,
): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.AddPlantingRoute> {
  // Spread rather than written through, because the route tells a container the
  // bed no longer holds from no container at all, and an absent key is the only
  // way to say the second.
  return stackProps('AddPlanting', {
    spaceId,
    ...(containerId === undefined ? {} : { containerId }),
  }) as React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.AddPlantingRoute>;
}

/**
 * The same for the route that says what a bed is for.
 *
 * @param spaceId - The space it was opened on.
 * @returns The props.
 */
function askingWhatABedIsFor(
  spaceId: string,
): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.SpacePurposeRoute> {
  return stackProps('Purpose', { spaceId }) as React.ComponentProps<
    typeof GARDEN_ROUTES_FOR_TESTS.SpacePurposeRoute
  >;
}

/**
 * The same for the route that opens one plant.
 *
 * @param spaceId - The bed it stands in.
 * @param plantingId - The plant the row was about.
 * @returns The props.
 */
function openingAPlant(
  spaceId: string,
  plantingId: string,
): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.PlantRoute> {
  return stackProps('Plant', { spaceId, plantingId }) as React.ComponentProps<
    typeof GARDEN_ROUTES_FOR_TESTS.PlantRoute
  >;
}

/**
 * The same for the route that says what every plant in a bed needs to grow in.
 *
 * @param spaceId - The bed it was opened on.
 * @returns The props.
 */
function settingUpABed(
  spaceId: string,
): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.SpaceSetupRoute> {
  return stackProps('Setup', { spaceId }) as React.ComponentProps<
    typeof GARDEN_ROUTES_FOR_TESTS.SpaceSetupRoute
  >;
}

/**
 * The same for the route that asks what the gardener calls something.
 *
 * @param spaceId - The space it was opened on.
 * @param containerId - The thing in it the row was about, or nothing where the
 *        row was about the space itself.
 * @returns The props.
 */
function askingWhatSomethingIsCalled(
  spaceId: string,
  containerId?: string,
): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.NamingRoute> {
  return stackProps(
    'Name',
    containerId === undefined ? { spaceId } : { spaceId, containerId },
  ) as React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.NamingRoute>;
}

describe('adding a space to a season nobody was ever asked about', () => {
  it('says what is missing, under a bar that says where the gardener came from', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: null }),
        <GARDEN_ROUTES_FOR_TESTS.AddSpaceRoute {...addingASpace()} />,
      ),
    );

    expect(screen.getByText(NO_WEEK_HEADING)).toBeTruthy();
    expect(screen.getByText(NO_WEEK_SENTENCE)).toBeTruthy();
    expect(screen.getByText(ADD_A_SPACE)).toBeTruthy();
    // Not the first of the six questions: a shortlist sized from a band nobody
    // gave would be the product guessing.
    expect(screen.queryByText(WHERE_IT_GROWS)).toBeNull();
  });

  it('carries the way back to the garden, and says so where a maintainer reads', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: null }),
        <GARDEN_ROUTES_FOR_TESTS.AddSpaceRoute {...addingASpace()} />,
      ),
    );

    await pressTheWayBack(BACK);

    expect(leftFor).toStrictEqual([THE_GARDEN]);
    expect(logged).toContain(loggedLine(NO_WEEK_REASON));
  });
});

describe('adding a plant', () => {
  it('says the week is missing where nobody was asked, and is left by the way back', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: null }),
        <GARDEN_ROUTES_FOR_TESTS.AddPlantingRoute {...addingAPlant(SPACE_ID)} />,
      ),
    );

    expect(screen.getByText(NO_WEEK_HEADING)).toBeTruthy();
    expect(screen.getByText(NO_WEEK_SENTENCE)).toBeTruthy();
    expect(screen.getByText(ADD_A_PLANT)).toBeTruthy();

    await pressTheWayBack(BACK);

    expect(leftFor).toStrictEqual([THE_GARDEN]);
    expect(logged).toContain(loggedLine(NO_WEEK_REASON));
  });

  it('says the space went where the identifier names nothing', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: WEEK }),
        <GARDEN_ROUTES_FOR_TESTS.AddPlantingRoute {...addingAPlant(NO_SUCH_SPACE)} />,
      ),
    );

    expect(screen.getByText(NO_SPACE_HEADING)).toBeTruthy();
    expect(screen.getByText(NO_SPACE_SENTENCE)).toBeTruthy();

    await pressTheWayBack(BACK);

    expect(leftFor).toStrictEqual([THE_GARDEN]);
    expect(logged).toContain(loggedLine(NO_SPACE_REASON));
  });

  it('says the container went where the bed no longer holds the one it names', async () => {
    // Never a quiet fall back to the bed at large. This flow was opened from one
    // container's own screen, so every crop the gardener ticks is going into
    // that container, and planting them somewhere else would be the product
    // answering a question nobody asked.
    await render(
      on(
        seasonOf({ timeInvestment: WEEK }),
        <GARDEN_ROUTES_FOR_TESTS.AddPlantingRoute {...addingAPlant(SPACE_ID, NO_SUCH_CONTAINER)} />,
      ),
    );

    expect(screen.getByText(NO_NAME_HEADING)).toBeTruthy();
    expect(screen.getByText(NO_NAME_SENTENCE)).toBeTruthy();

    await pressTheWayBack(BACK);

    expect(leftFor).toStrictEqual([THE_GARDEN]);
    expect(logged).toContain(loggedLine(NO_NAME_REASON));
  });
});

describe('what one bed is for', () => {
  it('says the space went where the identifier names nothing, and is left by the way back', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: WEEK, purpose: 'food' }),
        <GARDEN_ROUTES_FOR_TESTS.SpacePurposeRoute {...askingWhatABedIsFor(NO_SUCH_SPACE)} />,
      ),
    );

    expect(screen.getByText(NO_SPACE_HEADING)).toBeTruthy();
    expect(screen.getByText(NO_SPACE_SENTENCE)).toBeTruthy();
    // The bar is titled with the row the gardener pressed, because the space
    // that would have named it is the thing that is gone.
    expect(screen.getByText(WHAT_THIS_BED_IS_FOR)).toBeTruthy();
    expect(screen.queryByText(WHAT_IS_THIS_BED_FOR)).toBeNull();

    await pressTheWayBack(BACK_FROM_PURPOSE);

    expect(leftFor).toStrictEqual([THE_GARDEN]);
    expect(logged).toContain(loggedLine(NO_SPACE_REASON));
  });

  it('says there is no answer here to change where the bed states no purpose', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: WEEK }),
        <GARDEN_ROUTES_FOR_TESTS.SpacePurposeRoute {...askingWhatABedIsFor(SPACE_ID)} />,
      ),
    );

    expect(screen.getByText(NO_PURPOSE_HEADING)).toBeTruthy();
    expect(screen.getByText(NO_PURPOSE_SENTENCE)).toBeTruthy();
    // The space is still here, so the bar still carries its name.
    expect(screen.getByText(SPACE_NAME)).toBeTruthy();

    await pressTheWayBack(BACK_FROM_PURPOSE);

    expect(leftFor).toStrictEqual([THE_GARDEN]);
    expect(logged).toContain(loggedLine(NO_PURPOSE_REASON));
  });
});

describe('a route whose answers are all there', () => {
  it('opens the flow that adds a space, rather than a card about a missing answer', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: WEEK }),
        <GARDEN_ROUTES_FOR_TESTS.AddSpaceRoute {...addingASpace()} />,
      ),
    );

    // The flow opens on its own first question. A preface saying what stays as
    // you set it stood in front of it from 24 August 2026 until the captain's
    // playtest of 5 September, which took the whole screen out.
    expect(screen.getByText(WHERE_IT_GROWS)).toBeTruthy();
    expect(screen.queryByText(NO_WEEK_HEADING)).toBeNull();
    expect(logged).toStrictEqual([]);
  });

  it('asks what the bed is for, on a bed that already has an answer', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: WEEK, purpose: 'food' }),
        <GARDEN_ROUTES_FOR_TESTS.SpacePurposeRoute {...askingWhatABedIsFor(SPACE_ID)} />,
      ),
    );

    expect(screen.getByText(WHAT_IS_THIS_BED_FOR)).toBeTruthy();
    expect(screen.queryByText(NO_PURPOSE_HEADING)).toBeNull();
    expect(logged).toStrictEqual([]);
  });

  it('offers something to plant, on a space with a week behind it', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: WEEK }),
        <GARDEN_ROUTES_FOR_TESTS.AddPlantingRoute {...addingAPlant(SPACE_ID)} />,
      ),
    );

    expect(screen.getByText(SPACE_NAME)).toBeTruthy();
    expect(screen.queryByText(NO_WEEK_HEADING)).toBeNull();
    expect(screen.queryByText(NO_SPACE_HEADING)).toBeNull();
    expect(logged).toStrictEqual([]);
  });

  it('offers the same thing where the bed still holds that container', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: WEEK }),
        <GARDEN_ROUTES_FOR_TESTS.AddPlantingRoute {...addingAPlant(SPACE_ID, CONTAINER_ID)} />,
      ),
    );

    expect(screen.getByText(SPACE_NAME)).toBeTruthy();
    expect(screen.queryByText(NO_NAME_HEADING)).toBeNull();
    expect(logged).toStrictEqual([]);
  });
});

describe('what the gardener calls something', () => {
  it('says the space went where the identifier names nothing, and is left by the way back', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: WEEK, purpose: 'food' }),
        <GARDEN_ROUTES_FOR_TESTS.NamingRoute {...askingWhatSomethingIsCalled(NO_SUCH_SPACE)} />,
      ),
    );

    expect(screen.getByText(NO_SPACE_HEADING)).toBeTruthy();
    expect(screen.getByText(NO_SPACE_SENTENCE)).toBeTruthy();
    // The bar is titled with the row the gardener pressed, for the reason the
    // purpose route gives: the space that would have named it is what is gone.
    expect(screen.getByText(whatYouCall(SPACE_NOUN))).toBeTruthy();

    await pressTheWayBack(BACK_FROM_NAME);

    // One step rather than the jump the four routes above make, because this
    // screen is reached from two depths and only one of them is the garden.
    expect(leftFor).toStrictEqual([ONE_STEP_BACK]);
    expect(logged).toContain(loggedLine(NO_SPACE_REASON));
  });

  it('says the thing in the bed went where the bed no longer holds it', async () => {
    // The other half, and the one only this screen has: the bed is still there
    // and the row was about something in it, so the bar carries the bed's own
    // name and the card says what went.
    await render(
      on(
        seasonOf({ timeInvestment: WEEK, purpose: 'food' }),
        <GARDEN_ROUTES_FOR_TESTS.NamingRoute
          {...askingWhatSomethingIsCalled(SPACE_ID, 'a-bed-that-went')}
        />,
      ),
    );

    expect(screen.getByText(NO_NAME_HEADING)).toBeTruthy();
    expect(screen.getByText(NO_NAME_SENTENCE)).toBeTruthy();
    expect(screen.getByText(SPACE_NAME)).toBeTruthy();

    await pressTheWayBack(BACK_FROM_NAME);

    expect(leftFor).toStrictEqual([ONE_STEP_BACK]);
    expect(logged).toContain(loggedLine(NO_NAME_REASON));
  });

  it('draws the field where the row is about something the bed still holds', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: WEEK, purpose: 'food' }),
        <GARDEN_ROUTES_FOR_TESTS.NamingRoute {...askingWhatSomethingIsCalled(SPACE_ID)} />,
      ),
    );

    // The bar carries what the thing is called now and the field asks for what
    // it should be called instead, which is the card's own shape.
    expect(screen.getByText(SPACE_NAME)).toBeTruthy();
    expect(screen.getByText(askWhatYouCall(SPACE_NOUN))).toBeTruthy();
    expect(screen.getByText(CALL_IT_THAT)).toBeTruthy();
    expect(screen.queryByText(NO_SPACE_HEADING)).toBeNull();
    expect(screen.queryByText(NO_NAME_HEADING)).toBeNull();
    expect(logged).toStrictEqual([]);
  });
});

describe('one plant, opened', () => {
  it('says the plant went where the identifier names nothing in the bed', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: WEEK }),
        <GARDEN_ROUTES_FOR_TESTS.PlantRoute {...openingAPlant(SPACE_ID, NO_SUCH_PLANTING)} />,
      ),
    );

    expect(screen.getByText(NO_NAME_HEADING)).toBeTruthy();
    expect(screen.getByText(NO_NAME_SENTENCE)).toBeTruthy();
    // The tab's own name over it, because the plant that would have titled the
    // bar is the thing that is gone and the bed is one step behind the screen.
    expect(screen.getByText(TAB_LABELS.garden)).toBeTruthy();

    await pressTheWayBack(BACK_FROM_PLANT);

    // One step rather than a jump, because this screen is pushed straight off
    // the bed, so the step is the bed.
    expect(leftFor).toStrictEqual([ONE_STEP_BACK]);
    expect(logged).toContain(loggedLine(NO_NAME_REASON));
  });

  it('says the bed went where the identifier names no space', async () => {
    // A bed that goes takes its plants with it, and the two absences are still
    // two rather than one: the plant sentence promises that the bed and
    // everything else in it are untouched, which is the opposite of what
    // happened to a gardener whose bed is what went. So the route reads the bed
    // beside the plant, which is the pair the naming screen already reads.
    await render(
      on(
        seasonOf({ timeInvestment: WEEK }),
        <GARDEN_ROUTES_FOR_TESTS.PlantRoute {...openingAPlant(NO_SUCH_SPACE, PLANTING_ID)} />,
      ),
    );

    expect(screen.getByText(NO_SPACE_HEADING)).toBeTruthy();
    expect(screen.getByText(NO_SPACE_SENTENCE)).toBeTruthy();
    expect(screen.queryByText(NO_NAME_HEADING)).toBeNull();
    // The tab's own name over it either way, because the bed that would have
    // titled the bar is the thing that is gone.
    expect(screen.getByText(TAB_LABELS.garden)).toBeTruthy();

    await pressTheWayBack(BACK_FROM_PLANT);

    expect(leftFor).toStrictEqual([ONE_STEP_BACK]);
    expect(logged).toContain(loggedLine(NO_SPACE_REASON));
  });

  it('opens the plant where the bed still holds it', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: WEEK }),
        <GARDEN_ROUTES_FOR_TESTS.PlantRoute {...openingAPlant(SPACE_ID, PLANTING_ID)} />,
      ),
    );

    // Where it stands, what is asking, and how many stand here with the one way
    // to add more under them. The container is named even though the bed holds
    // one, which is the captain's playtest of 11 September 2026: this screen is
    // not a list and nothing above it has said what the plant is in.
    expect(screen.getByText(plantStandsIn(SPACE_NAME, 'bed'))).toBeTruthy();
    expect(screen.getByText(TASKS)).toBeTruthy();
    expect(screen.getByText(PLANTS)).toBeTruthy();
    expect(screen.getByText(ADD_MORE)).toBeTruthy();
    expect(screen.queryByText(NO_NAME_HEADING)).toBeNull();
    expect(logged).toStrictEqual([]);
  });
});

describe('what every plant in one bed needs to grow in', () => {
  it('says the bed went where the identifier names no space', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: WEEK }),
        <GARDEN_ROUTES_FOR_TESTS.SpaceSetupRoute {...settingUpABed(NO_SUCH_SPACE)} />,
      ),
    );

    expect(screen.getByText(NO_SPACE_HEADING)).toBeTruthy();
    expect(screen.getByText(NO_SPACE_SENTENCE)).toBeTruthy();
    // The bar carries the heading the list would have carried, for the reason
    // the purpose route gives: the bed that would have named it is what is gone.
    expect(screen.getByText(WHAT_EACH_NEEDS)).toBeTruthy();

    await pressTheWayBack(BACK_FROM_SETUP);

    expect(leftFor).toStrictEqual([ONE_STEP_BACK]);
    expect(logged).toContain(loggedLine(NO_SPACE_REASON));
  });

  it('draws the list where the bed is still there', async () => {
    await render(
      on(
        seasonOf({ timeInvestment: WEEK }),
        <GARDEN_ROUTES_FOR_TESTS.SpaceSetupRoute {...settingUpABed(SPACE_ID)} />,
      ),
    );

    // The bed names the bar and the list keeps its own heading, which is the
    // whole of what moved off the space on 3 September 2026.
    expect(screen.getByText(SPACE_NAME)).toBeTruthy();
    expect(screen.getByText(WHAT_EACH_NEEDS)).toBeTruthy();
    expect(screen.queryByText(NO_SPACE_HEADING)).toBeNull();
    expect(logged).toStrictEqual([]);
  });
});
