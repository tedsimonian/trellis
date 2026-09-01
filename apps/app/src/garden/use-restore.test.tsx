import { render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SeasonProvider } from '../use-season';

import { GARDEN_NOT_READ, GARDEN_READ_FAULTS, readFailureCaseOf } from './read-failure';
import type { GardenReadFault } from './read-failure';
import type * as Restore from './restore';
import { useGardenRestore } from './use-restore';

/**
 * What a read that did not happen leaves behind, on both sides at once.
 *
 * `restore.ts` decides which of five faults it was and `read-failure.ts` turns
 * that into one of three cases, and both are pure and are proved as pure
 * modules. What is here is the seam between them, which no pure module can
 * express: the hook is the one place the fault becomes a line in the log and a
 * case on the screen, and until 2 September 2026 it was where both were lost.
 * The screen was handed `outcome.kind` and never the fault, so one sentence stood
 * for all five; the log was handed the reason and never the fault, so telling
 * them apart meant reading prose written by whatever refused.
 *
 * **Every fault is walked, including the two that keep a retry.** A fault that
 * clears on its own is still a fault worth counting, and a test that walked only
 * the ones with no control would leave the commonest one unproved.
 */

/** The instant the read is made at. Nothing here depends on which. */
const NOW = new Date('2027-04-15T12:00:00.000Z');

vi.mock('../use-clock', () => ({ useClock: () => NOW }));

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

describe('a read that did not happen', () => {
  for (const fault of GARDEN_READ_FAULTS) {
    const reason = `the ${fault} reason, in the words of whatever refused it`;

    it(`writes down why a ${fault} read did not happen`, async () => {
      await readAnswering(fault, reason);

      expect(written).toHaveLength(1);
      expect(written[0]).toContain(GARDEN_NOT_READ);
      expect(written[0]).toContain(reason);
    });

    it(`hands the screen the case a ${fault} read reads as`, async () => {
      await readAnswering(fault, reason);

      expect(drawn()).toBe(readFailureCaseOf(fault));
    });
  }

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
