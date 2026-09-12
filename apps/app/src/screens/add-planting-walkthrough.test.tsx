import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { CropRecord } from '@trellis/crop-schema/pure';
import { plannableRouteCount } from '@trellis/task-engine';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  type Forecast,
  type GardenSpace,
  type Planting,
  type TimeInvestment,
} from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { describe, expect, it, vi } from 'vitest';

import { loadSeason, weatherOf, type Season, type Spaces } from '../day/season';
import { shortlistForSpace } from '../garden/add-planting';
import { ADD_A_PLANT, plantCountLabel, WHAT_IS_GROWING_HERE } from '../garden/copy';
import { gardenSpaceOf } from '../garden/garden.test-helper';
import { plantGroups } from '../garden/group';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import {
  addPlantLabel,
  howShouldIStartIt,
  INCLUDING_THE_ONES_I_LEFT_OFF,
  NOTHING_SUITS_BODY,
  NOTHING_SUITS_YET,
  plantLabel,
  SEE_EVERYTHING_ELSE,
  shortlistTitle,
  STARTING_ROUTE_LABEL,
  WHICHEVER_YOU_PICK,
} from '../onboarding/copy';
import { routesFor } from '../onboarding/route';
import type { ShortlistRow } from '../onboarding/shortlist';
import { BACK } from '../day/copy';
import type * as SeasonFor from '../onboarding/season-for';
import { RecordProvider } from '../record/provider';
import { ThemeProvider } from '../theme';
import { SeasonContextForTests, type AddedPlantings, type SeasonHandle } from '../use-season';
import { AddPlantingScreen } from './add-planting-screen';
import { GardenScreen } from './garden-screen';

/**
 * Adding a plant, driven the way a gardener drives it.
 *
 * The whole point of the slice is that a garden could never change after
 * onboarding, so what has to be proved is not that the module answers correctly
 * but that a gardener can reach it and that pressing through it changes their
 * garden. Two halves, and both are the real thing: the Garden tab, with the
 * control the design system puts under the roll call of what is growing here,
 * and the screen that control opens, walked from an empty list to a planting.
 *
 * The navigator is deliberately not in the middle of it. Every screen a stack
 * registers is rendered under this test runner and focus never moves, so a walk
 * through `GardenTab` would assert that a screen exists rather than that a press
 * reached it. The two halves are joined by the space identifier the tab hands
 * back, which is the whole of what the route does with it.
 *
 * Everything stood in for is outside the app: the phone's clock, its storage,
 * the light sensor, what the phone reserves for itself, and the forecast. The
 * ladder, the narrowing, the container choice, the ending control and every
 * sentence in the walk are the real ones.
 */

/** The gardener's units, stated rather than read off the device. */
const UNITS = defaultUnitPreferences('US');

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

/** The first day of the committed season, so the garden drawn is the seeded one. */
const TODAY = new Date('2026-08-09T09:00:00.000Z');

/** The same day as its own calendar date, which every date rule is asked about. */
const TODAY_DATE = '2026-08-09';

/** Every curated crop, which is what the narrowing is computed from. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** What each press of the ending control handed the season. */
const added = vi.hoisted<{ readonly calls: AddedPlantings[] }>(() => ({ calls: [] }));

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
 * The database, which the flow reaches after the device already holds the plants.
 *
 * Stood in for so this file never loads the Supabase client, which is a browser
 * shaped module the drawn runner cannot start. It answers with no spaces, so the
 * write finds nothing to address a plant to and quietly does nothing, which is
 * the state a walk on a phone with no account is in anyway. What the write does
 * when it can address one is held by `garden/publish-planting.test.ts` and by
 * `garden/survives-a-reinstall.test.ts`, both against a real database.
 */
vi.mock('../garden/post-planting', () => ({
  postPlanting: () => Promise.resolve({ error: null }),
  readOwnSpaces: () => Promise.resolve({ data: [], error: null }),
}));

