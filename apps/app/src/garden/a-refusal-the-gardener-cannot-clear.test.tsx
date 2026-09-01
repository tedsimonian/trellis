import { render, screen } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { GardenOutOfReachScreen } from '../screens/garden-out-of-reach-screen';
import { ThemeProvider } from '../theme';

import { TRY_YOUR_GARDEN_AGAIN } from './copy';
import { readFailureCaseOf } from './read-failure';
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
 * So this walks the whole chain over one reply, and it asserts the one thing a
 * gardener could actually see: the count of controls on the rendered screen.
 * A case name proves nothing here, because the case name was never what was
 * drawn.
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

/** Said by any read this refusal should have stopped before. */
const SHOULD_NOT_HAVE_BEEN_ASKED = 'the read went on after the first one was refused';

/**
 * The reads, where the first is refused and none of the rest may be made.
 *
 * The others throw rather than answering, so a refusal that somehow carried on
 * fails here as itself rather than as whatever the next read made of it.
 */
const REFUSED: GardenReadSteps = {
  readSpaces: () => Promise.resolve(REFUSED_BY_A_POLICY),
  readGreenhouses: () => {
    throw new Error(SHOULD_NOT_HAVE_BEEN_ASKED);
  },
  readProfile: () => {
    throw new Error(SHOULD_NOT_HAVE_BEEN_ASKED);
  },
  readCell: () => {
    throw new Error(SHOULD_NOT_HAVE_BEEN_ASKED);
  },
  readForecast: () => {
    throw new Error(SHOULD_NOT_HAVE_BEEN_ASKED);
  },
};

/**
 * What the app draws for that reply, having worked it out rather than been told.
 *
 * @returns Nothing. The screen is left mounted for the assertions.
 */
async function drawWhatTheRefusalReaches(): Promise<void> {
  const outcome = await restoreGarden(REFUSED, { now: NOW, catalogue: CROP_CATALOGUE });
  if (outcome.kind !== 'out-of-reach') throw new Error(`the read answered ${outcome.kind}`);
  await render(
    <ThemeProvider>
      <GardenOutOfReachScreen
        failure={readFailureCaseOf(outcome.fault)}
        onRetry={() => undefined}
      />
    </ThemeProvider>,
  );
}

describe('a read the database refused under its own policy', () => {
  it('leaves the gardener nothing at all to press', async () => {
    // The acceptance claim. Counted off the rendered tree rather than read off a
    // table, because a table that is right about a control the screen draws
    // anyway is exactly the shape of this defect.
    await drawWhatTheRefusalReaches();

    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByText(TRY_YOUR_GARDEN_AGAIN)).toBeNull();
  });

  it('never tells the gardener it is about where they are standing', async () => {
    // The other half of the same sentence. The phone had signed in against that
    // same server seconds earlier, so there was no range to come back into.
    await drawWhatTheRefusalReaches();

    expect(screen.queryByText(/back in range/u)).toBeNull();
  });
});
