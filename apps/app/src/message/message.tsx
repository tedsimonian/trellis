import { tokens } from '@trellis/design-tokens';
import { createContext, useContext, useState } from 'react';
import { Animated, PanResponder, StyleSheet } from 'react-native';

import { swipeHasBegun, takenBySwipe } from './dismiss';
import { CLOSE } from '../ui/copy';
import { ARRIVING, LEAVING, motionDuration } from '../ui/motion';
import { useReducedMotion } from '../ui/use-reduced-motion';

const TRAVEL_OFF_SHARE = 1;

const OPACITY_SHOWN = 1;
const OPACITY_GONE = 0;

const AT_REST = 0;

const DIRECTION_ON_CLOSE = 1;

const WIDTH_UNMEASURED = 0;

const LEAVE_MS = tokens.motion.duration.transition;

const SETTLE_BACK_MS = tokens.motion.duration.feedback;

const CLOSE_ACTION = 'dismiss';

const MessageCloseContext = createContext<(() => void) | null>(null);

export function useCloseMessage(): (() => void) | null {
  return useContext(MessageCloseContext);
}

const MESSAGE_SHELL_ID = 'message-shell';

const styles = StyleSheet.create({
  shell: {
    alignSelf: 'stretch',
  },
});

function useTravel(): { readonly travel: Animated.Value; readonly opacity: Animated.Value } {
  const [travel] = useState(() => new Animated.Value(AT_REST));
  const [opacity] = useState(() => new Animated.Value(OPACITY_SHOWN));
  return { travel, opacity };
}

export function Message({
  onGone = null,
  children,
}: {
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
      accessibilityActions={[{ name: CLOSE_ACTION, label: CLOSE }]}
      accessibilityLiveRegion="polite"
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === CLOSE_ACTION) leave(DIRECTION_ON_CLOSE);
      }}
      onLayout={(event) => {
        setWidth(event.nativeEvent.layout.width);
      }}
      style={[styles.shell, { opacity, transform: [{ translateX: travel }] }]}
      testID={MESSAGE_SHELL_ID}
      {...responder.panHandlers}
    >
      <MessageCloseContext.Provider
        value={() => {
          leave(DIRECTION_ON_CLOSE);
        }}
      >
        {children}
      </MessageCloseContext.Provider>
    </Animated.View>
  );
}
