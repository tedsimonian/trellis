import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SEEDED_SEASON, type WireSeededSeason } from './generated/seeded-season';
import { noticeFor } from './notice';
import {
  REPLAN_INVESTMENT,
  SECOND_BED,
  dayAt,
  secondBed,
  seededCrops,
} from './season/season.test-helper';
import { ThemeProvider } from './theme';
import { Pressable } from './ui/pressable';
import { SEASON_KEY } from './device-keys';
import { SeasonProvider, useSeasonStore } from './use-season';

/**
 * The seam between a gardener finishing the six steps and the day telling them
 * what it cost.
 *
 * Every part of this is proved somewhere else: `season/replan.test.ts` proves
 * the rebuild and its count, and `notice.test.ts` proves what the day says about
 * one. What is proved only here is that the two are joined, and that the store
 * folds a rebuild into whatever React holds rather than into the season the
 * render was drawn from. The rebuild is a function of the whole season, so a
 * second change landing in the same tick would otherwise plan against a garden
 * that had already moved on.
 */

/** How the probe is driven, and what the assertions read back. */
const PLANT = 'plant';
const ADD = 'add';
const BOTH = 'both';
const GROWN = 'grown';
const READY = 'ready';

/**
 * The name the one-tick test gives the first bed, which is not what the seeded
 * space carries.
 *
 * It was the bed's purpose until 11 September 2026, and it is a name now because
 * that answer went with the screen that asked it. What the claim needs is any
 * setter that writes onto a space the rebuild beside it also rewrites, and the
 * name is the answer a bed still keeps a door of its own to.
 */
const OTHER_NAME = 'The far bed';

/** The day the second bed is added on, which is one day into the committed season. */
const ADDED_ON = dayAt(1);

/**
 * The day the garden is grown to, which is the first of the committed season.
 *
 * Its radish entered `seedling` a week before that day and its record enters
 * `vegetative` seven days later, so day one is a day that really does move a
 * plant. A day that moved nothing would let the one-tick claim below pass while
 * proving nothing at all.
 */
const GROWN_ON = dayAt(0);

/** The planting that moves on that day, and where it starts. */
const GROWING = 'planting-radish-first';

/** A plan under a real weekly band, which is the only kind a rebuild can move work in. */
const CAPPED: WireSeededSeason = { ...SEEDED_SEASON, timeInvestment: REPLAN_INVESTMENT };

/**
 * The theme, fixed rather than resolved.
 *
 * The probe's controls are the app's own `Pressable`, which reads the palette so
 * that it can draw its focus ring. `use-theme` is device storage and the light
 * sensor, and both are proved elsewhere.
 */
