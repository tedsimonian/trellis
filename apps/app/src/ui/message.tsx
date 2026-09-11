import { tokens } from '@trellis/design-tokens';
import { useState } from 'react';
import { Animated, PanResponder, StyleSheet } from 'react-native';

import { swipeHasBegun, takenBySwipe } from '../message/dismiss';
import { useLinger } from '../message/use-linger';
import { ARRIVING, LEAVING, motionDuration } from '../motion';
import { useReducedMotion } from '../use-reduced-motion';

/**
 * The shell that makes a message behave like one: it stands for a while, it goes
 * under a finger, and then it is not there.
 *
 * The captain's playtest of 11 September 2026 asked for both routes out, and the
 * reason a message needs either is what the same sentence says about the
 * drawing: a surface that stays until something else replaces it reads as
 * content, whatever colour it is drawn in. The two halves are one change.
 *
 * It holds no words, no hue and no box. What it wraps is the caller's, so the
 * one behaviour serves the ruled card today and anything else that has to be
 * let go of tomorrow.
 *
 * **Nothing here decides anything.** How long the message stands and how far a
 * finger has to push it are both `apps/app/src/message/dismiss.ts`, which is
 * pure and measured. This is the drawing that spends those answers.
 */

/** How far the message travels off the screen when it is let go of, as a share of its own width. */
const TRAVEL_OFF_SHARE = 1;

/** Fully there, and gone. The two ends of the fade either route takes. */
const OPACITY_HELD = 1;
const OPACITY_GONE = 0;

/** Where a message that has not been touched sits. */
const AT_REST = 0;

/**
 * Which way a message that nobody pushed leaves.
 *
 * Neither way: a message that ran out of time fades where it stands, because a
 * slide is what a finger did to it and nothing did this. It is the same value as
 * `AT_REST` and is written separately because it answers a different question.
 */
const LEAVES_WITHOUT_A_PUSH = 0;

/**
 * The width of a message nothing has measured yet.
 *
 * A message can be let go of before its first layout, and a travel of nought is
 * the honest drawing for a distance nobody knows: it fades where it stands
 * rather than sliding a made-up number of pixels.
 */
const WIDTH_UNMEASURED = 0;

/**
 * How long the message takes to leave.
 *
 * The transition duration, which is what the system states for a surface moving
 * within the screen rather than one arriving over it. A message leaving is the
 * smaller of those two: nothing is being opened and nothing is waiting on it.
 */
const LEAVE_MS = tokens.motion.duration.transition;

/**
 * How long a message that was pushed and not far enough takes to come back.
 *
 * The feedback duration, which is the shortest the system has and is what it
 * states for a surface answering a touch. Coming back is the message saying it
 * heard the finger rather than a movement anybody is meant to watch.
 */
const SETTLE_BACK_MS = tokens.motion.duration.feedback;

/**
 * How a test reaches the shell to push it.
 *
 * A swipe is the one half of this that a rendered sentence cannot report, and a
 * gesture nothing can read is a gesture that goes wrong quietly. The same reason
 * `FAILURE_CARD_ID` exists beside it.
 */
export const MESSAGE_SHELL_ID = 'message-shell';

const styles = StyleSheet.create({
  // Stretched, because everything this wraps is stretched: the ruled card sets
  // its own `alignSelf`, and a shell that shrank to its contents would take that
  // away from every caller at once.
  shell: {
    alignSelf: 'stretch',
  },
});

/**
 * What a message is holding while it is on the screen.
 *
 * Both values are held in state with a lazy initialiser rather than in a ref,
 * because they are read while rendering, and neither is ever replaced: the
 * initialiser runs once and every animation drives the same instance.
 */
function useTravel(): { readonly travel: Animated.Value; readonly opacity: Animated.Value } {
  const [travel] = useState(() => new Animated.Value(AT_REST));
  const [opacity] = useState(() => new Animated.Value(OPACITY_HELD));
  return { travel, opacity };
}

/**
 * A message that stands for a while and can be pushed away.
 *
 * The width is measured rather than assumed, because how far off the screen a
 * message has to travel is a fact about the container it was drawn in and this
 * product is drawn at every width from 320 up. Until it has been measured the
 * message still leaves; it fades where it stands instead of sliding, which is
 * the honest drawing for a distance nobody knows yet.
 *
 * @param props.linger - How long it stands before it takes itself away, or null
 *        where it waits to be pushed. See `leavesOnItsOwn`.
 * @param props.onGone - What the caller does once the message has left, or null
 *        where the caller keeps no state of its own about it.
 * @param props.children - The message itself, which is the caller's drawing.
 */
export function Message({
  linger,
  onGone = null,
  children,
}: {
  readonly linger: number | null;
  readonly onGone?: (() => void) | null;
  readonly children: React.ReactNode;
}): React.JSX.Element | null {
  const reduced = useReducedMotion();
  const { travel, opacity } = useTravel();
  const [gone, setGone] = useState(false);
  const [width, setWidth] = useState(WIDTH_UNMEASURED);

  const leave = (towards: number): void => {
    const duration = motionDuration(LEAVE_MS, reduced);
    Animated.parallel([
      Animated.timing(travel, {
        toValue: width * TRAVEL_OFF_SHARE * Math.sign(towards),
        duration,
        easing: LEAVING,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: OPACITY_GONE,
        duration,
        easing: LEAVING,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setGone(true);
      onGone?.();
    });
  };

  useLinger(gone ? null : linger, () => {
    leave(LEAVES_WITHOUT_A_PUSH);
  });

  // Built on every render rather than held, because the handlers close over the
  // measured width and over `reduced`, and a responder held from the first
  // render would go on answering with the figures that render had. Building one
  // is a plain object and a few closures; it is not what a frame is spent on.
  const responder = PanResponder.create({
    // Claimed on the move rather than on the touch, so a press on a control
    // inside the message still reaches that control and a scroll that began on
    // the message is not stolen until it has travelled sideways.
    onMoveShouldSetPanResponder: (_event, gesture) => swipeHasBegun(gesture.dx, gesture.dy),
    onPanResponderMove: (_event, gesture) => {
      travel.setValue(gesture.dx);
    },
    onPanResponderRelease: (_event, gesture) => {
      if (takenBySwipe(gesture.dx)) {
        leave(gesture.dx);
        return;
      }
      Animated.timing(travel, {
        toValue: AT_REST,
        duration: motionDuration(SETTLE_BACK_MS, reduced),
        easing: ARRIVING,
        useNativeDriver: true,
      }).start();
    },
  });

  if (gone) return null;

  return (
    <Animated.View
      // Read out when it arrives, because a message nobody can see is a message
      // a screen reader has to be told about, and politely because none of them
      // interrupts what the gardener is doing.
      accessibilityLiveRegion="polite"
      onLayout={(event) => {
        setWidth(event.nativeEvent.layout.width);
      }}
      style={[styles.shell, { opacity, transform: [{ translateX: travel }] }]}
      testID={MESSAGE_SHELL_ID}
      {...responder.panHandlers}
    >
      {children}
    </Animated.View>
  );
}

