import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TRY_YOUR_GARDEN_AGAIN } from '../garden/copy';
import { SIGN_OUT_NOT_ANSWERED, WRITE_TIMEOUT_MS, withinTheWaitBudget } from '../removal/budget';
import type { SignOutOutcome } from '../sign-out';
import {
  GARDEN_READ_CASES,
  retryIsOffered,
  statementForReadFailure,
  type GardenReadCase,
} from '../garden/read-failure';
import { ThemeProvider } from '../theme';
import { SIGN_OUT, SIGNING_YOU_OUT } from '../you/copy';
import type { EndTheSession } from '../ui/way-out';
import { GARDEN_OUT_OF_REACH_ID, GardenOutOfReachScreen } from './garden-out-of-reach-screen';

/**
 * The surface a phone draws when it cannot reach the garden the gardener has,
 * as a mounted screen.
 *
 * Everything the read itself decides is a pure module and is tested as one in
 * `garden/restore.ts` and `garden/comes-back-after-a-reinstall.test.ts`. What is
 * here is the part no pure module can express, and it is one claim: **this
 * screen stands where setting up would, and must never offer it.**
 *
 * A helpful addition later would be a silent reversal of that, and the cost of
 * the reversal is the worst failure this slice has: a gardener with a season of
 * work invited to build a second garden beside it because their phone was on a
 * train. Counting the controls is what makes the reversal fail.
 *
 * **The second claim is that the case with no retry really draws none.** That
 * is the half of 2 September 2026 that a table cannot prove: `read-failure.ts`
 * can say the retry is not offered and the screen can go on drawing it anyway,
 * which is exactly the shape of the defect one screen over on 2026-08-10 where
 * the have-or-need mark's table was right and the component ignored it. So what
 * is on the screen is read off the rendered tree for every case there is.
 *
 * **The third is that there is always a way off it, and it is never the retry.**
 * The captain met this screen on a fresh build on 13 September 2026 and could do
 * nothing at all: "There's no way for me to log in. There's no way for me to log
 * out. It just shows me the screen and that is it." The claims here are stated
 * by name rather than by counting for that reason: the count moved when the way
 * out arrived, and a test that counts would have had to be rewritten again the
 * next time something honest is added. `way-out.ts` is the rule and
 * `a-standing-surface-is-never-a-dead-end.test.tsx` is where it is held for
 * every surface rather than for this one.
 *
 * Each case is a test of its own rather than a loop inside one, because
 * `screen` is one shared handle here: unmounting by hand mid-test leaves it
 * pointing at a tree nothing renders into again, and every test after it then
 * reads an empty screen and passes whatever it was asserting about an absence.
 * A test per case is what the runner's own cleanup is for.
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

/** What the surface offers a finger, which is what the count below is about. */
function controls(): readonly ReturnType<typeof screen.getByRole>[] {
  return screen.queryAllByRole('button');
}

/** What the way out answers, which nothing here presses. */
const SIGNED_OUT = (): Promise<SignOutOutcome> =>
  Promise.resolve({ kind: 'signed-out', note: null });

/** Draws the screen for one case, with a note of whether the read was asked for again. */
async function drawTheScreen(
  failure: GardenReadCase,
  onRetry: () => void = () => undefined,
  onSignOut: EndTheSession = SIGNED_OUT,
): Promise<void> {
  await render(
    <ThemeProvider>
      <GardenOutOfReachScreen failure={failure} onRetry={onRetry} onSignOut={onSignOut} />
    </ThemeProvider>,
  );
}

describe('the garden out of reach screen', () => {
  for (const failure of GARDEN_READ_CASES) {
    const statement = statementForReadFailure(failure);

    it(`says what happened and what is still true where the read ${failure}`, async () => {
      await drawTheScreen(failure);

      expect(screen.getByTestId(GARDEN_OUT_OF_REACH_ID)).toBeTruthy();
      expect(screen.getByText(statement.heading)).toBeTruthy();
      expect(screen.getByText(statement.sentence)).toBeTruthy();
    });

    it(`draws exactly the retry the ${failure} case says it should`, async () => {
      // Read off the same judgement the screen reads, so the two cannot come
      // apart: a table that is right about a control the component draws anyway
      // is the defect this asserts against rather than an improvement on it.
      await drawTheScreen(failure);

      expect(screen.queryAllByText(TRY_YOUR_GARDEN_AGAIN)).toHaveLength(
        retryIsOffered(failure) ? 1 : 0,
      );
    });

    it(`never offers a way to set a garden up where the read ${failure}`, async () => {
      // The claim the whole screen exists for, said about each case in turn.
      // It is made by naming every control rather than by counting them: the
      // way out arrived on 13 September 2026 and a counted claim would have
      // said this screen had gone wrong.
      await drawTheScreen(failure);

      const retries = retryIsOffered(failure) ? 1 : 0;
      // Every control on the screen accounted for by name, and then counted, so
      // a third one nobody named would fail here whatever it said.
      expect(screen.queryAllByRole('button', { name: TRY_YOUR_GARDEN_AGAIN })).toHaveLength(
        retries,
      );
      expect(screen.queryAllByRole('button', { name: SIGN_OUT })).toHaveLength(1);
      expect(controls()).toHaveLength(retries + 1);
    });

    it(`always leaves a way off the screen where the read ${failure}`, async () => {
      // The half the captain met. Three of these four cases carried a control
      // that asks the same read again and the fourth carried nothing at all,
      // and on the reply he actually got the retry met the same answer every
      // time. See `way-out.ts`.
      await drawTheScreen(failure);

      expect(screen.getByRole('button', { name: SIGN_OUT })).toBeTruthy();
    });
  }

  it('offers the retry on a read the gardener can outlast, beside the way out', async () => {
    await drawTheScreen('unreachable');

    expect(controls()).toHaveLength(2);
    expect(screen.getByText(TRY_YOUR_GARDEN_AGAIN)).toBeTruthy();
    expect(screen.getByRole('button', { name: SIGN_OUT })).toBeTruthy();
  });

  it('offers no retry at all on a read that is our fault, and the way out alone', async () => {
    // The half of 2 September 2026 a press could not clear. The control was
    // there, it re-ran the same read against the same refusal, and no number of
    // presses would ever have cleared it. Taking it away was right and leaving
    // the screen with nothing was not, which is 13 September 2026.
    await drawTheScreen('disagrees');

    expect(screen.queryByText(TRY_YOUR_GARDEN_AGAIN)).toBeNull();
    expect(controls()).toHaveLength(1);
    expect(screen.getByRole('button', { name: SIGN_OUT })).toBeTruthy();
  });

  it('asks for the read again when that control is pressed', async () => {
    const asked = vi.fn();
    await drawTheScreen('unreachable', asked);

    await act(async () => {
      await fireEvent.press(screen.getByText(TRY_YOUR_GARDEN_AGAIN));
    });

    expect(asked).toHaveBeenCalledTimes(1);
  });
});