vi.mock('./use-theme', () => ({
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

/**
 * A screen that plants a garden, then adds a bed to it.
 *
 * The third control does both a name and a bed in one press, which is the only
 * shape that can catch a setter reading its own render.
 */
function Probe(): React.JSX.Element {
  const store = useSeasonStore();
  const added = {
    space: secondBed(),
    crops: seededCrops(),
    forecast: CAPPED.forecast,
    today: ADDED_ON,
  };
  return (
    <>
      <Text testID={READY}>{store.reading ? 'reading' : 'ready'}</Text>
      <Pressable
        onPress={() => {
          store.plant(CAPPED);
        }}
        testID={PLANT}
      />
      <Pressable
        onPress={() => {
          store.addSpace(added);
        }}
        testID={ADD}
      />
      <Pressable
        onPress={() => {
          store.setSpaceName(SEEDED_SEASON.spaces[0]?.id ?? '', OTHER_NAME);
          store.addSpace(added);
        }}
        testID={BOTH}
      />
      <Pressable
        onPress={() => {
          store.setSpaceName(SEEDED_SEASON.spaces[0]?.id ?? '', OTHER_NAME);
          store.grow(GROWN_ON);
        }}
        testID={GROWN}
      />
    </>
  );
}

/** Where one planting stands in the most recent write. */
function stageWritten(plantingId: string): string | undefined {
  return lastWritten()
    .spaces.flatMap((space) => space.plantings)
    .find((planting) => planting.id === plantingId)?.current_stage_key;
}

/**
 * The season in the most recent write.
 *
 * The key is asserted here rather than in each test: every write in this file is
 * the same store, and one under another key would be a different defect.
 *
 * @returns What was written.
 */
function lastWritten(): WireSeededSeason {
  const call = storage.setItem.mock.calls.at(-1);
  expect(call?.[0]).toBe(SEASON_KEY);
  return JSON.parse(String(call?.[1])) as WireSeededSeason;
}

/** Mounts the probe under the real store and waits for the device to answer. */
async function open(): Promise<void> {
  await render(
    <ThemeProvider>
      <SeasonProvider>
        <Probe />
      </SeasonProvider>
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

describe('the gardener adding a second space', () => {
  it('stores a garden replanned around it, and what that moved', async () => {
    await open();
    await fireEvent.press(screen.getByTestId(PLANT));
    await fireEvent.press(screen.getByTestId(ADD));

    await waitFor(() => {
      expect(lastWritten().spaces.map((space) => space.id)).toContain(SECOND_BED);
    });
    expect(lastWritten().replan?.saidOn).toBeNull();
    expect(lastWritten().replan?.movedJobs).toBeGreaterThan(0);
  });

  it('gives the day something to say about it, whichever day it is next opened', async () => {
    await open();
    await fireEvent.press(screen.getByTestId(PLANT));
    await fireEvent.press(screen.getByTestId(ADD));

    await waitFor(() => {
      expect(lastWritten().replan).not.toBeNull();
    });

    // The whole point of the seam. The captain accepted that adding a space can
    // move work already promised, on the condition that the gardener is told
    // rather than having their plan quietly rewritten, and this is the sentence
    // that tells them.
    // The morning after, because a gardener who adds a space in the evening is
    // sent back to the Garden tab and usually does not open the day again
    // before midnight. That is most of them, and the line is theirs too.
    const nextMorning = dayAt(2);
    expect(
      noticeFor({
        today: nextMorning,
        lastKnown: nextMorning,
        reachability: 'reachable',
        refusedJob: null,
        saveFailed: false,
        replan: lastWritten().replan,
        away: null,
        offer: null,
        comingBack: null,
      }),
    ).toStrictEqual({
      kind: 'replanned',
      movedJobs: lastWritten().replan?.movedJobs,
      // The noun the sentence takes, which is a counted slot as of
      // 17 August 2026 so that one plant and one space read the same line.
      added: { noun: 'space', count: 1 },
    });
  });

  it('keeps a name answered in the same tick as the space', async () => {
    await open();
    await fireEvent.press(screen.getByTestId(PLANT));
    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(lastWritten().spaces).toHaveLength(SEEDED_SEASON.spaces.length + 1);
    });

    // Both changes, from one press. Building the rebuild out of the season this
    // render was drawn with would have thrown the name away, and building the
    // name out of it would have thrown the bed away.
    expect(lastWritten().spaces[0]?.name).toBe(OTHER_NAME);
    expect(lastWritten().spaces.at(-1)?.id).toBe(SECOND_BED);
  });
});

describe('the days passing under a garden', () => {
  it('keeps a plant grown in the same tick as an answer', async () => {
    await open();
    await fireEvent.press(screen.getByTestId(PLANT));
    await fireEvent.press(screen.getByTestId(GROWN));

    await waitFor(() => {
      expect(stageWritten(GROWING)).toBe('vegetative');
    });

    // Both changes, from one press, which is the only shape that can catch a
    // setter built out of the render it was drawn in. The seeded artefact stands
    // this planting at `seedling`, so the stage above is the day's work and not
    // the fixture's.
    expect(lastWritten().spaces[0]?.name).toBe(OTHER_NAME);
    expect(
      SEEDED_SEASON.spaces
        .flatMap((space) => space.plantings)
        .find((planting) => planting.id === GROWING)?.current_stage_key,
    ).toBe('seedling');
  });

  it('leaves the plan exactly as the engine built it', async () => {
    await open();
    await fireEvent.press(screen.getByTestId(PLANT));
    await fireEvent.press(screen.getByTestId(GROWN));

    await waitFor(() => {
      expect(stageWritten(GROWING)).toBe('vegetative');
    });

    // A plant growing is not a rebuild. `replaySeason` already walked the spine
    // as it made this plan, so the work the later stage asks for is on the day
    // the gardener opens and there is nothing here to re-plan.
    expect(lastWritten().days).toStrictEqual(CAPPED.days);
  });
});
