import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View, type EasingFunction } from 'react-native';

import { ARRIVING, LEAVING } from '../motion';
import { useThemed } from '../theme';
import { useReducedMotion } from '../use-reduced-motion';
import { DIARY_DATE_MARGIN_WIDTH, DIARY_ROW_GAP } from './diary-entry';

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
    // The date margin, at the width the real entry uses and taken from the lane
    // itself rather than restated here, so nothing shifts sideways when the rows
    // arrive. It is drawn square, which is the one figure of the row the lane
    // does not set: the real margin's height is its two lines of text.
    margin: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.xs,
      height: DIARY_DATE_MARGIN_WIDTH,
      width: DIARY_DATE_MARGIN_WIDTH,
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
    // The row, laid out the way the lane lays an entry out: the same gap, so the
    // standing-in lines start where the notes will, and the same vertical
    // padding, so three rows are as tall as three entries.
    row: {
      flexDirection: 'row',
      gap: DIARY_ROW_GAP,
      paddingVertical: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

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
    // Each half of the pulse takes the curve the system states for its
    // direction: the rows brighten as something arriving and dim as something
    // leaving. Both curves end where the other begins at speed, which is what
    // keeps a loop from reading as two separate movements.
    const step = (toValue: number, easing: EasingFunction): Animated.CompositeAnimation =>
      Animated.timing(opacity, { toValue, duration: PULSE_MS, easing, useNativeDriver: true });
    const loop = Animated.loop(
      Animated.sequence([step(PULSE_TO, ARRIVING), step(PULSE_FROM, LEAVING)]),
    );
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
