import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import { defaultUnitPreferences } from '@trellis/domain';
import { View } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { localMorningOf } from './day/season.test-helper';
import { TRY_YOUR_GARDEN_AGAIN, TRYING_YOUR_GARDEN_AGAIN } from './garden/copy';
import {
  GARDEN_READ_CASES,
  GARDEN_READ_FAULTS,
  readFailureCaseOf,
  retryIsOffered,
  statementForReadFailure,
  type GardenReadCase,
  type GardenReadFault,
} from './garden/read-failure';
import type * as Restore from './garden/restore';
import { useGardenRestore } from './garden/use-restore';
import { USE_MY_LOCATION } from './onboarding/copy';
import {
  GARDEN_OUT_OF_REACH_ID,
  GardenOutOfReachScreen,
} from './screens/garden-out-of-reach-screen';
import { OnboardingScreen } from './screens/onboarding-screen';
import { SignInScreen } from './screens/sign-in-screen';
import { CONTINUE_WITH_GOOGLE } from './sign-in/copy';
import { ThemeProvider } from './theme';
import { WAY_OUT_FOOT_ID } from './ui/way-out';
import { SeasonContextForTests, type SeasonHandle } from './use-season';
import {
  heldByTheApp,
  STANDING_SURFACES,
  wayOutOf,
  type StandingSurface,
  type WayOut,
} from './way-out';
import { SIGN_OUT } from './you/copy';

/**
 * Every surface the app draws in place of the four destinations, and the claim
 * that a gardener standing on one of them always has something to press.
 *
 * **The captain met the other answer on 13 September 2026**: a fresh build, a
 * garden that could not be read, and a screen that said so and offered nothing.
 * No tab bar, because the four destinations are not drawn until there is a
 * garden; no bar over it, because nothing pushed it; and on the case the read
 * reached, no control inside the card either. "There's no way for me to log in.
 * There's no way for me to log out. It just shows me the screen and that is
 * it." The rule he gave with it is a product rule rather than a note about one
 * screen: always allow the gardener to do other actions.
 *
 * **The set is read off `way-out.ts` rather than written here**, so a fourth
 * surface added to that list is a row this file fails to compile without, and
 * the control each row is held to is read off the same table the frame draws
 * from. A row saying a surface carries its own way on is therefore a claim about
 * that screen rather than a way of writing nothing: `the-flow` fails the day
 * the first step of setting up stops drawing a control, exactly as `sign-out`
 * fails the day the frame stops drawing one.
 *
 * **What is drawn for `setting-up` is that one step and no other**, so the row
 * is held where the flow opens rather than along the whole of it. The rest of
 * `DRAWN` in `screens/onboarding-screen.tsx` is outside this sweep, and four
 * routes there draw no foot at all and rely on the controls their own body
 * draws. Widening it to every route would be a guarantee the captain's rule did
 * not ask for, so what is claimed here is the narrower thing.
 *
 * **It reads the rendered tree and never a table.** That is the whole lesson of
 * 2 September 2026 one road over: `read-failure.ts` could say the retry was not
 * offered while the screen went on drawing it, which is the same shape as the
 * have-or-need mark of 2026-08-10 whose table was right and whose card ignored
 * it. So every claim here is counted off what a finger could reach.
 *
 * Each surface is a test of its own rather than a loop inside one, because
 * `screen` is one shared handle: unmounting by hand mid-test leaves it pointing
 * at a tree nothing renders into again, and every test after it then reads an
 * empty screen and passes whatever it was asserting about an absence.
 */

/** The palette every surface here is drawn in. Nothing under test depends on which. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => NO_INSETS,
}));

/**
 * The theme, stated rather than resolved, so no sensor and no device storage is
 * reached for. `theme.test.tsx` is where the theme itself is proved.
 */
