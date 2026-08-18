import type { NewGarden } from '@trellis/db/garden';
import { defaultUnitPreferences } from '@trellis/domain';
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
 * just answered seven screens, on a phone with no signal, must still end up
 * looking at their first day. That is the failure this file exists for, and the
 * only way to see it is to press the control.
 *
 * It is a drawn test and it earns its place on that ground. Everything else
 * about the flow is a pure module with a pure test.
 */

/** The one call to the outside world this test stands in for. */
const postGarden = vi.fn<(garden: NewGarden) => Promise<{ error: { message: string } | null }>>();

vi.mock('./post-garden', () => ({ postGarden: (garden: NewGarden) => postGarden(garden) }));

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
  beside: 'one_side',
  above: 'open_sky',
  aspect: 'south',
  purpose: 'food',
  timeBudget: 'thirty_minutes',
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

/** A flow with every question answered by one press, and a control that ends it. */
function Probe(): React.JSX.Element {
  const flow = useOnboarding({
    units: UNITS,
    kind: 'first-garden',
    carried: null,
    room: ROOM,
  });
  return (
    <>
      <Text testID={PHASE}>{flow.state.phase.kind}</Text>
      <Pressable
        testID={ANSWER}
        onPress={() => {
          flow.answer(ANSWERED);
        }}
      />
      <Pressable testID={FINISH} onPress={flow.finish} />
    </>
  );
}

/** Draws the probe over a store that records what it was handed. */
async function drawProbe(): Promise<void> {
  await render(
    <ThemeProvider>
      <SeasonContextForTests.Provider
        value={{
          season: null,
          reading: false,
          plant: (season) => planted.push(season),
          setPurpose: () => undefined,
          setCount: () => undefined,
          addPlanting: () => undefined,
          addSpace: () => undefined,
          refreshForecast: () => undefined,
          saveFailed: false,
        }}
      >
        <Probe />
      </SeasonContextForTests.Provider>
    </ThemeProvider>,
  );
}

/** Answers everything and presses the control that ends the flow. */
async function finishTheGarden(): Promise<void> {
  await drawProbe();
  await fireEvent.press(screen.getByTestId(ANSWER));
  await fireEvent.press(screen.getByTestId(FINISH));
}

beforeEach(() => {
  planted.length = 0;
  postGarden.mockReset();
});

describe('finishing setting up', () => {
  it('hands the garden to the database once the device holds it', async () => {
    postGarden.mockResolvedValue({ error: null });

    await finishTheGarden();

    expect(planted).toHaveLength(1);
    const [garden] = postGarden.mock.calls[0] ?? [];
    expect(garden?.space.purpose).toBe('food');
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

  it('never asks the database for a garden the device could not hold', async () => {
    postGarden.mockResolvedValue({ error: null });

    await drawProbe();
    // Nothing answered, so there is no garden to write and no call to make.
    await fireEvent.press(screen.getByTestId(FINISH));

    expect(planted).toHaveLength(0);
    expect(postGarden).not.toHaveBeenCalled();
  });
});
