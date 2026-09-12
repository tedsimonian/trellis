import type { NewGarden, NewSpace } from '@trellis/db/garden';
import { TIME_INVESTMENT_BY_WEEKLY_BAND, defaultUnitPreferences } from '@trellis/domain';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { loadSeason } from '../day/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { ThemeProvider } from '../theme';
import { SeasonContextForTests } from '../use-season';
import { Pressable } from '../ui/pressable';
import { depthBands } from './bands';
import type * as SeasonFor from './season-for';
import type { OnboardingAnswers } from './answers';
import { useOnboarding } from './use-onboarding';

/**
 * That finishing setting up writes the garden to the device first and to the
 * database second, and that the second one cannot cost the gardener the first.
 *
 * The rule itself is `finishGarden` in `publish.ts` and it is proved there. What
 * no pure module can prove is that the flow is wired to it: a gardener who has
 * just finished setting up, on a phone with no signal, must still end up
 * looking at their first day. That is the failure this file exists for, and the
 * only way to see it is to press the control.
 *
 * It is a drawn test and it earns its place on that ground. Everything else
 * about the flow is a pure module with a pure test.
 */

/** The one call to the outside world this test stands in for. */
const postGarden = vi.fn<(garden: NewGarden) => Promise<{ error: { message: string } | null }>>();

/** The other write, which is a bed joining a place the account already holds. */
const postSpace = vi.fn<(space: NewSpace) => Promise<{ error: { message: string } | null }>>();

vi.mock('./post-garden', () => ({
  postGarden: (garden: NewGarden) => postGarden(garden),
  postSpace: (space: NewSpace) => postSpace(space),
}));

/**
 * What this handset already calls the garden it holds.
 *
 * The real store is device storage and what it keeps is proved in
 * `garden/identity-store.test.ts`. What matters here is the one question
 * `handOver` puts to it: is there a place a new bed could join.
 */
const identities = vi.hoisted<{ place: string | null }>(() => ({ place: null }));

vi.mock('../garden/identity-store', () => ({
  readIdentities: () =>
    Promise.resolve(
      identities.place === null
        ? {}
        : { 'space-1': { space: 'space-1', location: identities.place, containers: {} } },
    ),
  rememberSpace: () => Promise.resolve(),
}));

/**
 * The measurements this handset kept, replaced by one value.
 *
 * The store itself is device storage, and what it holds is proved in
 * `garden/measured-cells.test.ts`. What this file is here to prove about it is
 * the wiring: the second flow carries the season's own cell over, which the
 * terrain guard has already had its say about, and what reaches `create_garden`
 * has to be the measurement rather than that reading. `climate_cells` records
 * what the archive said, because the guard runs where a cell is read.
 */
const readMeasuredCell = vi.fn<(cellKey: string) => Promise<unknown>>();

vi.mock('../garden/measured-cell-store', () => ({
  readMeasuredCell: (cellKey: string) => readMeasuredCell(cellKey),
  rememberMeasuredCell: () => Promise.resolve(),
}));

/**
 * The device's own location, replaced with nothing.
 *
 * `expo-location` is the flow's one native import and loading it for real drags
 * in Expo's whole runtime, which needs a device. Nothing here presses the
 * control that reads a fix: the place is answered outright.
 */
vi.mock('expo-location', () => ({
  Accuracy: { Low: 1 },
  getCurrentPositionAsync: () => Promise.reject(new Error('no device here')),
  requestForegroundPermissionsAsync: () => Promise.resolve({ granted: false }),
  reverseGeocodeAsync: () => Promise.resolve([]),
}));

/**
 * The forecast, which is the only thing finishing reaches the network for.
 *
 * The committed one, so the season the engine plans here is planned against
 * real recorded weather. Everything else in `season-for.ts` is pure and runs
 * for real, including the engine itself.
 */
vi.mock('./season-for', async (importOriginal) => ({
  ...(await importOriginal<typeof SeasonFor>()),
  forecastFor: () => Promise.resolve(loadSeason().forecast),
}));

