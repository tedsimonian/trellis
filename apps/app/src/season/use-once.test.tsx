import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SEASON_KEY } from '../device-keys';
import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';
import { RecordProvider, useRecord } from '../record/provider';
import { ThemeProvider } from '../theme';
import { Pressable } from '../ui/pressable';
import { SeasonProvider, useSeasonStore } from '../use-season';
import { dayAt, daysOffering, firstJobOf } from './season.test-helper';
import { useSettledJobs } from './use-once';

/**
 * Pressing Done on a staking job, and the job not coming back next week.
 *
 * The fault this proves, end to end rather than at the rule: a stake goes in
 * once, `ruleSupport` fires on the plant's stage, and nothing the gardener could
 * do moved the stage. So the card was re-released every seven days for the rest
 * of the season and the gardener answered every one of them. The committed
 * season carries eight of them for its cherry tomato, over eight weeks; the
 * whole 245 day recording carries twenty-two, which `season/once.test.ts`
 * counts.
 *
 * It mounts real components because that is the only shape the claim has. The
 * seam is an effect over two providers and a write to the device, and no pure
 * module can hold a provider tree. `season/once.test.ts` is the rule on its own.
 */

/** How the probe is driven, and what the assertions read back. */
const PLANT = 'plant';
const ANSWER = 'answer';
const READY = 'ready';

/** The committed season, which already offers the staking job many times over. */
const SEASON: WireSeededSeason = SEEDED_SEASON;

/** The staking job it offers, and the plant it is dated against. */
const JOB = firstJobOf(SEASON, 'support');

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

/** A screen that plants a garden, then answers its staking job the way the day does. */
function Probe(): React.JSX.Element {
  useSettledJobs();
  const store = useSeasonStore();
  const record = useRecord();
  return (
    <>
      <Text testID={READY}>{store.reading ? 'reading' : 'ready'}</Text>
      <Pressable
        onPress={() => {
          store.plant(SEASON);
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

/** What the stored garden says one plant has finished for good. */
function recordsOn(wire: WireSeededSeason, plantingId: string): readonly string[] {
  const planting = wire.spaces
    .flatMap((space) => space.plantings)
    .find((held) => held.id === plantingId);
  return (planting?.jobs_done ?? []).map((row) => row.template_id);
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

/** Plants the garden and answers the staking job, then waits for the record. */
async function answerIt(): Promise<void> {
  await open();
  await fireEvent.press(screen.getByTestId(PLANT));
  await fireEvent.press(screen.getByTestId(ANSWER));
  await waitFor(() => {
    expect(recordsOn(lastSeason(), JOB.planting_id ?? '')).toContain('support.stake');
  });
}

beforeEach(() => {
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.getItem.mockResolvedValue(null);
  storage.setItem.mockResolvedValue(undefined);
});

describe('the gardener answering a staking job Done', () => {
  it('was offered that job on many mornings before anything recorded it', () => {
    // The defect itself, stated as the baseline every claim below is against. A
    // single morning would make all of them vacuous.
    expect(daysOffering(SEASON, JOB.id).length).toBeGreaterThan(1);
  });

  it('writes the record the engine reads, and stores it there', async () => {
    await answerIt();
    expect(recordsOn(lastSeason(), JOB.planting_id ?? '')).toStrictEqual(['support.stake']);
  });

  it('does not offer the job again on any later morning', async () => {
    await answerIt();
    // The whole rebuilt plan, and not merely the day the answer was given on.
    // The plan is rebuilt from today, so every morning it still holds is a
    // morning the job would have come back on.
    expect(daysOffering(lastSeason(), JOB.id)).toStrictEqual([]);
  });

  it('leaves every other job the plan was carrying alone', async () => {
    await answerIt();
    const watering = lastSeason()
      .days.flatMap((day) => day.released)
      .filter((one) => one.family === 'water.outdoor');
    expect(watering.length).toBeGreaterThan(0);
  });

  it('says nothing about the plant beside the one the stake went next to', async () => {
    await answerIt();
    const others = lastSeason()
      .spaces.flatMap((space) => space.plantings)
      .filter((planting) => planting.id !== JOB.planting_id);
    expect(others.length).toBeGreaterThan(0);
    expect(others.flatMap((planting) => planting.jobs_done)).toStrictEqual([]);
  });

  it('records the job once, however many times the answer is given', async () => {
    await answerIt();
    const once = lastSeason();

    await fireEvent.press(screen.getByTestId(ANSWER));
    await waitFor(() => {
      expect(storage.setItem).toHaveBeenCalled();
    });

    expect(lastSeason()).toStrictEqual(once);
  });
});
