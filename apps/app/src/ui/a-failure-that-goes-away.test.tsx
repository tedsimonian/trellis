import { act, render, screen } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { lingerFor } from '../message/dismiss';
import { holdEveryAnimation, type HeldAnimation } from '../motion.test-helper';
import { ThemeProvider } from '../theme';
import { ChoiceButton } from './controls';
import { FailureCard, StandingFailure } from './statements';

/**
 * The seam between the rule and the shell, which is the card every failure in
 * this product is drawn with.
 *
 * `message/dismiss.ts` says how long a message stands and which messages take
 * themselves away, and `ui/message.tsx` spends both answers. Each is measured on
 * its own beside this. What neither can see is whether `FailureCard` joins them
 * up: a card that handed the shell a linger it never computed, or handed one to
 * a message carrying the retry, would pass every test in both of those files and
 * every screen test in the app, because no screen test advances a clock.
 *
 * So this draws the real card the way a screen draws it and watches it go. It is
 * the captain's playtest of 11 September 2026 said at the level a gardener meets
 * it: a failure they cannot act on lets go of the screen on its own, and a
 * failure holding the one control that would put it right waits for them.
 */

/** The palette the card is drawn in. Fixed rather than resolved off a sensor. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** What the card says, which is also how it is found once it is on the screen. */
const HEADING = 'I could not save that';
const SENTENCE = 'Your answer is still here, and I will try again when there is signal.';

/** The words on the one control a failure may carry. */
const TRY_AGAIN = 'Try again';

/** The last moment the message is still standing, which is one tick short of its own. */
const ONE_TICK_MS = 1;

/**
 * Long enough that a message which waits to be pushed has plainly not gone by
 * itself: six times the ceiling any message can reach.
 */
const LONG_AFTER_ANY_LINGER_MS = lingerFor(SENTENCE) * 6;

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/**
 * Draws the failure a screen would draw, with or without the one control.
 *
 * @param action - Whether the card carries the retry.
 * @returns The animations it starts, filling as it runs.
 */
async function drawTheFailure(
  action: 'with a retry' | 'with nothing to press',
): Promise<readonly HeldAnimation[]> {
  const held = holdEveryAnimation();
  await render(
    <ThemeProvider>
      <FailureCard heading={HEADING} sentence={SENTENCE}>
        {action === 'with a retry' ? (
          <ChoiceButton label={TRY_AGAIN} onPress={() => undefined} />
        ) : null}
      </FailureCard>
    </ThemeProvider>,
  );
  return held;
}

/**
 * Lets the clock run on, the way a gardener standing still does.
 *
 * @param milliseconds - How long passes.
 */
async function timePasses(milliseconds: number): Promise<void> {
  await act(async () => {
    vi.advanceTimersByTime(milliseconds);
    await Promise.resolve();
  });
}

/**
 * Lets whatever the card started reach its end at once.
 *
 * It finishes every animation there is rather than the two a leaving card
 * starts, deliberately: a card that never began to leave has started none, and
 * the honest report of that is the words still being on the screen afterwards
 * rather than a helper throwing about a missing animation.
 *
 * @param held - Every animation started so far.
 */
async function letItLeave(held: readonly HeldAnimation[]): Promise<void> {
  await act(async () => {
    for (const part of held) part.finish();
    await Promise.resolve();
  });
}

describe('a failure the gardener cannot act on', () => {
  it('is on the screen when it is raised', async () => {
    await drawTheFailure('with nothing to press');
    expect(screen.getByText(HEADING)).toBeTruthy();
    expect(screen.getByText(SENTENCE)).toBeTruthy();
  });

  it('is still there a tick before its own time is up', async () => {
    await drawTheFailure('with nothing to press');
    await timePasses(lingerFor(HEADING, SENTENCE) - ONE_TICK_MS);
    expect(screen.getByText(SENTENCE)).toBeTruthy();
  });

  it('takes itself away once it has stood as long as it says it does', async () => {
    const held = await drawTheFailure('with nothing to press');
    await timePasses(lingerFor(HEADING, SENTENCE));
    await letItLeave(held);
    expect(screen.queryByText(HEADING)).toBeNull();
    expect(screen.queryByText(SENTENCE)).toBeNull();
  });
});

describe('a failure holding the one control that would put it right', () => {
  it('stands until the gardener deals with it, however long that is', async () => {
    await drawTheFailure('with a retry');
    await timePasses(LONG_AFTER_ANY_LINGER_MS);
    expect(screen.getByText(SENTENCE)).toBeTruthy();
    expect(screen.getByRole('button', { name: TRY_AGAIN })).toBeTruthy();
  });
});

describe('a failure that is the screen rather than a message over one', () => {
  it('stays where it is, because letting it go would leave nothing behind it', async () => {
    await render(
      <ThemeProvider>
        <StandingFailure heading={HEADING} sentence={SENTENCE} />
      </ThemeProvider>,
    );
    await timePasses(LONG_AFTER_ANY_LINGER_MS);
    expect(screen.getByText(SENTENCE)).toBeTruthy();
  });
});