/** The theme, fixed rather than resolved, for the reason the tick test gives. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({ choice: 'system', scheme: 'light', ready: true, setChoice: () => undefined }),
}));

/** The seeded garden's own place, which is a real derived climate cell. */
const PLACE = { location: loadSeason().spaces[0].location, climate: loadSeason().climate };

/**
 * The cell a second flow is carrying, which is the season's own.
 *
 * `onboarding/carry-over.ts` hands the season's cell to the second flow, and
 * that cell is the guarded reading the plan was built against rather than what
 * the archive measured. It is stood apart from the measurement by its source
 * note alone, because what is under test is which of the two reaches
 * `create_garden` and not what the terrain guard does to a cell.
 */
const CARRIED = {
  location: PLACE.location,
  climate: { ...PLACE.climate, source_note: 'the reading the season was planned against' },
};

/** Which band table the answers below are picked from, by the place's own country. */
const UNITS = defaultUnitPreferences(PLACE.location.country);

/** A pot deep enough for the crop this garden plants. */
const DEEP_ENOUGH = 2;

/** The crop the garden plants, which the curated catalogue carries. */
const PLANTED = 'radish';

/**
 * Everything a gardener would have said by the last screen.
 *
 * One pot rather than a bed, because a bed is the branch that asks two more
 * questions and this test is about what happens after the last one.
 */
const ANSWERED: Partial<OnboardingAnswers> = {
  place: PLACE,
  exposure: 'outdoor',
  containerKind: 'pot',
  count: 1,
  depthBandId: depthBands(UNITS.length)[DEEP_ENOUGH]?.id ?? '',
  sunHours: '6h_to_8h',
  timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
  picks: [PLANTED],
};

/** What the probe writes each part of its state under. */
const PHASE = 'phase';
const ANSWER = 'answer';
const FINISH = 'finish';

/** How much room the plan is told this flow has, which is not what is under test. */
const ROOM = { containers: 3, plantings: 3 };

/** Every season the store was asked to hold, in the order it was asked. */
const planted: WireSeededSeason[] = [];

/**
 * Everything the second flow is asked, which is everything but the place.
 *
 * The key is left out rather than set to nothing, because the reducer folds a
 * patch in and a key naming nothing would take the carried place away.
 */
const ANSWERED_AGAIN: Partial<OnboardingAnswers> = Object.fromEntries(
  Object.entries(ANSWERED).filter(([field]) => field !== 'place'),
);

/** A flow with every question answered by one press, and a control that ends it. */
function Probe({
  again,
  gardenCell,
}: {
  /** Whether this is the flow that adds a second space to a garden. */
  readonly again: boolean;
  /** The cell the garden this handset holds was planned against. */
  readonly gardenCell: string | null;
}): React.JSX.Element {
  const flow = useOnboarding({
    units: UNITS,
    kind: again ? 'another-space' : 'first-garden',
    carried: again
      ? { place: CARRIED, timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes }
      : null,
    gardenCell,
    room: ROOM,
  });
  return (
    <>
      <Text testID={PHASE}>{flow.state.phase.kind}</Text>
      <Pressable
        testID={ANSWER}
        onPress={() => {
          flow.answer(again ? ANSWERED_AGAIN : ANSWERED);
        }}
      />
      <Pressable testID={FINISH} onPress={flow.finish} />
    </>
  );
}

/** Draws the probe over a store that records what it was handed. */
async function drawProbe(
  again = false,
  gardenCell: string | null = again ? CARRIED.climate.cell_key : null,
): Promise<void> {
  await render(
    <ThemeProvider>
      <SeasonContextForTests.Provider
        value={{
          season: null,
          reading: false,
          plant: (season) => planted.push(season),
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
        }}
      >
        <Probe again={again} gardenCell={gardenCell} />
      </SeasonContextForTests.Provider>
    </ThemeProvider>,
  );
}

/** Answers everything and presses the control that ends the flow. */
async function finishTheGarden(
  again = false,
  gardenCell: string | null = again ? CARRIED.climate.cell_key : null,
): Promise<void> {
  await drawProbe(again, gardenCell);
  await fireEvent.press(screen.getByTestId(ANSWER));
  await fireEvent.press(screen.getByTestId(FINISH));
}

