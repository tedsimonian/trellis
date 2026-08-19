import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ANSWER_LOG_KEY, SEASON_KEY } from '../device-keys';
import type { WireSeededSeason } from '../generated/seeded-season';
import { RecordProvider, useRecord } from '../record/provider';
import { ThemeProvider } from '../theme';
import { Pressable } from '../ui/pressable';
import { SeasonProvider, useSeasonStore } from '../use-season';
import { chosenGarden, dayAt, firstSowingJob } from './season.test-helper';
import { useSownPlantings } from './use-sown';

/**
 * What the gardener answered reaching the garden they answered it about.
 *
 * Every part of this is proved elsewhere. `season/sown.test.ts` proves the rule
 * and the rebuild it produces; `record/provider.test.tsx` proves the answer log
 * and its write. What is proved only here is that the two stores are joined:
 * the answer is filed in one provider, the garden lives in another, and until
 * 19 August 2026 nothing carried the first to the second, so a gardener could
 * answer every sowing job of their season and the garden would never grow.
 *
 * It mounts real components because that is the only shape the claim has. The
 * seam is an effect over two providers and a write to the device, and no pure
 * module can hold a provider tree.
 */

/** How the probe is driven, and what the assertions read back. */
const PLANT = 'plant';
const ANSWER = 'answer';
const READY = 'ready';

/** The plan a gardener holds right after setting up: everything chosen, nothing in. */
const CHOSEN: WireSeededSeason = chosenGarden();

/** The sowing job that plan offers, and the planting it speaks for. */
const JOB = firstSowingJob(CHOSEN);

/** The day the answer is given on, which is the first day of that plan. */
const TODAY = dayAt(0);

/**
 * The clock, fixed rather than read.
 *
 * A rebuild plans from today forward against the weather the season carries, so
 * a test that read the real clock would rebuild nothing at all a week after the
 * committed forecast ends. The app's own clock is proved in `use-clock.test.tsx`.
 */
vi.mock('../use-clock', () => ({
  useClock: () => new Date(`${dayAt(0)}T09:00:00.000Z`),
}));

/**
 * The theme, fixed rather than resolved.
 *
 * The probe's controls are the app's own `Pressable`, which reads the palette so
 * that it can draw its focus ring. `use-theme` is device storage and the light
 * sensor, and both are proved elsewhere.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Device storage, replaced per test so one test cannot see another's writes. */
const storage = {
  getItem: vi.fn<(key: string) => Promise<string | null>>(),
  setItem: vi.fn<(key: string, value: string) => Promise<void>>(),
};

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: (key: string) => storage.getItem(key),
    setItem: (key: string, value: string) => storage.setItem(key, value),
  },
}));

/** A screen that plants a garden, then answers its sowing job the way the day does. */
function Probe(): React.JSX.Element {
  useSownPlantings();
  const store = useSeasonStore();
  const record = useRecord();
  return (
    <>
      <Text testID={READY}>{store.reading ? 'reading' : 'ready'}</Text>
      <Pressable
        onPress={() => {
          store.plant(CHOSEN);
        }}
        testID={PLANT}
      />
      <Pressable
        onPress={() => {
          record.append({
            answer: 'done',
            taskId: JOB.id,
            effectiveOn: TODAY,
            answeredOn: TODAY,
            source: 'just-now',
          });
        }}
        testID={ANSWER}
      />
    </>
  );
}

/**
 * The season in the most recent write to the season's own key.
 *
 * Both stores write to device storage under this tree, so the key is what tells
 * a season apart from an answer log rather than the order the writes landed in.
 *
 * @returns What was written.
 */
function lastSeason(): WireSeededSeason {
  const call = storage.setItem.mock.calls.filter((made) => made[0] === SEASON_KEY).at(-1);
  expect(call).toBeDefined();
  return JSON.parse(String(call?.[1])) as WireSeededSeason;
}

/** The planting the answered job speaks for, as the last write left it. */
function answeredPlanting() {
  const planting = lastSeason()
    .spaces.flatMap((space) => space.plantings)
    .find((held) => held.id === JOB.planting_id);
  if (planting === undefined) throw new Error('The stored season lost the planting.');
  return planting;
}

/** How many jobs a stored plan holds over the whole season. */
function jobsIn(wire: WireSeededSeason): number {
  return wire.days.reduce((total, day) => total + day.released.length, 0);
}

/** Mounts the probe under both real stores and waits for the device to answer. */
async function open(): Promise<void> {
  await render(
    <ThemeProvider>
      <RecordProvider>
        <SeasonProvider>
          <Probe />
        </SeasonProvider>
      </RecordProvider>
    </ThemeProvider>,
  );
  await waitFor(() => {
    expect(screen.getByTestId(READY)).toHaveTextContent('ready');
  });
}

beforeEach(() => {
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.getItem.mockResolvedValue(null);
  storage.setItem.mockResolvedValue(undefined);
});

describe('the gardener answering a sowing job Done', () => {
  it('puts that planting in the ground, and stores it there', async () => {
    await open();
    await fireEvent.press(screen.getByTestId(PLANT));
    await fireEvent.press(screen.getByTestId(ANSWER));

    await waitFor(() => {
      expect(answeredPlanting().status).toBe('active');
    });
    expect(answeredPlanting().started_on).toBe(TODAY);
    expect(answeredPlanting().stage_entered_on).toBe(TODAY);
  });

  it('rebuilds the plan around the garden that has changed', async () => {
    await open();
    await fireEvent.press(screen.getByTestId(PLANT));
    await fireEvent.press(screen.getByTestId(ANSWER));

    await waitFor(() => {
      expect(jobsIn(lastSeason())).toBeGreaterThan(jobsIn(CHOSEN));
    });
  });

  it('moves the planting once, however many times the answer is given', async () => {
    await open();
    await fireEvent.press(screen.getByTestId(PLANT));
    await fireEvent.press(screen.getByTestId(ANSWER));
    await waitFor(() => {
      expect(answeredPlanting().status).toBe('active');
    });
    const once = lastSeason();

    await fireEvent.press(screen.getByTestId(ANSWER));
    await waitFor(() => {
      expect(storage.setItem.mock.calls.some((made) => made[0] === ANSWER_LOG_KEY)).toBe(true);
    });

    expect(lastSeason()).toStrictEqual(once);
  });

  it('reads an answer given on a phone that was closed before the garden was read', async () => {
    // The gardener answered, the app was closed, and the device holds both. The
    // two stores answer in whatever order they answer in, so the log arriving
    // first must not be the log being dropped.
    storage.getItem.mockImplementation((key) =>
      Promise.resolve(
        key === ANSWER_LOG_KEY
          ? JSON.stringify([
              {
                answer: 'done',
                taskId: JOB.id,
                effectiveOn: TODAY,
                answeredOn: TODAY,
                occurredAt: `${TODAY}T09:00:00.000Z`,
                source: 'just-now',
              },
            ])
          : JSON.stringify(CHOSEN),
      ),
    );

    await open();

    await waitFor(() => {
      expect(answeredPlanting().status).toBe('active');
    });
  });
});