vi.mock('./use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** A country, which decides the unit defaults and nothing else here. */
const ANY_COUNTRY = 'GB';

/**
 * The day this is drawn on, built from local parts so nothing here turns on the
 * zone the suite runs in. See `localMorningOf`.
 */
const TODAY = localMorningOf('2026-08-09');

vi.mock('./use-clock', () => ({ useClock: () => TODAY }));

/**
 * A phone whose owner has answered nothing yet, which is where setting up opens.
 *
 * Nothing here is pressed, so none of these is reached; they stand in because
 * the modules that name them are imported by the step that is drawn.
 */
vi.mock('expo-location', () => ({
  Accuracy: { Low: 1 },
  requestForegroundPermissionsAsync: () => Promise.resolve({ granted: false }),
  getCurrentPositionAsync: () => Promise.reject(new Error('The phone was never asked.')),
  reverseGeocodeAsync: () => Promise.reject(new Error('The phone was never asked.')),
}));

vi.mock('./onboarding/geocode', () => ({
  searchPlaces: () => Promise.resolve([]),
  placeFromDevice: () => Promise.reject(new Error('The phone was never asked.')),
}));

/**
 * The database the finished garden is written to, which holds the Supabase
 * client and reads its address out of a manifest a test runner has none of.
 * Nothing here finishes a garden.
 */
vi.mock('./onboarding/post-garden', () => ({
  postGarden: () => Promise.resolve({ error: null }),
}));

/**
 * The four reads and the sky, replaced whole, for the same reason
 * `garden/use-restore.test.tsx` replaces them: the real module reaches the
 * Supabase client, which reads its address out of the build's own manifest and
 * pulls in a polyfill only Metro can load, so a tree that imports it cannot be
 * rendered here. Nothing below is about what is read.
 */
vi.mock('./garden/read-garden', () => ({ gardenReadSteps: {} }));

/** What the read answered, named per test rather than arrived at. */
const read = vi.hoisted(() => ({ outcome: vi.fn() }));

vi.mock('./garden/restore', async (importOriginal) => {
  const real = await importOriginal<typeof Restore>();
  return { ...real, restoreGarden: () => Promise.resolve(read.outcome()) };
});

/**
 * A store holding no season, which is the state setting up is drawn in.
 *
 * Every writer answers with nothing, because nothing on any of these surfaces is
 * pressed: what is under test is what a finger could reach rather than what
 * reaching it would do.
 */
function emptyStore(): SeasonHandle {
  const nothing = (): undefined => undefined;
  return {
    season: null,
    reading: false,
    saveFailed: false,
    plant: nothing,
    setSpaceName: nothing,
    setContainerLabel: nothing,
    rest: nothing,
    restContainer: nothing,
    restWhileAway: nothing,
    sayRestOffered: nothing,
    sayStillTending: nothing,
    setSun: nothing,
    setFitting: nothing,
    setContainerSize: nothing,
    setContainerCount: nothing,
    setContainerFilled: nothing,
    addContainer: nothing,
    movePlanting: nothing,
    setCount: nothing,
    addPlanting: nothing,
    sow: nothing,
    stock: nothing,
    setSupplyMark: nothing,
    observe: nothing,
    work: nothing,
    settle: nothing,
    pick: nothing,
    water: nothing,
    shade: nothing,
    grow: nothing,
    addSpace: nothing,
    refreshForecast: nothing,
    remove: nothing,
    sayPlanMoved: nothing,
  };
}

/** One surface, drawn the way the app draws it. */
interface Standing {
  /** What it is, in the words the test is named by. */
  readonly what: string;
  /** Draws it. */
  readonly draw: () => React.JSX.Element;
}

/**
 * Which control the way out named in `way-out.ts` is, in the words on it.
 *
 * A `Record` over the ways out rather than a lookup per surface, so a fourth way
 * out is a row here and a compile failure rather than a claim nothing checks.
 */
const CONTROL_BY_WAY_OUT: Readonly<Record<WayOut, string>> = {
  'sign-in': CONTINUE_WITH_GOOGLE,
  // The first step of setting up offers two ways on and this is the first of
  // them. Either would do; what the row claims is that the flow draws one.
  'the-flow': USE_MY_LOCATION,
  'sign-out': SIGN_OUT,
};

/**
 * Every drawing of every surface.
 *
 * A `Record` over the list rather than an array, so a surface added to
 * `way-out.ts` cannot reach the app without a drawing here. The garden that
 * could not be read is four drawings, because the case decides what is inside
 * the card and the claim is about every one of them.
 */
const DRAWN: Readonly<Record<StandingSurface, readonly Standing[]>> = {
  'signing-in': [
    {
      what: 'a first run',
      draw: () => (
        <SignInScreen onSignIn={() => Promise.resolve({ kind: 'cancelled' })} returning={false} />
      ),
    },
  ],
  'setting-up': [
    {
      what: 'the first question',
      draw: () => (
        <SeasonContextForTests.Provider value={emptyStore()}>
          <OnboardingScreen units={UNITS} />
        </SeasonContextForTests.Provider>
      ),
    },
  ],
  'garden-out-of-reach': GARDEN_READ_CASES.map((failure) => ({
    what: `a read that ${failure}`,
    draw: () => (
      <GardenOutOfReachScreen
        failure={failure}
        onRetry={() => undefined}
        onSignOut={() => Promise.resolve({ kind: 'signed-out', note: null })}
      />
    ),
  })),
};

/** The gardener's own units, which nothing on the first question states. */
const UNITS = defaultUnitPreferences(ANY_COUNTRY);

/** What the surface offers a finger. */
function controls(): readonly ReturnType<typeof screen.getByRole>[] {
  return screen.queryAllByRole('button');
}

/**
 * Draws one surface.
 *
 * @param standing - The drawing.
 */
async function drawIt(standing: Standing): Promise<void> {
  await render(<ThemeProvider>{standing.draw()}</ThemeProvider>);
}

describe('a surface the app draws in place of the four destinations', () => {
  for (const surface of STANDING_SURFACES) {
    for (const standing of DRAWN[surface]) {
      it(`leaves a gardener something to press: ${surface}, ${standing.what}`, async () => {
        await drawIt(standing);

        expect(controls().length).toBeGreaterThan(0);
      });

      it(`draws the way out it names: ${surface}, ${standing.what}`, async () => {
        await drawIt(standing);

        const named = CONTROL_BY_WAY_OUT[wayOutOf(surface)];
        expect(screen.getByRole('button', { name: named })).toBeTruthy();
      });

      it(`lets the frame draw the floor only where the table says: ${surface}, ${standing.what}`, async () => {
        // The other half of the same table, and the one a helpful addition
        // would break quietly: signing out is what the frame draws, and a
        // surface whose row says something else must not be given it. There is
        // no session to end on the sign-in screen, so a way out drawn there
        // would be a control that cannot act, which is the fault this whole
        // branch is about wearing the other face.
        await drawIt(standing);

        expect(screen.queryAllByTestId(WAY_OUT_FOOT_ID)).toHaveLength(
          heldByTheApp(surface) ? 1 : 0,
        );
      });
    }
  }

  for (const [index, failure] of GARDEN_READ_CASES.entries()) {
    it(`offers a way out that is not the retry where the read ${failure}`, async () => {
      // The half of 13 September 2026 the retry cannot answer. Three of these
      // four cases carry a control that asks the same read again, and the reply
      // the captain met was one of them: the deployed database was behind the
      // repository's migrations, so every press met the same answer. A way out
      // that always works has to stand beside it, whatever the case.
      const standing = DRAWN['garden-out-of-reach'][index];
      if (standing === undefined) throw new Error(`no drawing for ${failure}`);
      await drawIt(standing);

      expect(screen.getByRole('button', { name: SIGN_OUT })).toBeTruthy();
      expect(screen.queryAllByText(TRY_YOUR_GARDEN_AGAIN)).toHaveLength(
        failure === 'disagrees' ? 0 : 1,
      );
    });
  }
});

/** Where the shared canvas would be found, which is what used to replace the surface. */
const BLANK_CANVAS_ID = 'blank-canvas';

/**
 * The gate `app.tsx` draws the garden behind, over the real hook.
 *
 * **The hook is the real one and the screen is the real one; the gate itself is
 * the one line restated here**, because `Garden` in `app.tsx` is not exported
 * and mounting it would drag the session, the account provider and the Play
 * Services wrapper in behind it. It is written to match that gate exactly: a
 * status other than out-of-reach draws a bare canvas and nothing else, which is
 * what `app.tsx` returns for `reading`. A reader who changes that gate has to
 * change this with it, and the claim below is worth that cost because the defect
 * it holds was never in the screen: drawn on its own the screen never unmounts,
 * so a test of it alone passes with the fault still in place.
 *
 * @returns The surface, or the canvas that stands where it was.
 */
function GardenGate(): React.JSX.Element {
  const garden = useGardenRestore();
  if (garden.status !== 'out-of-reach') return <View testID={BLANK_CANVAS_ID} />;
  return (
    <GardenOutOfReachScreen
      failure={garden.failure}
      onRetry={garden.retry}
      rereading={garden.rereading}
      onSignOut={() => Promise.resolve({ kind: 'signed-out', note: null })}
    />
  );
}

/**
 * A fault the named case is what a gardener is told about.
 *
 * Found through `readFailureCaseOf` rather than written down, so the fold from
 * faults onto cases stays the one definition there is.
 *
 * @param failure - The case to reach.
 * @returns A fault that reads as it.
 */
function faultReadingAs(failure: GardenReadCase): GardenReadFault {
  const fault = GARDEN_READ_FAULTS.find((named) => readFailureCaseOf(named) === failure);
  if (fault === undefined) throw new Error(`no fault reads as ${failure}`);
  return fault;
}

describe('the garden that could not be read, while it is asking again', () => {
  beforeEach(() => {
    read.outcome.mockReset();
    // The hook writes the fault to the log on its way past, which is
    // `garden/use-restore.test.tsx`'s subject and not this one.
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  for (const failure of GARDEN_READ_CASES.filter(retryIsOffered)) {
    it(`keeps the card and the way out while the read it asked for runs: ${failure}`, async () => {
      // The floor this file exists for, taken away by the one control drawn
      // beside it. Pressing the retry bumped the attempt, the hook threw the
      // answer it already had away for `reading`, and the gate drew the shared
      // blank canvas: no card, no way out, nothing to press, for as long as the
      // read took. That is about half a minute at worst and worst on
      // `unreachable`, which is the case a stalled link produces. So the cases
      // that carry the control are all swept rather than one of them.
      read.outcome.mockReturnValue({
        kind: 'out-of-reach',
        fault: faultReadingAs(failure),
        reason: 'whatever refused the read said so in its own words',
      });
      await render(
        <ThemeProvider>
          <SeasonContextForTests.Provider value={emptyStore()}>
            <GardenGate />
          </SeasonContextForTests.Provider>
        </ThemeProvider>,
      );
      await waitFor(() => {
        expect(screen.getByTestId(GARDEN_OUT_OF_REACH_ID)).toBeTruthy();
      });

      // The read that press starts, which never answers: what is claimed is
      // about the render straight after the press rather than about whatever
      // the read comes back with.
      read.outcome.mockReturnValue(new Promise(() => undefined));
      fireEvent.press(screen.getByRole('button', { name: TRY_YOUR_GARDEN_AGAIN }));

      expect(screen.queryAllByTestId(BLANK_CANVAS_ID)).toHaveLength(0);
      expect(screen.getByText(statementForReadFailure(failure).heading)).toBeTruthy();
      expect(screen.getByRole('button', { name: SIGN_OUT })).toBeTruthy();
      // Mid-act rather than shut, which is the design system's rule: the label
      // becomes the verb and the control draws its own mark.
      expect(screen.getByText(TRYING_YOUR_GARDEN_AGAIN)).toBeTruthy();
      expect(screen.queryAllByText(TRY_YOUR_GARDEN_AGAIN)).toHaveLength(0);
    });
  }
});