beforeEach(() => {
  planted.length = 0;
  postGarden.mockReset();
  postSpace.mockReset();
  postSpace.mockResolvedValue({ error: null });
  identities.place = null;
  readMeasuredCell.mockReset();
  readMeasuredCell.mockResolvedValue(PLACE.climate);
});

describe('finishing setting up', () => {
  it('hands the garden to the database once the device holds it', async () => {
    postGarden.mockResolvedValue({ error: null });

    await finishTheGarden();

    expect(planted).toHaveLength(1);
    const [garden] = postGarden.mock.calls[0] ?? [];
    // The column is written null, because setting up stopped asking what a bed
    // is for on 5 September 2026. It is a named loss rather than a dropped
    // column: the row is still there and `set_space_purpose` still writes it.
    // Nothing in the product calls that function any more, because the purpose
    // row went with the block the captain took off the space view on
    // 12 September 2026, so a space written since carries no purpose at all.
    expect(garden?.space.purpose).toBeNull();
    expect(garden?.plantings.map((planting) => planting.crop_slug)).toStrictEqual([PLANTED]);
    expect(garden?.climate_cell.cell_key).toBe(PLACE.climate.cell_key);
  });

  it('leaves the garden on the device and the flow finished when the database is not there', async () => {
    postGarden.mockRejectedValue(new Error('the network is not there'));

    await finishTheGarden();

    // The garden the gardener just built, still theirs, and a flow that did not
    // stop on the last screen to talk about a database.
    expect(planted).toHaveLength(1);
    expect(planted[0]?.spaces[0]?.plantings.map((planting) => planting.crop_slug)).toStrictEqual([
      PLANTED,
    ]);
    expect(screen.getByTestId(PHASE)).not.toHaveTextContent('failed');
  });

  it('sends the cell this handset measured, and not the one the season carries', async () => {
    postGarden.mockResolvedValue({ error: null });

    await finishTheGarden(true);

    expect(readMeasuredCell).toHaveBeenCalledWith(CARRIED.climate.cell_key);
    const [garden] = postGarden.mock.calls[0] ?? [];
    expect(garden?.climate_cell.source_note).toBe(PLACE.climate.source_note);
  });

  it('sends no garden at all where this handset kept no measurement', async () => {
    postGarden.mockResolvedValue({ error: null });
    readMeasuredCell.mockResolvedValue(null);

    await finishTheGarden(true);

    // The space is in the gardener's own garden either way. What it must not do
    // is reach the account carrying a cell nothing measured.
    expect(postGarden).not.toHaveBeenCalled();
    expect(screen.getByTestId(PHASE)).not.toHaveTextContent('failed');
  });

  it('joins the place the account holds, where the bed is in the city the garden is in', async () => {
    postGarden.mockResolvedValue({ error: null });
    identities.place = 'location-1';

    await finishTheGarden(true);

    // `add_space` takes no cell, and none is needed: the bed is in the place the
    // account already holds, so one `locations` row still describes the garden.
    expect(postSpace).toHaveBeenCalledTimes(1);
    expect(postGarden).not.toHaveBeenCalled();
  });

  it('writes a place of its own for a bed in the city the gardener has changed to', async () => {
    postGarden.mockResolvedValue({ error: null });
    identities.place = 'location-1';

    // The carried place is the account's city and the garden was planned against
    // another one, which is exactly what a change to the city leaves behind.
    await finishTheGarden(true, 'somewhere.else');

    // `add_space` would file this bed under the old city's climate, because it
    // takes no cell at all. So the bed takes the write that mints a place.
    expect(postSpace).not.toHaveBeenCalled();
    expect(postGarden).toHaveBeenCalledTimes(1);
    const [garden] = postGarden.mock.calls[0] ?? [];
    expect(garden?.climate_cell.cell_key).toBe(PLACE.climate.cell_key);
  });

  it('never asks the database for a garden the device could not hold', async () => {
    postGarden.mockResolvedValue({ error: null });

    await drawProbe();
    // Nothing answered, so there is no garden to write and no call to make.
    await fireEvent.press(screen.getByTestId(FINISH));

    expect(planted).toHaveLength(0);
    expect(postGarden).not.toHaveBeenCalled();
  });
});
