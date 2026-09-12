import { act, render, screen } from '@testing-library/react-native';
import { tokens } from '@trellis/design-tokens';
import { Text } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  LEAVING_CURVE,
  animationAt,
  curveOf,
  holdEveryAnimation,
  type HeldAnimation,
} from '../motion.test-helper';
import { Message, MESSAGE_SHELL_ID } from './message';

/**
 * That a message really goes, by both of the routes the captain asked for.
 *
 * It is a drawn test because neither route is a decision: how long a message
 * stands and how far a finger has to push it are `message/dismiss.ts`, which is
 * pure and measured beside this. What only a mounted shell can answer is whether
 * the timer is armed at all, whether it survives the screen behind it
 * re-rendering, and whether the gesture reaches the shell rather than being
 * swallowed on the way.
 *
 * `Animated` is a mock under this runner and its animations finish the instant
 * they start, so every one is held and released by hand. See
 * `motion.test-helper`.
 */

/** How far a finger has to travel before the message goes. */
const FAR_ENOUGH = tokens.touch.min;

/** The words inside the shell, which are the caller's and not the shell's. */
const SENTENCE = 'I could not save that';

/** Both halves of the leaving animation: the slide, and the fade under it. */
const LEAVING_PARTS = 2;

/** A linger long enough that nothing reaches it unless a test says so. */
const A_WHILE_MS = 5000;

/** How wide the shell is told it was drawn, so a swipe has somewhere to go. */
const DRAWN_WIDTH = 360;

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/**
 * Draws a message and reports what it is holding.
 *
 * @param linger - How long it stands, or null where it waits to be pushed.
 * @param onGone - What the caller is told when it has left.
 * @returns The animations it starts, filling as it runs.
 */
async function drawTheMessage(
  linger: number | null,
  onGone: (() => void) | null = null,
): Promise<readonly HeldAnimation[]> {
  const held = holdEveryAnimation();
  await render(
    <Message linger={linger} onGone={onGone}>
      <Text>{SENTENCE}</Text>
    </Message>,
  );
  await layOutTheMessage();
  return held;
}

/**
 * One of the handlers the shell hands the platform, read off the drawn props.
 *
 * They are read by name because that is how the platform reaches them: a
 * responder handler and a layout callback are both props React Native calls on
 * the view rather than anything a test can press, so a test that drives them is
 * standing in for the platform and has to address them the same way.
 *
 * @param name - The prop the platform would call.
 * @returns That handler.
 * @throws {Error} Where the shell hands the platform no such handler.
 */
function handler(name: string): (event: unknown) => unknown {
  const shell = screen.getByTestId(MESSAGE_SHELL_ID);
  const found = shell.props[name] as ((event: unknown) => unknown) | undefined;
  if (found === undefined) throw new Error(`The shell hands the platform no \`${name}\`.`);
  return found;
}

/** Tells the shell how wide it was drawn, which is what a phone's layout does. */
async function layOutTheMessage(): Promise<void> {
  await act(async () => {
    handler('onLayout')({ nativeEvent: { layout: { width: DRAWN_WIDTH } } });
    await Promise.resolve();
  });
}

/** Lets the whole leaving animation reach its end at once. */
async function letItLeave(held: readonly HeldAnimation[]): Promise<void> {
  await act(async () => {
    animationAt(held, 0).finish();
    animationAt(held, 1).finish();
    await Promise.resolve();
  });
}

/**
 * One finger, where it was and where it is now.
 *
 * `PanResponder` works out the travel itself, out of the touch history the
 * responder system hands it, so a test cannot simply state a `dx`: it has to
 * hand over the same record a phone would. This is that record for one finger
 * on the glass.
 *
 * @param from - Where the finger was, across the screen.
 * @param to - Where it is now.
 * @param at - Which moment this is, which has to rise with every event or the
 *        responder reads the second one as a repeat of the first and drops it.
 * @returns The event a phone would dispatch.
 */
function fingerMoved(from: number, to: number, at: number): unknown {
  const touch = {
    touchActive: true,
    startPageX: 0,
    startPageY: 0,
    startTimeStamp: 0,
    currentPageX: to,
    currentPageY: 0,
    currentTimeStamp: at,
    previousPageX: from,
    previousPageY: 0,
    previousTimeStamp: at - 1,
  };
  return {
    nativeEvent: { touches: [touch] },
    touchHistory: {
      touchBank: [touch],
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: at,
    },
  };
}

