import { render, screen, userEvent } from '@testing-library/react-native';
import {
  PLAN_ALLOWANCES,
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  type GardenSpace,
  type PlanAllowances,
  type TimeInvestment,
} from '@trellis/domain';
import type * as ReactNavigation from '@react-navigation/native';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { deviceDateOf } from '../day/calendar';
import { loadSeason, type Season, type Spaces } from '../day/season';
import { capHeading, roomHeading } from '../entitlement/copy';
import type * as PlanModule from '../entitlement/plan';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import { NOTHING_SAID } from '../garden/add-container';
import {
  ADD_A_PLANT,
  CALL_IT_THAT,
  NO_LET_THESE_REST,
  ONE_FEWER,
  ONE_MORE,
  RESTING,
  YES_KEEP_THESE_ON_MY_LIST,
} from '../garden/copy';
import { gardenSpaceOf } from '../garden/garden.test-helper';
import { GARDEN_ROUTES_FOR_TESTS } from '../navigation';
import { HOW_MANY } from '../onboarding/copy';
import { ThemeProvider } from '../theme';
import { SeasonContextForTests, type SeasonHandle } from '../use-season';

/**
 * The doors a container's own screen opens, and the one door into adding
 * another.
 *
 * `garden-containers.html` is the card. `garden/containers.ts` and
 * `garden/add-container.ts` each prove their own half as a decision; what
 * neither can say is where a press lands afterwards, and both defects this file
 * holds were exactly that.
 *
 * **A rename reached from a container goes back to that container.** The naming
 * screen is the one screen in the Garden stack reached from two depths, and its
 * way back jumped to the garden's root, so a gardener who renamed a bed's grow
 * bags was put back at the top of the garden with the container they had just
 * named three screens behind them.
 *
 * **Adding a container asks the plan first.** Adding a space and adding a plant
 * both ask before the flow starts, on the argument that a refusal at the door is
 * honest and a refusal after the questions have been answered is not. This was
 * the last of those doors and it asked nothing at all, so a gardener whose plan
 * held no more container was walked through the three questions and had the
 * container written anyway.
 *
 * **A plant goes into the container the gardener is looking at.** That door was
 * built on 11 September 2026 and it is the last describe here; what it can get
 * wrong is carrying the bed and forgetting the container, which is the exact
 * state the whole flow was built to end.
 *
 * Everything stood in for is outside the app: the phone's clock, its storage,
 * what it reserves for itself, the light sensor and the account. The routes, the
 * screens, the caps and the words are the real ones. Each route is handed its
 * own two props rather than pressed through the navigator, for the reason
 * `missing-answer-routes.test.tsx` states in full.
 */

/**
 * Which allowances the Garden routes measure a garden against.
 *
 * Left alone it is the app's own answer, which is no plan at all. A case that
 * sets it puts a real plan behind the real route, which is the same idiom
 * `add-space-walkthrough.test.tsx` uses and the only thing in either walk that
 * moves.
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

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

/** The first day of the committed season, so the garden drawn is the seeded one. */
const TODAY = new Date('2026-08-09T09:00:00.000Z');

/** The bed every case below stands on. */
const SPACE_ID = 'space-0';

/** The container inside it, which is what a rename and a count are about. */
const CONTAINER_ID = 'space-0-bed';

/**
 * The week the seeded gardener gave, so nothing on the screen is sized from nothing.
 *
 * A band's own investment rather than three parts written out here, so the season
 * below holds exactly what setting up's own sheet would have written.
 */
const WEEK: TimeInvestment = TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes;

/**
 * What the free plan holds, read off the captain's own table rather than typed.
 *
 * Stated as a failure rather than a fallback, which is the idiom the garden test
 * helpers keep: a free tier that stopped metering containers would make every
 * case below silently test nothing, and it should say so instead.
 */
const FREE_CONTAINERS = ((): number => {
  const ceiling = PLAN_ALLOWANCES.free.garden.containers;
  if (ceiling === null) {
    throw new Error('The free plan meters no containers, so these cases have no ceiling to press.');
  }
  return ceiling;
})();

/**
 * How much room the plan has left in the case below, which is what the note
 * over the panel states: a bed already holding all but one of them.
 */
const CONTAINERS_LEFT = 1;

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