/**
 * The forecast, which is the one thing outside the app this flow reaches to
 * decide anything.
 *
 * The plan is rebuilt from today against the weather from today, so finishing
 * fetches one. The season handed to the store is stood in for as well, so what
 * comes back is never planned against here: what this walk is about is that the
 * ticks reach the store at all, and `season/replan.test.ts` is where the rebuild
 * itself is held.
 */
vi.mock('../onboarding/season-for', async (importOriginal) => ({
  ...(await importOriginal<typeof SeasonFor>()),
  forecastFor: () => Promise.resolve(loadSeason().forecast satisfies Forecast),
}));

/**
 * How many plants stand in each sowing.
 *
 * Named because the badge beside a plant's name states it back, so the walk that
 * presses that card reads the figure off the bed it built rather than repeating
 * a number typed in two places.
 */
const PLANTS_PER_SOWING = 4;

/**
 * One space with one bed, holding as many sowings as a test needs.
 *
 * Every planting is a radish because what is already growing is evidence on the
 * screen rather than a subject of the walk.
 *
 * @param plantings - How many sowings stand in the bed.
 * @returns The space.
 */
function planted(plantings: number): GardenSpace {
  return gardenSpaceOf({
    id: 'space-0',
    name: 'Back beds',
    containers: [{ id: 'bed', depthCm: 60 }],
    sunHours: 8,
    plantings: Array.from({ length: plantings }, (_, index) => ({
      id: `row-${String(index)}`,
      container: 'bed',
      crop: 'radish',
      quantity: PLANTS_PER_SOWING,
    })),
  });
}

/**
 * The seeded season, holding one space with that many plants in it.
 *
 * The days, the climate and the forecast are the committed ones. The weekly band
 * is filled in because the seeded fixture leaves it null and this flow reads it:
 * a garden nobody was ever asked about cannot size a shortlist.
 *
 * @param plantings - How many sowings the one space holds.
 * @returns The season.
 */
/**
 * The week every garden in this file was planned against.
 *
 * A band's own investment rather than three parts written out here, so a season
 * built below holds exactly what setting up's own sheet would have written.
 */
const WEEK: TimeInvestment = TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes;

function seasonOf(plantings: number): Season {
  return {
    ...loadSeason(),
    spaces: [planted(plantings)] satisfies Spaces,
    timeInvestment: WEEK,
  };
}

