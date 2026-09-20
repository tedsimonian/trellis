import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View, type EasingFunction } from 'react-native';

import { ARRIVING, LEAVING } from '../ui/motion';
import { useThemed } from '../ui/theme';
import { useReducedMotion } from '../ui/use-reduced-motion';
import { DIARY_DATE_MARGIN_WIDTH, DIARY_ROW_GAP } from './diary-entry';

const PULSE_FROM = 0.45;
const PULSE_TO = 0.9;

const PULSE_MS = tokens.motion.duration.settle;

const SKELETON_ROWS = 3;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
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
    row: {
      flexDirection: 'row',
      gap: DIARY_ROW_GAP,
      paddingVertical: tokens.space.sm,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function usePulse(reduced: boolean): Animated.Value {
  const [opacity] = useState(() => new Animated.Value(PULSE_FROM));

  useEffect(() => {
    if (reduced) {
      opacity.setValue(PULSE_TO);
      return;
    }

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
