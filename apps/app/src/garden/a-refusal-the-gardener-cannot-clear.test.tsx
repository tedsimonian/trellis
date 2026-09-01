import { render, screen } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { GardenOutOfReachScreen } from '../screens/garden-out-of-reach-screen';
import { ThemeProvider } from '../theme';

import { TRY_YOUR_GARDEN_AGAIN } from './copy';
import { readFailureCaseOf, type GardenReadCase } from './read-failure';
import { restoreGarden, type GardenReadSteps, type ReadAnswer } from './restore';

/**
 * The whole of the 1 September 2026 defect, driven end to end.
 *
 * Every other test on this road holds one link of it: `restore.ts` decides the
 * fault, `read-failure.ts` turns the fault into a case, and the screen draws
 * what the case says. Each of those can be right on its own while the chain is
 * wrong, and it was: the database refused the read under its own policy, the
 * refusal was classified as a request that never arrived, and the gardener was
 * shown the sentence about being back in range over a control that re-ran the
 * same read against the same refusal for as long as they were willing to press
 * it.
 *
 * So this walks the whole chain over one reply at a time, and it asserts the one
 * thing a gardener could actually see: the count of controls on the rendered
 * screen. A case name proves nothing here, because the case name was never what
 * was drawn.
 *
 * **The whole partition is enumerated here rather than the interesting row of
 * it**, because a boundary settled one reply at a time is a boundary that moves
 * every time somebody finds another reply. It moved three times before it was
 * inverted: the control is the rule now, and only a named refusal takes it away.
 * Every shape a read can answer with is a row of `PARTITION` below, the last of
 * them being a shape nobody has modelled, and each row states what a gardener is
 * left holding.
 *
 * Each row is a test of its own rather than a loop inside one, because `screen`
 * is one shared handle: unmounting by hand mid-test leaves it pointing at a tree
 * nothing renders into again, and every test after it then reads an empty screen
 * and passes whatever it was asserting about an absence.
 */

/** The palette the screen is drawn in. Nothing here depends on which. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, stated rather than resolved, so no sensor and no device storage is
 * reached for. `theme.test.tsx` is where the theme itself is proved.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

afterEach(() => {
  vi.restoreAllMocks();
});

/** The instant the read is made at. Nothing here depends on which. */
const NOW = new Date('2027-04-15T12:00:00.000Z');

/**
 * What a grant or a policy that will not let this gardener read the table
 * answers with.
 *
 * Postgres raises `42501 insufficient_privilege` and PostgREST answers it at
 * 403. It is a reply the database itself wrote, and every field of it is on the
 * wire rather than chosen here.
 */
const REFUSED_BY_A_POLICY: ReadAnswer = {
  data: null,
  error: { message: 'permission denied for table garden_spaces', code: '42501' },
  status: 403,
};

/** Said by any read this reply should have stopped before. */
const SHOULD_NOT_HAVE_BEEN_ASKED = 'the read went on after the first one answered';

/**
 * The reads, where the first answers and none of the rest may be made.
 *
 * The others throw rather than answering, so a read that somehow carried on
 * fails here as itself rather than as whatever the next read made of it.
 *
 * @param reply - What the first read comes back with.
 * @returns The steps.
 */
function readsAnswering(reply: ReadAnswer): GardenReadSteps {
  const tooLate = (): never => {
    throw new Error(SHOULD_NOT_HAVE_BEEN_ASKED);
  };
  return {
    readSpaces: () => Promise.resolve(reply),
    readGreenhouses: tooLate,
    readProfile: tooLate,
    readCell: tooLate,
    readForecast: tooLate,
  };
}

/**
 * What the app draws for that reply, having worked it out rather than been told.
 *
 * @param reply - What the read comes back with.
 * @returns The case it reached, so a row can state both halves of what it holds.
 */
async function drawWhatTheReplyReaches(reply: ReadAnswer): Promise<GardenReadCase> {
  const outcome = await restoreGarden(readsAnswering(reply), {
    now: NOW,
    catalogue: CROP_CATALOGUE,
  });
  if (outcome.kind !== 'out-of-reach') throw new Error(`the read answered ${outcome.kind}`);
  const failure = readFailureCaseOf(outcome.fault);
  await render(
    <ThemeProvider>
      <GardenOutOfReachScreen failure={failure} onRetry={() => undefined} />
    </ThemeProvider>,
  );
  return failure;
}

/** One shape a read can answer with, and what the gardener is left holding. */
interface Row {
  /** What it is, in the words the test is named by. */
  readonly named: string;
  /** The reply, every field of it as it arrives on the wire. */
  readonly reply: ReadAnswer;
  /** Which of the four it reads as. */
  readonly failure: GardenReadCase;
  /** How many things there are to press. */
  readonly controls: number;
}