/** A store over that season, which records what the flow hands it. */
function storeOf(plantings: number): SeasonHandle {
  return {
    season: seasonOf(plantings),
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
    addPlanting: (plants) => {
      added.calls.push(plants);
    },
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
 * What the narrowing offers that bed today, computed by the product's own rule.
 *
 * The whole row rather than the crop on it, because the reason is half of what
 * the row a gardener ticks is called; see `tick` below.
 *
 * @param plantings - How many sowings the space holds.
 * @returns Every row the narrowing offered, in its own order.
 */
function offeredToday(plantings: number): readonly ShortlistRow[] {
  const season = seasonOf(plantings);
  return shortlistForSpace({
    space: season.spaces[0],
    catalogue: CATALOGUE,
    climate: season.climate,
    timeInvestment: WEEK,
    units: UNITS,
    today: new Date(`${TODAY_DATE}T00:00:00.000Z`),
  }).offered;
}

/**
 * Add one crop to the shortlist, through the one control on its row.
 *
 * The row itself stopped being pressable on 11 September 2026, on the captain's
 * own instruction that the whole list item must not add or remove a crop, so a
 * walk presses the control on the row rather than the row.
 *
 * By its label and never by the words, because a plant already growing in this
 * bed is drawn as a card carrying that crop's own name from that same day, so a
 * crop the bed already holds is written twice on this screen and the control is
 * the one thing on it that names what pressing it does.
 *
 * @param row - The narrowing's own row for that crop.
 */
async function addCrop(row: ShortlistRow): Promise<void> {
  await userEvent.press(screen.getByLabelText(addPlantLabel(row.crop.common_name)));
}

/**
 * Whatever the tree is drawn inside, which is the season and the palette.
 *
 * @param plantings - How many sowings the space holds.
 * @param children - What is being drawn.
 * @returns The tree.
 */
function on(plantings: number, children: React.ReactNode): React.JSX.Element {
  return (
    <ThemeProvider>
      <RecordProvider>
        <SeasonContextForTests.Provider value={storeOf(plantings)}>
          {children}
        </SeasonContextForTests.Provider>
      </RecordProvider>
    </ThemeProvider>
  );
}

describe('the way in, on the Garden tab', () => {
  it.each([
    ['a space with plants in it', 2],
    ['a space with nothing in it, where the chips are absent', 0],
  ])('is drawn on %s, and hands back the space it was pressed on', async (_name, plantings) => {
    const opened: string[] = [];
    await render(
      on(
        plantings,
        <GardenScreen
          onAddPlanting={(spaceId) => {
            opened.push(spaceId);
          }}
          onAddContainer={() => undefined}
          onAddSpace={() => undefined}
          onOpenName={() => undefined}
          onOpenPlant={() => undefined}
          onOpenSettings={() => undefined}
          onOpenSetup={() => undefined}
          units={UNITS}
        />,
      ),
    );
    // The garden reads what the gardener has marked before it draws, which takes
    // a frame, so nothing under the bed's own name is there on the first one.
    await waitFor(() => {
      expect(screen.getByRole('button', { name: ADD_A_PLANT })).toBeTruthy();
    });
    await userEvent.press(screen.getByRole('button', { name: ADD_A_PLANT }));

    expect(opened).toStrictEqual(['space-0']);
  });
});

describe('the one question that control opens', () => {
  it('names the space in the bar and asks what to grow, with no step counter', async () => {
    const offered = offeredToday(1);
    expect(offered.length).toBeGreaterThan(0);

    await render(on(1, <AddPlantingScreen {...openedOn(1)} />));

    expect(screen.getAllByText('Back beds').length).toBeGreaterThan(0);
    expect(screen.getByText(shortlistTitle(offered.length))).toBeTruthy();
    // The counter comes off, because "a bar reading 1 of 1 is a progress bar
    // that has never not been full".
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('heads what is already growing, and every row of it opens that plant', async () => {
    const plantsOpened: string[] = [];

    await render(on(1, <AddPlantingScreen {...openedOn(1, plantsOpened)} />));

    // The captain's playtest of 11 September 2026: the section has to be
    // recognisable as what is currently growing, and each item has to open the
    // plant. A heading is what the first half of that is, and a press the
    // second; the chip row this replaced had neither.
    expect(screen.getByText(WHAT_IS_GROWING_HERE)).toBeTruthy();
    // The card is named by the plant and the badge beside it, which is the same
    // figure the name carried until that day moved onto the shape the system
    // publishes for a stated fact: the badge draws digits and `plantCountLabel`
    // is the noun a screen reader hears in their place.
    await userEvent.press(
      screen.getByRole('button', { name: `Radish ${plantCountLabel(PLANTS_PER_SOWING)}` }),
    );
    expect(plantsOpened).toStrictEqual(['row-0']);
  });

  it('plants what the gardener ticked, in a container it worked out for them', async () => {
    added.calls.length = 0;
    const [first] = offeredToday(1);
    if (first === undefined) throw new Error('The narrowing offered nothing to tick.');

    await render(on(1, <AddPlantingScreen {...openedOn(1)} />));
    await addCrop(first);
    await userEvent.press(screen.getByRole('button', { name: plantLabel(1) }));

    await waitFor(() => {
      expect(added.calls).toHaveLength(1);
    });
    const [call] = added.calls;
    expect(call?.spaceId).toBe('space-0');
    expect(call?.plantings.map((planting: Planting) => planting.crop_slug)).toStrictEqual([
      first.crop.slug,
    ]);
    // Worked out rather than asked, which is what keeps the flow at one question.
    expect(call?.plantings[0]?.container_id).toBe('bed');
    expect(call?.crops.get(first.crop.slug)).toBeTruthy();
  });

  it('says the empty shortlist once, and still offers the way to everything else', async () => {
    // A windowsill holding one shallow tray, which is the bed the curated set
    // really has nothing for: every one of the thirty-five records struggles
    // here and none of them struggles on the calendar, so the narrowing answers
    // `nothing_curated` rather than `nothing_left_to_sow`. Read off the real
    // narrowing rather than asserted, so the day a record is curated for a
    // windowsill this fails with a sentence instead of drawing the other
    // silence under this name.
    const narrowing = shortlistOn(onAWindowsill().space);
    expect(narrowing.offered).toHaveLength(0);
    expect(narrowing.offeredNothingBecause).toBe('nothing_curated');

    await render(on(0, <AddPlantingScreen {...onAWindowsill()} />));

    // The captain's playtest of 11 September 2026: the title says the state and
    // the line under it says one thing rather than the curation rule twice.
    expect(screen.getByText(NOTHING_SUITS_YET)).toBeTruthy();
    expect(screen.getByText(NOTHING_SUITS_BODY)).toBeTruthy();
    // The escape route is still under it, because a silence is a narrowing and
    // a gardener with nothing offered is the gardener who most needs the list.
    expect(screen.getByRole('button', { name: SEE_EVERYTHING_ELSE })).toBeTruthy();
    expect(screen.getByText(INCLUDING_THE_ONES_I_LEFT_OFF)).toBeTruthy();
  });
});

/**
 * A bed on a windowsill, which is the one the curated set has nothing for.
 *
 * Built the way every other fixture here is, through the real schema, and
 * narrowed by the product's own rule: nothing about the silence is stated, it
 * is produced.
 *
 * @returns The props the route would hand the screen for that bed.
 */
function onAWindowsill() {
  const season = { ...seasonOf(0), timeInvestment: WEEK };
  const space = gardenSpaceOf({
    id: 'space-0',
    name: 'Kitchen windowsill',
    exposure: 'indoor',
    sunHours: 2,
    containers: [{ id: 'tray', kind: 'windowsill_tray', depthCm: 5 }],
    plantings: [],
  });
  return {
    space,
    // The bed's own control, which is the way in every walk in this file takes;
    // `openedOn` below carries the reasoning.
    container: null,
    climate: season.climate,
    timeInvestment: WEEK,
    units: UNITS,
    roomLeft: null,
    groups: plantGroups(space, season.crops, season.climate, TODAY_DATE),
    soilTemperatureC: weatherOf(season, TODAY_DATE)?.soil_temperature_c ?? null,
    onLeave: () => undefined,
    onOpenPlant: () => undefined,
  };
}

/**
 * What the narrowing makes of one bed today, by the product's own rule.
 *
 * @param space - The bed.
 * @returns The whole narrowing, which says which of the two silences it is.
 */
function shortlistOn(space: GardenSpace) {
  return shortlistForSpace({
    space,
    catalogue: CATALOGUE,
    climate: loadSeason().climate,
    timeInvestment: WEEK,
    units: UNITS,
    today: new Date(`${TODAY_DATE}T00:00:00.000Z`),
  });
}

/**
 * What the route hands the screen, for a garden of this many plants.
 *
 * @param plantings - How many sowings the space holds.
 * @param plantsOpened - Where a press on a plant already growing here records
 *        which one it opened, for the one walk that reads it.
 * @returns The props.
 */
function openedOn(plantings: number, plantsOpened: string[] = []) {
  const season = seasonOf(plantings);
  const space = season.spaces[0];
  return {
    space,
    // The bed's own control, which is the way in this file walks: the flow
    // chooses a container per crop, which is what keeps it at one question.
    container: null,
    climate: season.climate,
    timeInvestment: WEEK,
    units: UNITS,
    roomLeft: null,
    groups: plantGroups(space, season.crops, season.climate, TODAY_DATE),
    // Read off the season the screen is pushed over, exactly as the navigator
    // reads it, so the route recommendation is judged on the real forecast.
    soilTemperatureC: weatherOf(season, TODAY_DATE)?.soil_temperature_c ?? null,
    onLeave: () => undefined,
    onOpenPlant: (plantingId: string) => {
      plantsOpened.push(plantingId);
    },
  };
}

describe('how a crop that can be started more than one way is started', () => {
  /**
   * A crop the product can plan two routes for on the day this walk runs.
   *
   * Found rather than named, so the day the catalogue or the calendar moves this
   * fails with a sentence rather than silently walking a crop that has only one
   * route and proving nothing. On 9 August 2026 it is the calendula: the tray
   * has shut behind the gardener, the bed is still open and the plants can be
   * dated, so the question really is theirs.
   */
  function twoRoutesToday(): ShortlistRow {
    const season = seasonOf(1);
    const judgement = {
      climate: season.climate,
      exposure: 'outdoor' as const,
      at: TODAY,
      soilTemperatureC: null,
    };
    const found = offeredToday(1).find(
      (row) => plannableRouteCount(routesFor(row.crop, judgement)) > 1,
    );
    if (found === undefined) {
      throw new Error('Nothing the narrowing offers this bed today has more than one route.');
    }
    return found;
  }

  it('asks it in place of the shortlist, with the recommendation said first', async () => {
    const row = twoRoutesToday();

    await render(on(1, <AddPlantingScreen {...openedOn(1)} />));
    await addCrop(row);
    await userEvent.press(screen.getByRole('button', { name: plantLabel(1) }));

    expect(screen.getByText(howShouldIStartIt(row.crop.common_name.toLowerCase()))).toBeTruthy();
    // The recommendation and its reason stand over the answers rather than being
    // worked out and never mentioned, which is the whole of the captain's
    // decision of 25 August 2026.
    expect(screen.getByText(WHICHEVER_YOU_PICK)).toBeTruthy();
    expect(screen.getByRole('button', { name: STARTING_ROUTE_LABEL.where_it_grows })).toBeTruthy();
  });

  it('plants what the gardener pressed, and not what the product would have taken', async () => {
    added.calls.length = 0;
    const row = twoRoutesToday();

    await render(on(1, <AddPlantingScreen {...openedOn(1)} />));
    await addCrop(row);
    await userEvent.press(screen.getByRole('button', { name: plantLabel(1) }));
    // Against the recommendation, which is the half that proves the answer is
    // the gardener's rather than the product's.
    await userEvent.press(screen.getByRole('button', { name: STARTING_ROUTE_LABEL.bought_plants }));

    await waitFor(() => {
      expect(added.calls).toHaveLength(1);
    });
    const [call] = added.calls;
    expect(call?.plantings[0]?.crop_slug).toBe(row.crop.slug);
    expect(call?.plantings[0]?.source).toBe('seedling');
    expect(call?.plantings[0]?.raised_under_cover).toBe(true);
  });

  it('steps back off the question to the shortlist that made the pick', async () => {
    const row = twoRoutesToday();

    await render(on(1, <AddPlantingScreen {...openedOn(1)} />));
    await addCrop(row);
    await userEvent.press(screen.getByRole('button', { name: plantLabel(1) }));
    await userEvent.press(screen.getByRole('button', { name: BACK }));

    expect(screen.queryByText(WHICHEVER_YOU_PICK)).toBeNull();
    expect(screen.getByRole('button', { name: plantLabel(1) })).toBeTruthy();
  });

  it('asks nothing at all about a crop the product can start only one way', async () => {
    added.calls.length = 0;
    const season = seasonOf(1);
    const judgement = {
      climate: season.climate,
      exposure: 'outdoor' as const,
      at: TODAY,
      soilTemperatureC: null,
    };
    const single = offeredToday(1).find(
      (row) => plannableRouteCount(routesFor(row.crop, judgement)) === 1,
    );
    if (single === undefined) throw new Error('Everything offered today has a choice behind it.');

    await render(on(1, <AddPlantingScreen {...openedOn(1)} />));
    await addCrop(single);
    await userEvent.press(screen.getByRole('button', { name: plantLabel(1) }));

    // Straight to the plants, because putting a question in front of an answer
    // the product has already given is not asking, it is padding.
    await waitFor(() => {
      expect(added.calls).toHaveLength(1);
    });
    expect(screen.queryByText(WHICHEVER_YOU_PICK)).toBeNull();
  });
});
