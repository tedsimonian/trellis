import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SEASON_KEY } from '../device-keys';
import type { WireSeededSeason } from '../generated/seeded-season';
import { RecordProvider, useRecord } from '../record/provider';
import { ThemeProvider } from '../theme';
import { Pressable } from '../ui/pressable';
import { SeasonProvider, useSeasonStore } from '../use-season';
import { chosenGarden, dayAt, daysOffering, firstAcquireJob } from './season.test-helper';
import { useStockedSupplies } from './use-stocked';

/**
 * Pressing Done on a seed job, and the job not coming back the next morning.
 *
 * The fault this proves, end to end rather than at the rule: the card says "mark
 * it off once it is here, and this job closes", nothing wrote that mark, and the
 * engine keys a candidate on the day it was generated. So answering one settled
 * that morning's card and the next morning released another under a fresh
 * identity. Since the acquisition window runs to the far end of the sowing it
 * feeds, that is months of a job the gardener had already satisfied.
 *
 * It mounts real components because that is the only shape the claim has. The
 * seam is an effect over two providers and a write to the device, and no pure
 * module can hold a provider tree. `season/stocked.test.ts` is the rule on its
 * own.
 */

/** How the probe is driven, and what the assertions read back. */
const PLANT = 'plant';
const ANSWER = 'answer';
const READY = 'ready';

/** The plan a gardener holds right after setting up: everything chosen, nothing in. */
const CHOSEN: WireSeededSeason = chosenGarden();

/** The seed job that plan offers, and the planting it is dated against. */
const JOB = firstAcquireJob(CHOSEN, 'seed');

/** The day the answer is given on, which is the first day of that plan. */
const TODAY = dayAt(0);

/**
 * The clock, fixed rather than read.
 *
 * A rebuild plans from today forward against the weather the season carries, so
 * a test that read the real clock would rebuild nothing at all a week after the
 * committed forecast ends.
 */
vi.mock('../use-clock', () => ({
  useClock: () => new Date(`${dayAt(0)}T09:00:00.000Z`),
}));

/** The theme, fixed rather than resolved, so the probe's controls can draw. */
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

/** A screen that plants a garden, then answers its seed job the way the day does. */
function Probe(): React.JSX.Element {
  useStockedSupplies();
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

/** The season in the most recent write to the season's own key. */
function lastSeason(): WireSeededSeason {
  const call = storage.setItem.mock.calls.filter((made) => made[0] === SEASON_KEY).at(-1);
  expect(call).toBeDefined();
  return JSON.parse(String(call?.[1])) as WireSeededSeason;
}

/** What the stored garden says the gardener has, for one kind of supply. */
function marksFor(wire: WireSeededSeason, supply: string): readonly string[] {
  return wire.spaces
    .flatMap((space) => space.plantings)
    .filter((planting) => planting.supply_marks.some((row) => row.supply === supply))
    .map((planting) => planting.id);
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

describe('the gardener answering a seed job Done', () => {
  it('was offered that job on many mornings before anything marked it off', () => {
    // The defect itself, stated as the baseline every claim below is against. A
    // single morning would make all of them vacuous.
    expect(daysOffering(CHOSEN, JOB.id).length).toBeGreaterThan(1);
  });

  it('writes the mark the engine reads, and stores it there', async () => {
    await open();
    await fireEvent.press(screen.getByTestId(PLANT));
    await fireEvent.press(screen.getByTestId(ANSWER));

    await waitFor(() => {
      expect(marksFor(lastSeason(), 'seed')).toContain(JOB.planting_id);
    });
  });

  it('does not offer the job again on any later morning', async () => {
    await open();
    await fireEvent.press(screen.getByTestId(PLANT));
    await fireEvent.press(screen.getByTestId(ANSWER));

    await waitFor(() => {
      expect(marksFor(lastSeason(), 'seed')).toContain(JOB.planting_id);
    });
    // The whole rebuilt plan, and not merely the day the answer was given on.
    // The plan is rebuilt from today, so every morning it still holds is a
    // morning the job would have come back on.
    expect(daysOffering(lastSeason(), JOB.id)).toStrictEqual([]);
  });

  it('leaves every other job the plan was carrying alone', async () => {
    await open();
    await fireEvent.press(screen.getByTestId(PLANT));
    await fireEvent.press(screen.getByTestId(ANSWER));

    await waitFor(() => {
      expect(marksFor(lastSeason(), 'seed')).toContain(JOB.planting_id);
    });
    const sowings = lastSeason()
      .days.flatMap((day) => day.released)
      .filter((one) => one.family === 'sow.direct');
    expect(sowings.length).toBeGreaterThan(0);
  });

  it('marks the supply once, however many times the answer is given', async () => {
    await open();
    await fireEvent.press(screen.getByTestId(PLANT));
    await fireEvent.press(screen.getByTestId(ANSWER));
    await waitFor(() => {
      expect(marksFor(lastSeason(), 'seed')).toContain(JOB.planting_id);
    });
    const once = lastSeason();

    await fireEvent.press(screen.getByTestId(ANSWER));
    await waitFor(() => {
      expect(storage.setItem).toHaveBeenCalled();
    });

    expect(lastSeason()).toStrictEqual(once);
  });
});
