import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

import { useThemed } from '../theme';

/**
 * The one skeleton in the product, and it is in the diary lane.
 *
 * The design system puts a skeleton here and nowhere else. The Tasks screen has
 * none at all, because the plan and the forecast are cached and it opens on the
 * day it already had; the diary's chrome is known before any data arrives and
 * only the rows are unknown, so the title and the month strip draw immediately
 * and these stand in for the entries.
 *
 * A plain view with a very slow opacity pulse, never a spinner. A spinner claims
 * the app is waiting on something far away; this is one read of device storage.
 * Under reduce-motion the pulse is dropped entirely rather than slowed, which is
 * what the system's own reduced duration means for a loop that has no end state.
 */

/** The two ends of the pulse. A tonal step, well short of a flash. */
const PULSE_FROM = 0.45;
const PULSE_TO = 0.9;

/** How long one half of the pulse takes. The settle duration, which is the slowest the system has. */
const PULSE_MS = tokens.motion.duration.settle;

/** How many rows stand in for the entries. Enough to read as a lane, not as a list. */
const SKELETON_ROWS = 3;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The date margin, at the same width the real entry uses, so nothing shifts
    // sideways when the rows arrive.
    margin: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.xs,
      height: tokens.space.xl,
      width: tokens.space.xl,
    },
    body: {
      flexGrow: 1,
      flexShrink: 1,
      gap: tokens.space.xs,
    },
    line: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.xs,
      height: tokens.space.md,
    },
    lineShort: {
      width: '60%',
    },
    row: {
      flexDirection: 'row',
      gap: tokens.space.sm,
      paddingVertical: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** Whether the phone is asking for less movement. */
function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let subscribed = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (subscribed) setReduced(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      subscribed = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}

/** The pulse, or a still opacity where the phone asked for no movement. */
function usePulse(reduced: boolean): Animated.Value {
  // Held in state with a lazy initialiser rather than in a ref, because the
  // value is read while rendering. It is never replaced: the initialiser runs
  // once and the animation drives the same instance for the life of the view.
  const [opacity] = useState(() => new Animated.Value(PULSE_FROM));

  useEffect(() => {
    if (reduced) {
      opacity.setValue(PULSE_TO);
      return;
    }
    const step = (toValue: number): Animated.CompositeAnimation =>
      Animated.timing(opacity, {
        toValue,
        duration: PULSE_MS,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([step(PULSE_TO), step(PULSE_FROM)]));
    loop.start();
    return () => {
      loop.stop();
    };
  }, [opacity, reduced]);

  return opacity;
}

/**
 * The rows the diary draws while device storage is being read.
 *
 * Not announced to a screen reader: it stands for content that does not exist
 * yet, and reading out three empty rows tells somebody nothing.
 */
export function DiarySkeleton(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const opacity = usePulse(useReducedMotion());

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ opacity }}
    >
      {Array.from({ length: SKELETON_ROWS }, (_unused, index) => (
        <View key={index} style={styles.row}>
          <View style={styles.margin} />
          <View style={styles.body}>
            <View style={styles.line} />
            <View style={[styles.line, styles.lineShort]} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}
