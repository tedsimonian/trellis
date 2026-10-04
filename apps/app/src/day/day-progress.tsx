import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { STATUS_BASE_ROLE } from './card';
import type { ProgressSegment } from './state';
import { textStyle, useScheme, useThemed } from '../ui/theme';

const PIP_HEIGHT = 4;

const CURRENT_PIP_HEIGHT = PIP_HEIGHT * 2;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    segment: {
      borderRadius: tokens.radius.pill,
      borderWidth: tokens.border.hairline,
      flexGrow: 1,
      height: PIP_HEIGHT,
    },
    segmentCurrent: {
      height: CURRENT_PIP_HEIGHT,
    },
    row: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space['2xs'],
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.xs,
    },
    unfilled: {
      backgroundColor: color('bg.sunken', scheme),
      borderColor: color('border.hairline', scheme),
    },
    count: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      paddingHorizontal: tokens.layout.screenGutter,
      paddingBottom: tokens.space.lg,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

interface SegmentInk {
  readonly backgroundColor: string;
  readonly borderColor: string;
}

function inkFor(
  segment: Exclude<ProgressSegment, { readonly kind: 'waiting' }>,
  scheme: ColorScheme,
): SegmentInk {
  const ink = color(
    segment.kind === 'answered' ? 'text.primary' : STATUS_BASE_ROLE[segment.status],
    scheme,
  );
  return { backgroundColor: ink, borderColor: ink };
}

export function DayProgress({
  segments,
}: {
  readonly segments: readonly ProgressSegment[];
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const drawn: readonly ProgressSegment[] =
    segments.length === 0 ? [{ kind: 'waiting' }] : segments;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.row}
    >
      {drawn.map((segment, index) => (
        <View
          key={index}
          style={[
            styles.segment,
            segment.kind === 'current' && styles.segmentCurrent,
            segment.kind === 'waiting' ? styles.unfilled : inkFor(segment, scheme),
          ]}
        />
      ))}
    </View>
  );
}

export function DayCount({ label }: { readonly label: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return <Text style={styles.count}>{label}</Text>;
}