describe('the way out when the sign-out never answers', () => {
  /**
   * The hole a floor can have, and the one thing that stops it being one.
   *
   * `performSignOut` reaches two native calls and neither takes a signal, so a
   * `GoogleSignin.signOut` that wedges never comes back. Anywhere else in the
   * product that is survivable: the Account screen draws a back bar that is not
   * gated on the press, so a gardener can walk away from a stuck control. Here
   * there is no bar and, on the `disagrees` case, nothing else on the screen at
   * all, so a control stuck at *Signing you out* would be exactly the dead end
   * this file was rewritten to close, wearing a working state.
   *
   * What stops it is that the call the app hands over is bounded. `app.tsx`
   * passes `signOutWithinTheBudget`, which is the same export `navigation.tsx`
   * hands the Account screen, so a press that has not answered in
   * `WRITE_TIMEOUT_MS` gives the control back. The bound is a bound and never a
   * cancellation: the sign-out underneath keeps running and may still end the
   * session, and nothing of the gardener's is let go of while the session
   * reaching it is still held. See `removal/budget.ts`.
   *
   * The claim is made here and not only on the Account screen because the cost
   * of the wedge is what differs, and this is where it is a dead end.
   */
  beforeEach(() => {
    vi.useFakeTimers();
    // The budget writes its reason to `apps/app/src/log.ts`, which is
    // `console.warn`. Held rather than read, because what the log says is
    // proved where the log is the subject; what is asserted below is that the
    // same sentence never reaches the glass.
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /**
   * The gardener, pressing on this case's own clock.
   *
   * A press waits on a `setTimeout` between its parts, so the default instance
   * never resolves while the clock is frozen.
   *
   * @returns The gardener.
   */
  function gardener(): ReturnType<typeof userEvent.setup> {
    return userEvent.setup({
      advanceTimers: (delay: number) => {
        vi.advanceTimersByTime(delay);
      },
    });
  }

  /**
   * What the app really hands this screen, with the call underneath wedged.
   *
   * The bound is built the way `google-auth.ts` builds it rather than stubbed,
   * so what is under test is the wrapper this screen is actually given.
   *
   * @returns A bounded sign-out whose native call never answers.
   */
  function neverSettles(): EndTheSession {
    return withinTheWaitBudget(() => new Promise<SignOutOutcome>(() => undefined));
  }

  it('gives the control back once the wait has run out, where it is the only control', async () => {
    await drawTheScreen('disagrees', () => undefined, neverSettles());
    const user = gardener();

    await user.press(screen.getByRole('button', { name: SIGN_OUT }));
    expect(screen.getByRole('button', { name: new RegExp(SIGNING_YOU_OUT, 'u') })).toBeTruthy();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(WRITE_TIMEOUT_MS);
    });

    // Back, and open: the next press is the honest retry rather than a second
    // thing that cannot happen.
    expect(
      screen.getByRole('button', { name: SIGN_OUT }).props['accessibilityState'],
    ).toMatchObject({ busy: false, disabled: false });
    // Nothing failed, so nothing is said, and the budget's own sentence is a
    // maintainer line that may not reach a gardener's surface.
    expect(screen.queryByText(SIGN_OUT_NOT_ANSWERED)).toBeNull();
  });

  it('never gates the retry on the sign-out being in flight', async () => {
    // The three cases that carry a retry keep it through the whole wait, so on
    // those there is something to press this second whatever the platform is
    // doing. It is the fourth that has to wait the budget out, and that is what
    // the case above is about.
    const asked = vi.fn();
    await drawTheScreen('unreachable', asked, neverSettles());
    const user = gardener();

    await user.press(screen.getByRole('button', { name: SIGN_OUT }));
    expect(screen.getByRole('button', { name: new RegExp(SIGNING_YOU_OUT, 'u') })).toBeTruthy();

    await user.press(screen.getByRole('button', { name: TRY_YOUR_GARDEN_AGAIN }));

    expect(asked).toHaveBeenCalledTimes(1);
  });
});
