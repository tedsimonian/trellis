import { render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SeasonProvider } from '../use-season';

import {
  GARDEN_NOT_READ,
  GARDEN_READ_FAULTS,
  noteGardenNotRead,
  readFailureCaseOf,
} from './read-failure';
import type { GardenReadFault } from './read-failure';
import type * as Restore from './restore';
import { useGardenRestore } from './use-restore';

/**
 * What a read that did not happen leaves behind, on both sides at once.
 *
 * `restore.ts` decides which of six faults it was and `read-failure.ts` turns
 * that into one of four cases, and both are pure and are proved as pure
 * modules. What is here is the seam between them, which no pure module can
 * express: the hook is the one place the fault becomes a line in the log and a
 * case on the screen, and until 2 September 2026 it was where both were lost.
 * The screen was handed `outcome.kind` and never the fault, so one sentence stood
 * for every one of them; the log was handed the reason and never the fault, so
 * telling them apart meant reading prose written by whatever refused.
 *
 * **Every fault is walked, including the three that keep a retry.** A fault a
 * second press gets past is still a fault worth counting, and a test that walked
 * only the ones with no control would leave the commonest one unproved.
 */

/** The morning the read is made on. Nothing here depends on which. */
const FIRST_MORNING = new Date('2027-04-15T12:00:00.000Z');

/** The next one, for the case that needs a read to be left behind by a fresh one. */
const NEXT_MORNING = new Date('2027-04-16T12:00:00.000Z');

/**
 * The app's one clock, movable rather than fixed.
 *
 * It is a dependency of the read, so moving it is how a test is the phone coming
 * back to the gardener's hand or the day turning over, which are the two things
 * that really re-read it.
 */
const clock = vi.hoisted(() => ({ now: new Date(0) }));

vi.mock('../use-clock', () => ({ useClock: () => clock.now }));

/**
 * The four reads and the sky, replaced whole.
 *
 * The real module reaches the Supabase client, which reads its address out of
 * the build's own manifest and pulls in a polyfill only Metro can load, so a
 * tree that imports it cannot be rendered here at all. Nothing in this file is
 * about what is read: `restore.ts` is handed these and never runs.
 */
vi.mock('./read-garden', () => ({ gardenReadSteps: {} }));

/** What the read answered, named per test rather than arrived at. */
const read = vi.hoisted(() => ({ outcome: vi.fn() }));

vi.mock('./restore', async (importOriginal) => {
  const real = await importOriginal<typeof Restore>();
  return { ...real, restoreGarden: () => Promise.resolve(read.outcome()) };
});

/** Device storage, answering that this handset holds no season of its own. */
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: () => Promise.resolve(null),
    setItem: () => Promise.resolve(undefined),
  },
}));

/** Where the probe writes what the hook told it. */
const STATE = 'state';

/** The state the hook is in, and the case where it is out of reach. */
function Probe(): React.JSX.Element {
  const garden = useGardenRestore();
  return (
    <Text testID={STATE}>{garden.status === 'out-of-reach' ? garden.failure : garden.status}</Text>
  );
}

/** The one line a maintainer is left with, or nothing. */
let written: readonly string[] = [];

beforeEach(() => {
  clock.now = FIRST_MORNING;
  read.outcome.mockReset();
  written = [];
  vi.spyOn(console, 'warn').mockImplementation((...parts: readonly unknown[]) => {
    written = [...written, parts.map(String).join(' ')];
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Mounts the hook against a read that answered with the named fault. */
async function readAnswering(fault: GardenReadFault, reason: string): Promise<void> {
  read.outcome.mockReturnValue({ kind: 'out-of-reach', fault, reason });
  await render(
    <SeasonProvider>
      <Probe />
    </SeasonProvider>,
  );
  await waitFor(() => {
    expect(screen.getByTestId(STATE)).not.toHaveTextContent('reading');
  });
}

/** What the screen would be told to draw. */
function drawn(): string {
  return String(screen.getByTestId(STATE).props['children']);
}

/**
 * What `noteGardenNotRead` itself writes for one fault, read off the same watch.
 *
 * Taken through the spy this file already holds rather than through a second
 * one, so the two lines being compared are read the same way.
 *
 * @param fault - What went wrong.
 * @param reason - Why, in the words of whatever refused it.
 * @returns Whatever was written for it.
 */
function lineForTheFault(fault: GardenReadFault, reason: string): readonly string[] {
  written = [];
  noteGardenNotRead(fault, reason);
  return written;
}

describe('a read that did not happen', () => {
  for (const fault of GARDEN_READ_FAULTS) {
    const reason = `the ${fault} reason, in the words of whatever refused it`;

    it(`writes down why a ${fault} read did not happen`, async () => {
      await readAnswering(fault, reason);

      expect(written).toHaveLength(1);
      expect(written[0]).toContain(GARDEN_NOT_READ);
      expect(written[0]).toContain(reason);
    });

    it(`says a ${fault} read was that fault and not one of the others`, async () => {
      // The seam, which is the half neither pure module can hold. A line
      // carrying the act and the reason is a line a bare
      // `logFailure(GARDEN_NOT_READ, reason)` writes just as well, and that is
      // what the hook wrote until 2 September 2026: every fault, one phrase, and
      // the only way to tell them apart was to read prose written by whatever
      // refused. So the line is compared against the one `noteGardenNotRead`
      // itself writes for the same fault and the same reason, which fails the
      // moment the fault stops being handed over.
      await readAnswering(fault, reason);
      const fromTheHook = written;

      expect(fromTheHook).toStrictEqual(lineForTheFault(fault, reason));
    });

    it(`hands the screen the case a ${fault} read reads as`, async () => {
      await readAnswering(fault, reason);

      expect(drawn()).toBe(readFailureCaseOf(fault));
    });
  }

  it('writes the line down even where the read it belongs to has been left behind', async () => {
    // The line is owed whatever became of the screen, and this is the ordinary
    // morning rather than a rare one: the app's own clock is re-read when the
    // phone comes back to the gardener's hand and when the day turns over, and
    // either one tears down a read still in the air. Guarding on the screen
    // first left that read's fault nowhere at all, and `adb logcat` is the one
    // place this failure is ever visible.
    let answer: (outcome: unknown) => void = () => undefined;
    read.outcome
      .mockReturnValueOnce(
        new Promise((resolve) => {
          answer = resolve;
        }),
      )
      // The read the fresh morning starts, which never answers, so the one line
      // this counts can only have come from the read that was left behind.
      .mockReturnValue(new Promise(() => undefined));
    const tree = await render(
      <SeasonProvider>
        <Probe />
      </SeasonProvider>,
    );
    await waitFor(() => {
      expect(read.outcome).toHaveBeenCalledTimes(1);
    });

    clock.now = NEXT_MORNING;
    await tree.rerender(
      <SeasonProvider>
        <Probe />
      </SeasonProvider>,
    );
    answer({ kind: 'out-of-reach', fault: 'refused', reason: 'permission denied' });

    await waitFor(() => {
      expect(written).toHaveLength(1);
    });
    expect(written[0]).toContain('permission denied');
  });

  it('leaves a gardener with no garden at all in front of setting up', async () => {
    // The one answer that must never be confused with a read that did not
    // happen, and the one that writes nothing down: there is nothing wrong.
    read.outcome.mockReturnValue({ kind: 'no-garden' });
    await render(
      <SeasonProvider>
        <Probe />
      </SeasonProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId(STATE)).toHaveTextContent('settled');
    });
    expect(written).toStrictEqual([]);
  });
});
