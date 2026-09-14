import { tokens } from '@trellis/design-tokens';
import { useState } from 'react';
import { Animated, PanResponder, StyleSheet } from 'react-native';

import { swipeHasBegun, takenBySwipe } from '../message/dismiss';
import { useLinger } from '../message/use-linger';
import { ARRIVING, LEAVING, motionDuration } from '../motion';
import { useReducedMotion } from '../use-reduced-motion';

const TRAVEL_OFF_SHARE = 1;

const OPACITY_HELD = 1;
const OPACITY_GONE = 0;

const AT_REST = 0;

const LEAVES_WITHOUT_A_PUSH = 0;

const WIDTH_UNMEASURED = 0;

const LEAVE_MS = tokens.motion.duration.transition;

const SETTLE_BACK_MS = tokens.motion.duration.feedback;

const MESSAGE_SHELL_ID = 'message-shell';

const styles = StyleSheet.create({
  shell: {
    alignSelf: 'stretch',
  },
});

function useTravel(): { readonly travel: Animated.Value; readonly opacity: Animated.Value } {
  const [travel] = useState(() => new Animated.Value(AT_REST));
  const [opacity] = useState(() => new Animated.Value(OPACITY_HELD));
  return { travel, opacity };
}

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

  const responder = PanResponder.create({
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
