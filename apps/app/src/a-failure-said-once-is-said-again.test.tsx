import { act, render, screen, userEvent } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BuildIdentity } from './build-identity';
import type { SignInOutcome } from './google-auth';
import { lingerFor } from './message/dismiss';
import { holdEveryAnimation, type HeldAnimation } from './motion.test-helper';
import { AccountScreen } from './screens/account-screen';
import { SignInScreen } from './screens/sign-in-screen';
import { CONTINUE_WITH_GOOGLE, COULD_NOT_SIGN_YOU_IN } from './sign-in/copy';
import { STILL_SIGNED_IN, type SignOutOutcome } from './sign-out';
import { ThemeProvider } from './theme';
import { COULD_NOT_SIGN_YOU_OUT, SIGN_OUT } from './you/copy';

/**
 * A failure the gardener met once and met again is said both times.
 *
 * A message goes away now, which is what the captain asked for on 11 September
 * 2026, and going away is the whole of what makes this reachable: the shell is
 * drawn from state the screen is holding, and a screen whose second attempt
 * fails in exactly the words the first one did sets that state to the value it
 * already has. React bails out of a render that changes nothing, so the shell it
 * already let go of is the shell the second failure is handed, and the gardener
 * presses, nothing happens, and nothing says why.
 *
 * Two screens rather than one, because what is being guarded is a rule about
 * every failure this product says rather than a property of either screen: both
 * hold their reason in state of their own, both leave it standing while the next
 * attempt runs, and both can fail twice in identical words.
 *
 * Each case presses, lets the message stand the whole of its own time, lets it
 * leave, and then presses again. Nothing is stubbed between the screen and the
 * card: the linger is the real one `lingerFor` states and the departure is the
 * real animation, held so this can decide when it ends.
 */

/** The palette both screens are drawn in. Fixed rather than resolved off a sensor. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw a screen at all.
 */
vi.mock('./use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** The platform's own reason, which is what both screens say under their heading. */
const REASON = STILL_SIGNED_IN;

/** Which build is drawing the Account screen. Nothing here reads it. */
const A_BUILD: BuildIdentity = { version: '0.1.0', versionCode: null, commit: null };

beforeEach(() => {
  vi.useFakeTimers();
  // The Account screen writes its reason to the log on one of its branches, and
  // a log line is not what this file is measuring.
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/**
 * The gardener, pressing on this file's own clock.
 *
 * A press waits on a `setTimeout` between its parts, so the default instance
 * never resolves while the clock is frozen.
 */
function gardener(): ReturnType<typeof userEvent.setup> {
  return userEvent.setup({
    advanceTimers: (delay: number) => {
      vi.advanceTimersByTime(delay);
    },
  });
}

/**
 * Lets the message stand its whole time and then leave.
 *
 * The animations are finished rather than waited on, because under this runner
 * `Animated` is a mock and a held one ends when it is told to. Every one of them
 * is finished rather than the two a leaving message starts: a message that never
 * began to leave has started none, and the honest report of that is the words
 * still being on the screen afterwards.
 *
 * @param held - Every animation started so far.
 * @param heading - The heading the message stands for, which is half its time.
 */
async function letTheMessageGo(
  held: readonly HeldAnimation[],
  heading: string,
): Promise<void> {
  await act(async () => {
    vi.advanceTimersByTime(lingerFor(heading, REASON));
    await Promise.resolve();
  });
  await act(async () => {
    for (const part of held) part.finish();
    await Promise.resolve();
  });
}

describe('the sign-in screen', () => {
  /** A sign-in that fails the same way every time it is asked. */
  function alwaysRefused(): Promise<SignInOutcome> {
    return Promise.resolve<SignInOutcome>({ kind: 'failed', message: REASON });
  }

  it('says a second identical failure, once the first has gone', async () => {
    const held = holdEveryAnimation();
    await render(
      <ThemeProvider>
        <SignInScreen onSignIn={alwaysRefused} returning={false} />
      </ThemeProvider>,
    );
    const user = gardener();
    const control = (): ReturnType<typeof screen.getByRole> =>
      screen.getByRole('button', { name: CONTINUE_WITH_GOOGLE });

    await user.press(control());
    expect(screen.getByText(COULD_NOT_SIGN_YOU_IN)).toBeTruthy();
    expect(screen.getByText(REASON)).toBeTruthy();

    await letTheMessageGo(held, COULD_NOT_SIGN_YOU_IN);
    expect(screen.queryByText(COULD_NOT_SIGN_YOU_IN)).toBeNull();

    await user.press(control());
    expect(screen.getByText(COULD_NOT_SIGN_YOU_IN)).toBeTruthy();
    expect(screen.getByText(REASON)).toBeTruthy();
  });
});

describe('the Account screen', () => {
  /** A sign-out that fails the same way every time it is asked. */
  function alwaysRefused(): Promise<SignOutOutcome> {
    return Promise.resolve<SignOutOutcome>({ kind: 'failed', message: REASON });
  }

  it('says a second identical failure, once the first has gone', async () => {
    const held = holdEveryAnimation();
    await render(
      <ThemeProvider>
        <AccountScreen
          build={A_BUILD}
          email="gardener@example.com"
          onBack={() => undefined}
          onDeleteAccount={() => undefined}
          onSignOut={alwaysRefused}
        />
      </ThemeProvider>,
    );
    const user = gardener();
    const control = (): ReturnType<typeof screen.getByRole> =>
      screen.getByRole('button', { name: SIGN_OUT });

    await user.press(control());
    expect(screen.getByText(COULD_NOT_SIGN_YOU_OUT)).toBeTruthy();
    expect(screen.getByText(REASON)).toBeTruthy();

    await letTheMessageGo(held, COULD_NOT_SIGN_YOU_OUT);
    expect(screen.queryByText(COULD_NOT_SIGN_YOU_OUT)).toBeNull();

    await user.press(control());
    expect(screen.getByText(COULD_NOT_SIGN_YOU_OUT)).toBeTruthy();
    expect(screen.getByText(REASON)).toBeTruthy();
  });
});