/**
 * Every shape: a reply either carries no error, or is one this client wrote for
 * itself, or is one the database wrote, and the last of those splits on whether
 * `restore.ts` names a refusal in it.
 *
 * The two that lose the control are the first two rows, and they are the whole
 * of the named list. The 404 under them is what the third round of this boundary
 * ran into: `PGRST205` is a schema cache that has not caught up with a
 * migration and it arrives on the status a table that is genuinely absent
 * arrives on, so a rule read off the status could not keep them apart.
 *
 * The last row is the one that is not an observation. A reply nobody has
 * modelled is not known to be unclearable, so it takes the case that leaves the
 * gardener a way forward rather than the one that shuts them out. See
 * `faultOfAnsweredRead` in `restore.ts`.
 */
const PARTITION: readonly Row[] = [
  {
    named: 'a grant or a policy that will not let this gardener read the table',
    reply: REFUSED_BY_A_POLICY,
    failure: 'disagrees',
    controls: 0,
  },
  {
    named: 'a request PostgREST will not take at all',
    reply: {
      data: null,
      error: {
        message: 'unexpected "n" expecting "not" or operator (eq, gt, ...)',
        code: 'PGRST100',
      },
      status: 400,
    },
    failure: 'disagrees',
    controls: 0,
  },
  {
    named: 'a table the schema cache has not caught up with',
    reply: {
      data: null,
      error: {
        message: "Could not find the table 'public.garden_spaces' in the schema cache",
        code: 'PGRST205',
      },
      status: 404,
    },
    failure: 'not_yet',
    controls: 1,
  },
  {
    named: 'a schema cache that has not loaded yet',
    reply: {
      data: null,
      error: { message: 'Could not query the database for the schema cache', code: 'PGRST002' },
      status: 503,
    },
    failure: 'not_yet',
    controls: 1,
  },
  {
    named: 'a pooler with no connection to hand over',
    reply: {
      data: null,
      error: { message: 'Timed out acquiring connection from connection pool', code: 'PGRST003' },
      status: 503,
    },
    failure: 'not_yet',
    controls: 1,
  },
  {
    named: 'a session the database would not take',
    reply: {
      data: null,
      error: { message: 'JWSError JWSInvalidSignature', code: 'PGRST301' },
      status: 401,
    },
    failure: 'not_yet',
    controls: 1,
  },
  {
    named: 'a request that reached no database at all',
    reply: { data: null, error: { message: 'Network request failed', code: '' }, status: 0 },
    failure: 'unreachable',
    controls: 1,
  },
  {
    named: 'a status nobody here has modelled',
    reply: {
      data: null,
      error: { message: 'the far end said something new', code: 'PGRSTXXX' },
      status: 418,
    },
    failure: 'not_yet',
    controls: 1,
  },
];

describe('what a read that answered leaves the gardener holding', () => {
  for (const row of PARTITION) {
    it(`leaves ${row.named} on the ${row.failure} case, with ${row.controls} to press`, async () => {
      // Counted off the rendered tree rather than read off a table, because a
      // table that is right about a control the screen draws anyway is exactly
      // the shape of this defect.
      expect(await drawWhatTheReplyReaches(row.reply)).toBe(row.failure);

      expect(screen.queryAllByRole('button')).toHaveLength(row.controls);
    });
  }
});

describe('a read the database refused under its own policy', () => {
  it('leaves the gardener nothing at all to press', async () => {
    // The acceptance claim, said about the one reply the captain actually met.
    await drawWhatTheReplyReaches(REFUSED_BY_A_POLICY);

    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByText(TRY_YOUR_GARDEN_AGAIN)).toBeNull();
  });

  it('never tells the gardener it is about where they are standing', async () => {
    // The other half of the same sentence. The phone had signed in against that
    // same server seconds earlier, so there was no range to come back into.
    await drawWhatTheReplyReaches(REFUSED_BY_A_POLICY);

    expect(screen.queryByText(/back in range/u)).toBeNull();
  });
});

describe('a read the database answered before it was ready', () => {
  it('never tells the gardener that either, though it does leave them a control', async () => {
    // The one the second round got wrong in the other direction. Trouble at our
    // end that passes has to keep the press without borrowing the sentence that
    // blames the gardener's own location for it.
    await drawWhatTheReplyReaches({
      data: null,
      error: { message: 'Could not query the database for the schema cache', code: 'PGRST002' },
      status: 503,
    });

    expect(screen.queryAllByRole('button')).toHaveLength(1);
    expect(screen.queryByText(/back in range/u)).toBeNull();
  });
});
