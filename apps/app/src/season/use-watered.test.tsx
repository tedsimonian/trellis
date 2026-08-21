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
import { useWateredPlants } from './use-watered';

/**
 * Pressing Done on a watering job, and the same card not arriving tomorrow.
 *
 * The fault this proves, end to end rather than at the rule: both watering rules
 * hold their next card back on `planting.last_watered_on`, and none of the five
 * bridges the app mounted wrote it, so the field was `undefined` for the life of
 * the app and neither hold could ever fire. A bush bean whose record asks for
 * water every three days was asked on four consecutive mornings and answered all
 * four.
 *
 * It mounts real components because that is the only shape the claim has. The
 * seam is an effect over two providers and a write to the device, and no pure
 * module can hold a provider tree. `season/watered.test.ts` is the rule on its
 * own, over a whole season.
 */

/** How the probe is driven, and what the assertions read back. */
const PLANT = 'plant';
const ANSWER = 'answer';
const READY = 'ready';

/** The committed season, which already offers the watering job many times over. */
const SEASON: WireSeededSeason = SEEDED_SEASON;

/** The watering job it offers, and the plant it is dated against. */
const JOB = firstJobOf(SEASON, 'water.outdoor');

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

/** A screen that plants a garden, then answers its watering job the way the day does. */
function Probe(): React.JSX.Element {
  useWateredPlants();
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

/**
 * Every morning a plan offers one plant a watering card.
 *
 * Matched on the family and the plant rather than on a candidate identity, which
 * is what `daysOffering` matches on: a rebuild generates a fresh candidate for
 * every morning it plans, so the identity the gardener answered exists only in
 * the plan they answered it out of.
 */
function daysWatering(wire: WireSeededSeason, plantingId: string): readonly string[] {
  return wire.days
    .filter((day) =>
      day.released.some((one) => one.family === 'water.outdoor' && one.planting_id === plantingId),
    )
    .map((day) => day.date);
}

/** What the stored garden says about the last time one plant was watered. */
function wateredOn(wire: WireSeededSeason, plantingId: string): string | undefined {
  return wire.spaces.flatMap((space) => space.plantings).find((held) => held.id === plantingId)
    ?.last_watered_on;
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

/** Plants the garden and answers the watering job, then waits for the record. */
async function answerIt(): Promise<void> {
  await open();
  await fireEvent.press(screen.getByTestId(PLANT));
  await fireEvent.press(screen.getByTestId(ANSWER));
  await waitFor(() => {
    expect(wateredOn(lastSeason(), JOB.planting_id ?? '')).toBe(TODAY);
  });
}

beforeEach(() => {
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.getItem.mockResolvedValue(null);
  storage.setItem.mockResolvedValue(undefined);
});

describe('the gardener answering a watering job Done', () => {
  it('was offered that job on many mornings before anything recorded it', () => {
    // The defect itself, stated as the baseline every claim below is against. A
    // single morning would make all of them vacuous.
    expect(daysOffering(SEASON, JOB.id).length).toBeGreaterThan(1);
  });

  it('writes the day the engine reads, and stores it there', async () => {
    await answerIt();
    expect(wateredOn(lastSeason(), JOB.planting_id ?? '')).toBe(TODAY);
  });

  it('does not offer that plant the same job again the next morning', async () => {
    await answerIt();
    const offered = daysWatering(lastSeason(), JOB.planting_id ?? '');
    // Tomorrow is gone. How long after that the card comes back is the crop
    // record's own cadence and not this test's business; what the gardener must
    // never see is the card back the day after they answered it.
    expect(offered).not.toContain(dayAt(1));
  });

  it('still offers it once the record says the plant wants water again', async () => {
    // The half that matters most: a fix that silenced the family would be worse
    // than the defect. The committed season reaches far enough past today for
    // the cadence to come round again.
    await answerIt();
    expect(daysWatering(lastSeason(), JOB.planting_id ?? '').length).toBeGreaterThan(0);
  });

  it('says nothing about the plant beside the one that got the water', async () => {
    await answerIt();
    const others = lastSeason()
      .spaces.flatMap((space) => space.plantings)
      .filter((planting) => planting.id !== JOB.planting_id);
    expect(others.length).toBeGreaterThan(0);
    // The seeded fixture opens with a day on each plant, so the claim is that
    // none of them moved to the day this answer was about.
    expect(others.map((planting) => planting.last_watered_on)).not.toContain(TODAY);
  });

  it('writes once, however many times the same answer is given', async () => {
    await answerIt();
    const once = lastSeason();

    await fireEvent.press(screen.getByTestId(ANSWER));
    await waitFor(() => {
      expect(storage.setItem).toHaveBeenCalled();
    });

    expect(lastSeason()).toStrictEqual(once);
  });
});
