import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { STATUS_BASE_ROLE } from '../day/card';
import type { ProgressSegment } from '../day/state';
import { textStyle, useScheme, useThemed } from '../theme';

/**
 * The day progress row: one segment per job, filled as each is answered.
 *
 * It answers "how much more of this" without listing what is coming, which is
 * the whole reason the screen can hand over one job at a time. It is never
 * labelled with a number; the counted line below the footer does that in words.
 *
 * The row has three states and colour appears in exactly one of them. A job
 * already answered is drawn in ink and a job still to come is an empty slot;
 * the one job on the stage carries its own status hue, which is what gives the
 * row a sense of position and what makes the interrupt state visible before the
 * card is read.
 *
 * The count line under it is the row's legend, and it is what makes the row
 * honest: the segments say how much is left and the words say how much that is.
 * They are one thing drawn twice and they live in one file for that reason.
 */

/**
 * How tall one segment of the row is, in dp.
 *
 * A pip, not a rule down the side of a card. The row borrowed the status rule's
 * width before this figure had a name of its own, and four is what keeps it
 * reading as a track rather than as a stack of blocks.
 */
const PIP_HEIGHT = 4;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The hairline is what makes an empty segment read as a slot waiting to be
    // filled rather than as a faint block: `.pips i` carries `border: 1px solid
    // var(--border-hairline)` under its sunken ground. A filled segment takes
    // its own fill for the line as well, which is `.pips i.done` setting
    // `border-color` to the same ink it fills with, so the pip keeps one width
    // whichever state it is in.
    segment: {
      borderRadius: tokens.radius.pill,
      borderWidth: tokens.border.hairline,
      flexGrow: 1,
      height: PIP_HEIGHT,
    },
    row: {
      flexDirection: 'row',
      gap: tokens.space['2xs'],
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.xs,
    },
    unfilled: {
      backgroundColor: color('bg.sunken', scheme),
      borderColor: color('border.hairline', scheme),
    },
    // The legend under the row. `labelSmall`, whose stated use is axis ticks and
    // legends and nothing actionable, and this is exactly that: it names the
    // amount the segments above it draw, and it is not a target.
    count: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      paddingHorizontal: tokens.layout.screenGutter,
      // The gap down to the card, moved onto the scale at `space.lg`. The
      // prototype sets ten here and the captain marked it too tight on
      // 2026-08-11; twenty-four is the step above the sixteen the stage already
      // carries, so the line reads as the row's legend rather than as the
      // card's own kicker.
      paddingBottom: tokens.space.lg,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** The ground and the hairline of one segment, which are always the one colour. */
interface SegmentInk {
  readonly backgroundColor: string;
  readonly borderColor: string;
}

/**
 * How a segment that is not an empty slot is coloured, ground and hairline alike.
 *
 * One colour for both, because `.pips i.done` sets `border-color` to the same
 * ink it fills with so a segment keeps one width whichever state it is in, and
 * the job on the stage is drawn the same way in its own status base.
 *
 * @param segment - The segment, which is answered or on the stage.
 * @param scheme - The palette being drawn.
 * @returns The ground and the border, in the one ink.
 */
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
  const drawn: readonly ProgressSegment[] =
    segments.length === 0 ? [{ kind: 'waiting' }] : segments;

  return (
    <View style={styles.row}>
      {drawn.map((segment, index) => (
        <View
          key={index}
          style={[
            styles.segment,
            segment.kind === 'waiting' ? styles.unfilled : inkFor(segment, scheme),
          ]}
        />
      ))}
    </View>
  );
}

/**
 * The line under the progress row: where in the day the stage is.
 *
 * A statement and never a target, which is why it is a `Text` and not a
 * control. The one counted line in this product that leads anywhere is the one
 * under the footer, and it leads to the season.
 *
 * @param props.label - The line, which `day/state.ts` derived from the stack.
 */
export function DayCount({ label }: { readonly label: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return <Text style={styles.count}>{label}</Text>;
}