/** The way up the tree, which the confirmation is opened through and nothing here presses. */
vi.mock('@react-navigation/native', async () => {
  const real = await vi.importActual<typeof ReactNavigation>('@react-navigation/native');
  return {
    ...real,
    useNavigation: () => ({
      navigate: () => undefined,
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

/** Every way off a screen the stack was asked for, in the order it was asked. */
let left: string[] = [];

/** Every route this tab's own stack was asked to open. */
let wentAlong: { readonly name: string; readonly params: unknown }[] = [];

/** Every container the store was asked to rename, and what to. */
let renamed: { readonly containerId: string; readonly name: string }[] = [];

/** Every name the store was asked to give the bed itself. */
let namedSpaces: string[] = [];

/** Every group the store was asked to rest or to start planning for again. */
let restedContainers: { readonly containerId: string; readonly since: string | null }[] = [];

beforeEach(() => {
  left = [];
  wentAlong = [];
  renamed = [];
  namedSpaces = [];
  restedContainers = [];
});

afterEach(() => {
  planInForce.allowances = null;
  vi.restoreAllMocks();
});

/**
 * One bed holding as many groups of containers as the case is about.
 *
 * @param groups - How many containers each group holds.
 * @returns The space.
 */
function bed(groups: readonly number[]): GardenSpace {
  return gardenSpaceOf({
    id: SPACE_ID,
    name: 'Back beds',
    containers: groups.map((quantity, index) => ({
      id: index === 0 ? CONTAINER_ID : `${SPACE_ID}-bed-${index}`,
      label: index === 0 ? 'two raised beds' : `group ${index}`,
      quantity,
    })),
  });
}

/**
 * The seeded season, holding that bed.
 *
 * @param space - The bed.
 * @returns The season.
 */
function seasonOf(space: GardenSpace): Season {
  return { ...loadSeason(), spaces: [space] as unknown as Spaces, timeInvestment: WEEK };
}

/**
 * A store over that season, which records the one write these screens make.
 *
 * @param season - The gardener's garden.
 * @returns The handle.
 */
function storeOf(season: Season): SeasonHandle {
  return {
    season,
    reading: false,
    plant: () => undefined,
    setPurpose: () => undefined,
    setSpaceName: (_spaceId: string, name: string) => {
      namedSpaces.push(name);
    },
    setContainerLabel: (_spaceId: string, containerId: string, name: string) => {
      renamed.push({ containerId, name });
    },
    rest: () => undefined,
    restContainer: (_spaceId: string, containerId: string, since: string | null) => {
      restedContainers.push({ containerId, since });
    },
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
 * The two props a stack hands a route, with every way off it recorded.
 *
 * Which of the three a route took is the whole claim of the first case below, so
 * they are recorded apart rather than counted together.
 *
 * @param name - The route's own name.
 * @param params - What the stack was opened with.
 * @returns The props, for one of the helpers below to name.
 */
function stackProps(name: string, params: unknown): unknown {
  return {
    navigation: {
      navigate: (destination: string, opened: unknown) => {
        wentAlong.push({ name: destination, params: opened });
      },
      push: (destination: string, opened: unknown) => {
        wentAlong.push({ name: destination, params: opened });
      },
      popTo: (destination: string) => {
        left.push(`popTo ${destination}`);
      },
      goBack: () => {
        left.push('goBack');
      },
    },
    route: { key: name, name, params },
  };
}

/**
 * What the stack hands the naming screen for one container.
 *
 * @returns The props.
 */
function namingAContainer(): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.NamingRoute> {
  return stackProps('Name', {
    spaceId: SPACE_ID,
    containerId: CONTAINER_ID,
  }) as React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.NamingRoute>;
}

/**
 * What the stack hands the same screen for the bed itself.
 *
 * @returns The props.
 */
function namingASpace(): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.NamingRoute> {
  return stackProps('Name', { spaceId: SPACE_ID }) as React.ComponentProps<
    typeof GARDEN_ROUTES_FOR_TESTS.NamingRoute
  >;
}

/**
 * The same for the flow that adds one, opened on whichever question the case is about.
 *
 * @param at - Which question of the run.
 * @param said - What has been answered so far.
 * @returns The props.
 */
function addingAContainer(
  at: number,
  said: typeof NOTHING_SAID,
): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.AddContainerRoute> {
  return stackProps('AddContainer', { spaceId: SPACE_ID, at, said }) as React.ComponentProps<
    typeof GARDEN_ROUTES_FOR_TESTS.AddContainerRoute
  >;
}

/**
 * One row of a settings screen, by its own heading.
 *
 * A `PickRow` announces its heading and its caption together, so the name is
 * matched from the start rather than in full: the same shape
 * `space-settings-routes.test.tsx` uses one level up.
 *
 * @param label - The row's own heading.
 * @returns The matcher.
 */
function rowNamed(label: string): RegExp {
  return new RegExp(`^${label.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`)}`, 'u');
}

/**
 * What the stack hands the container's own settings screen.
 *
 * @returns The props.
 */
function oneContainer(): React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.ContainerRoute> {
  return stackProps('Container', {
    spaceId: SPACE_ID,
    containerId: CONTAINER_ID,
  }) as React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.ContainerRoute>;
}

/**
 * The same for the screen its resting row opens.
 *
 * @returns The props.
 */
function restingAContainer(): React.ComponentProps<
  typeof GARDEN_ROUTES_FOR_TESTS.ContainerRestingRoute
> {
  return stackProps('ContainerResting', {
    spaceId: SPACE_ID,
    containerId: CONTAINER_ID,
  }) as React.ComponentProps<typeof GARDEN_ROUTES_FOR_TESTS.ContainerRestingRoute>;
}

/** The run stood at its second question, which is the one a ceiling narrows. */
const AT_HOW_MANY = 1;

/** What the first question was answered with, so the second one can be built. */
const A_RAISED_BED = { ...NOTHING_SAID, containerKind: 'raised_bed' } as const;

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

describe('renaming a container', () => {
  it('goes back to the container rather than to the top of the garden', async () => {
    await render(
      on(seasonOf(bed([2])), <GARDEN_ROUTES_FOR_TESTS.NamingRoute {...namingAContainer()} />),
    );

    await userEvent.press(screen.getByRole('button', { name: CALL_IT_THAT }));

    expect(renamed).toEqual([{ containerId: CONTAINER_ID, name: 'two raised beds' }]);
    // One step and never a jump. This screen is reached from the garden's own
    // row and from a container four screens deep, so `popTo('Garden')` was right
    // for one caller and threw three screens away for the other.
    expect(left).toEqual(['goBack']);
  });

  it('leaves the same way from the bed own row, which is the other caller', async () => {
    // The step back is one step for both callers rather than one each. From the
    // garden's own row the one screen above is the garden, so the caller that
    // `popTo` was written for lands exactly where it always did.
    await render(
      on(seasonOf(bed([2])), <GARDEN_ROUTES_FOR_TESTS.NamingRoute {...namingASpace()} />),
    );

    await userEvent.press(screen.getByRole('button', { name: CALL_IT_THAT }));

    expect(namedSpaces).toEqual(['Back beds']);
    expect(left).toEqual(['goBack']);
  });
});

describe('adding a container to a bed that already has some', () => {
  it('asks how many with the panel, and leaves it open where the plan holds more', async () => {
    await render(
      on(
        seasonOf(bed([1])),
        <GARDEN_ROUTES_FOR_TESTS.AddContainerRoute
          {...addingAContainer(AT_HOW_MANY, A_RAISED_BED)}
        />,
      ),
    );

    expect(screen.getByText(HOW_MANY)).toBeTruthy();
    // Nothing is in force, so the increment is open and there is no number this
    // question cannot be given.
    expect(
      screen.getByRole('button', { name: ONE_MORE }).props['accessibilityState'],
    ).toMatchObject({ disabled: false });
  });

  it('shuts the increment and says what is left once a plan is in force', async () => {
    planInForce.allowances = PLAN_ALLOWANCES.free;

    await render(
      on(
        seasonOf(bed([FREE_CONTAINERS - 1])),
        <GARDEN_ROUTES_FOR_TESTS.AddContainerRoute
          {...addingAContainer(AT_HOW_MANY, A_RAISED_BED)}
        />,
      ),
    );

    // Room for one, which is where the panel opens, so the plus is drawn shut
    // and the note over it says what the plan has left. The panel is never
    // taken away and the count it already states is still an answer.
    expect(
      screen.getByRole('button', { name: ONE_MORE }).props['accessibilityState'],
    ).toMatchObject({ disabled: true });
    expect(screen.getByText(roomHeading('containers', CONTAINERS_LEFT))).toBeTruthy();
    expect(screen.getByRole('button', { name: ONE_FEWER })).toBeTruthy();
  });

  it('says so at the door rather than after three questions, once the plan is full', async () => {
    planInForce.allowances = PLAN_ALLOWANCES.free;

    await render(
      on(
        seasonOf(bed([FREE_CONTAINERS])),
        <GARDEN_ROUTES_FOR_TESTS.AddContainerRoute {...addingAContainer(0, NOTHING_SAID)} />,
      ),
    );

    expect(screen.getByText(capHeading('containers', FREE_CONTAINERS))).toBeTruthy();
    // And the run never starts, which is the whole of what asking at the door means.
    expect(screen.queryByText(HOW_MANY)).toBeNull();
  });
});

/**
 * Resting one thing in a bed, which is the fourth door the container's own
 * screen opens.
 *
 * `garden/containers.ts` and `garden/resting.ts` each prove their own half as a
 * decision: that the row is there, and that answering it states the day. What
 * neither can say is that the row opens the screen for the group the gardener
 * was looking at, and that answering it tells the store about that group rather
 * than about the bed holding it. Both are the wiring, which is what this file
 * is for.
 */
describe('resting one thing in a bed', () => {
  it('opens the resting screen for the group the gardener is looking at', async () => {
    await render(
      on(seasonOf(bed([2])), <GARDEN_ROUTES_FOR_TESTS.ContainerRoute {...oneContainer()} />),
    );

    await userEvent.press(screen.getByRole('button', { name: rowNamed(RESTING) }));

    expect(wentAlong).toEqual([
      { name: 'ContainerResting', params: { spaceId: SPACE_ID, containerId: CONTAINER_ID } },
    ]);
  });

  it('rests that group and never the bed holding it', async () => {
    await render(
      on(
        seasonOf(bed([2])),
        <GARDEN_ROUTES_FOR_TESTS.ContainerRestingRoute {...restingAContainer()} />,
      ),
    );

    await userEvent.press(screen.getByRole('button', { name: NO_LET_THESE_REST }));

    // The day the gardener answered on, which is the device's own clock read as
    // a calendar day. Stated from the pinned clock rather than typed, so a
    // change to either reads as one change.
    expect(restedContainers).toEqual([{ containerId: CONTAINER_ID, since: deviceDateOf(TODAY) }]);
    expect(left).toEqual(['goBack']);
  });

  it('starts planning for it again on the other answer', async () => {
    const resting = bed([2]);
    const stood: GardenSpace = {
      ...resting,
      containers: resting.containers.map((container) => ({
        ...container,
        resting_since: '2026-08-01',
      })),
    };

    await render(
      on(
        seasonOf(stood),
        <GARDEN_ROUTES_FOR_TESTS.ContainerRestingRoute {...restingAContainer()} />,
      ),
    );

    await userEvent.press(screen.getByRole('button', { name: YES_KEEP_THESE_ON_MY_LIST }));

    expect(restedContainers).toEqual([{ containerId: CONTAINER_ID, since: null }]);
  });
});

/**
 * The door the captain asked for on 11 September 2026: "There is no way to add a
 * container to a garden space, so when we add a plant, it just goes into a
 * garden space, but the AI will never know what it is planted in."
 *
 * `garden/add-planting.ts` proves its own half, which is that a chosen container
 * narrows the list and takes every planting the run writes. What no pure module
 * can say is that the control at the foot of a container's own screen really
 * carries that container along with the bed, and carrying the bed alone is
 * exactly the state this whole flow was built to end.
 */
describe('adding a plant from the container it is going into', () => {
  it('carries the container the gardener is looking at, and never the bed alone', async () => {
    await render(
      on(seasonOf(bed([2])), <GARDEN_ROUTES_FOR_TESTS.ContainerRoute {...oneContainer()} />),
    );

    await userEvent.press(screen.getByRole('button', { name: ADD_A_PLANT }));

    expect(wentAlong).toEqual([
      { name: 'AddPlanting', params: { spaceId: SPACE_ID, containerId: CONTAINER_ID } },
    ]);
  });
});
