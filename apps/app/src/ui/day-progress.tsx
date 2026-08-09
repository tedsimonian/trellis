import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import type { ProgressSegment } from '../day/state';
import { useScheme, useThemed } from '../theme';

/**
 * The day progress row: one segment per job, filled as each is answered.
 *
 * It answers "how much more of this" without listing what is coming, which is
 * the whole reason the screen can hand over one job at a time. It is never
 * labelled with a number; the counted line below the footer does that in words.
 *
 * Colour appears in exactly one case. A weather-forced job carries the status
 * hue, which is what makes the interrupt state visible before the card is read.
 * Every other segment is drawn in ink.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // A segment is the same weight as a status rule, which is the thinnest line
    // in this system that carries state rather than decorating.
    segment: {
      borderRadius: tokens.radius.pill,
      flexGrow: 1,
      height: tokens.layout.statusRuleWidth,
    },
    row: {
      flexDirection: 'row',
      gap: tokens.space['2xs'],
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.xs,
    },
    unfilled: {
      backgroundColor: color('bg.sunken', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Draws the progress row.
 *
 * A day with nothing on it draws a single empty segment, which is what the rest
 * state does: the row keeps its position so the screen never reflows between
 * days.
 *
 * @param props.segments - One entry per job the day holds.
 */
export function DayProgress({
  segments,
}: {
  readonly segments: readonly ProgressSegment[];
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const drawn = segments.length === 0 ? [{ filled: false, weather: false }] : segments;

  return (
    <View style={styles.row}>
      {drawn.map((segment, index) => (
        <View
          key={index}
          style={[
            styles.segment,
            segment.filled
              ? {
                  backgroundColor: color(
                    segment.weather ? 'status.cold.base' : 'text.primary',
                    scheme,
                  ),
                }
              : styles.unfilled,
          ]}
        />
      ))}
    </View>
  );
}