/** One finger moving down the screen rather than across it. */
function fingerScrolled(by: number, at: number): unknown {
  const touch = {
    touchActive: true,
    startPageX: 0,
    startPageY: 0,
    startTimeStamp: 0,
    currentPageX: 0,
    currentPageY: by,
    currentTimeStamp: at,
    previousPageX: 0,
    previousPageY: 0,
    previousTimeStamp: at - 1,
  };
  return {
    nativeEvent: { touches: [touch] },
    touchHistory: {
      touchBank: [touch],
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: at,
    },
  };
}

/** How far the first move travels, which is what claims the finger. */
const CLAIM_TRAVEL = 12;

/**
 * Whether the shell takes a finger that moved this way.
 *
 * @param event - The move a phone would dispatch.
 * @returns True where the shell claims it.
 */
function claimsTheFinger(event: unknown): boolean {
  handler('onMoveShouldSetResponderCapture')(event);
  return handler('onMoveShouldSetResponder')(event) === true;
}

/**
 * Puts a finger on the message, pushes it, and takes it off again.
 *
 * The order is the responder system's own: the capture pass is what accumulates
 * the travel, the claim is read off it, the grant zeroes the travel the claim
 * spent, and every move after that is what the release is judged on.
 *
 * @param travel - How far the finger pushes the message once it has been taken.
 */
async function swipeBy(travel: number): Promise<void> {
  const claim = fingerMoved(0, CLAIM_TRAVEL, 1);
  const push = fingerMoved(CLAIM_TRAVEL, CLAIM_TRAVEL + travel, 2);
  await act(async () => {
    handler('onStartShouldSetResponderCapture')(fingerMoved(0, 0, 0));
    claimsTheFinger(claim);
    handler('onResponderGrant')(claim);
    handler('onResponderMove')(push);
    handler('onResponderRelease')(push);
    await Promise.resolve();
  });
}

describe('a message that takes itself away', () => {
  it('is on the screen while it is standing', async () => {
    await drawTheMessage(A_WHILE_MS);
    expect(screen.getByText(SENTENCE)).toBeTruthy();
  });

  it('leaves once it has stood long enough', async () => {
    const held = await drawTheMessage(A_WHILE_MS);
    await act(async () => {
      vi.advanceTimersByTime(A_WHILE_MS);
      await Promise.resolve();
    });
    await letItLeave(held);
    expect(screen.queryByText(SENTENCE)).toBeNull();
  });

  it('tells the caller it has gone, once', async () => {
    const gone = vi.fn();
    const held = await drawTheMessage(A_WHILE_MS, gone);
    await act(async () => {
      vi.advanceTimersByTime(A_WHILE_MS);
      await Promise.resolve();
    });
    await letItLeave(held);
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it('leaves on the exit curve the system publishes, at the transition duration', async () => {
    const held = await drawTheMessage(A_WHILE_MS);
    await act(async () => {
      vi.advanceTimersByTime(A_WHILE_MS);
      await Promise.resolve();
    });
    expect(held).toHaveLength(LEAVING_PARTS);
    for (const part of held) {
      expect(curveOf(part.config.easing)).toStrictEqual(LEAVING_CURVE);
      expect(part.config.duration).toBe(tokens.motion.duration.transition);
    }
  });

  it('stands until it is pushed where it carries its own action', async () => {
    await drawTheMessage(null);
    await act(async () => {
      vi.advanceTimersByTime(A_WHILE_MS * LEAVING_PARTS);
      await Promise.resolve();
    });
    expect(screen.getByText(SENTENCE)).toBeTruthy();
  });
});

describe('a message under a finger', () => {
  it('goes when the finger takes it far enough', async () => {
    const held = await drawTheMessage(null);
    await swipeBy(FAR_ENOUGH);
    await letItLeave(held);
    expect(screen.queryByText(SENTENCE)).toBeNull();
  });

  it('goes the way the finger pushed it', async () => {
    const held = await drawTheMessage(null);
    await swipeBy(-FAR_ENOUGH);
    expect(animationAt(held, 0).config.toValue).toBe(-DRAWN_WIDTH);
  });

  it('comes back where the finger barely moved', async () => {
    await drawTheMessage(null);
    await swipeBy(FAR_ENOUGH - 1);
    expect(screen.getByText(SENTENCE)).toBeTruthy();
  });

  it('does not claim a scroll that began on it', async () => {
    await drawTheMessage(null);
    expect(claimsTheFinger(fingerScrolled(80, 1))).toBe(false);
  });

  it('does not claim a press that wobbled', async () => {
    await drawTheMessage(null);
    expect(claimsTheFinger(fingerMoved(0, 2, 1))).toBe(false);
  });
});
