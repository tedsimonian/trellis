import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { stageBarLabel } from '../copy';
import type { StageBar } from './stage-bar';
import { textStyle, useThemed } from '../../ui/theme';
import { StageDrawing } from './stage-drawing';

const SEGMENT_HEIGHT = 6;

const DRAWING_SIZE = 28;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    root: {
      gap: tokens.space['2xs'],
      marginTop: tokens.space.xs,
    },
    bar: {
      flexDirection: 'row',
      gap: tokens.space['2xs'],
    },
    segment: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.pill,
      flex: 1,
      height: SEGMENT_HEIGHT,
    },
    segmentReached: {
      backgroundColor: color('status.growth.base', scheme),
    },
    drawings: {
      flexDirection: 'row',
      gap: tokens.space['2xs'],
    },
    drawing: {
      alignItems: 'center',
      flex: 1,
    },
    labels: {
      flexDirection: 'row',
      gap: tokens.space['2xs'],
    },
    label: {
      ...textStyle('legend'),
      color: color('text.muted', scheme),
      flex: 1,
      textAlign: 'center',
    },
    labelCurrent: {
      color: color('text.primary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function StageBarView({
  bar,
  tint,
}: {
  readonly bar: StageBar | null;
  readonly tint: string;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (bar === null) return null;
  const total = bar.steps.length;
  const current = bar.steps[bar.reached - 1] ?? '';
  return (
    <View
      style={styles.root}
      accessible
      accessibilityLabel={stageBarLabel(current, bar.reached, total)}
      importantForAccessibility="yes"
    >
      <View style={styles.drawings}>
        {bar.steps.map((step, at) => (
          <View key={step} style={styles.drawing}>
            <StageDrawing
              faded={at >= bar.reached}
              shape={bar.shapes[at] ?? 'seed'}
              size={DRAWING_SIZE}
              tint={tint}
            />
          </View>
        ))}
      </View>
      <View style={styles.bar}>
        {bar.steps.map((step, at) => (
          <View key={step} style={[styles.segment, at < bar.reached && styles.segmentReached]} />
        ))}
      </View>
      <View style={styles.labels}>
        {bar.steps.map((step, at) => (
          <Text
            key={step}
            numberOfLines={1}
            style={[styles.label, at === bar.reached - 1 && styles.labelCurrent]}
          >
            {step}
          </Text>
        ))}
      </View>
    </View>
  );
}
