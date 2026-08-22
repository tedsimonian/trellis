import { color, tokens } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { STATUS_INK_ROLE, type StatusMark, type StatusRole } from '../day/card';
import { textStyle, useScheme } from '../theme';
import {
  AlertIcon,
  ClockIcon,
  FrostIcon,
  HeatIcon,
  LeafIcon,
  QuestionIcon,
  type IconProps,
} from './icons';

/**
 * The status line: a glyph, then a few words, both in one status ink.
 *
 * The design system's `.statusline`, which is the shape it states a status in
 * wherever one is drawn beside prose. It is not the pill. The pill carries nine
 * pixels of padding down its left side, and a status line carries none, which
 * is what puts the glyph's own box on the left edge of the heading beneath it.
 * Drawing this as a pill is the fault the captain marked on 2026-08-11, and the
 * difference between the two is a whole component rather than a nudge.
 *
 * There is no surface behind it and no border around it. The ink is the whole
 * signal, which is why the role travels with the phrase: the card's rule, its
 * window bar and this line are three drawings of one status, and none of them
 * may pick its own hue.
 */

/**
 * The glyph's size on a status line, in dp.
 *
 * `icon.size.sm`, which is the icon scale's smallest named step, and
 * `component-status-line.html` says this line is the case that step was written
 * for. It carries the 15 it used to draw as evidence rather than as an option:
 * at 15 the flake's barbs and the flame's inner lick close up, and the mark no
 * longer sits square against the 13px words it introduces. The iconography card
 * retired 12, 13, 15, 16 and 19 across the screen drawings and set the floor
 * here, so anything that reads as needing a smaller mark is a drawing that
 * needs more room.
 */
export const STATUS_GLYPH_SIZE = tokens.icon.size.sm;

/**
 * The glyph each mark draws, out of the icon set's own named shapes.
 *
 * Exported so the set can be held to its own rule: one status, one glyph, and
 * no second opinion. Two entries pointing at one shape is the failure, and it
 * is a fact about this table rather than about anything drawn from it.
 */
export const STATUS_GLYPH: Readonly<Record<StatusMark, (props: IconProps) => React.JSX.Element>> = {
  alert: AlertIcon,
  frost: FrostIcon,
  heat: HeatIcon,
  clock: ClockIcon,
  leaf: LeafIcon,
  question: QuestionIcon,
};

/**
 * One stylesheet rather than two, which is the exception in this app.
 *
 * Every other component here builds a palette each because its colours differ
 * between them. Nothing in this one does: the ink is the status hue, which is
 * decided by the role the caller hands over and resolved per render, so a light
 * and a dark copy of these two rules would be identical.
 */
const styles = StyleSheet.create({
  line: {
    alignItems: 'center',
    flexDirection: 'row',
    // `.statusline` is `gap: 8px`, which is the spacing scale's xs step and the
    // same eight the day card's own measurement of the words' box counts out.
    gap: tokens.space.xs,
  },
  // `label`, whose stated use names kickers and status words, and which
  // measures the 13/700/0.8 uppercase the shared stylesheet draws.
  phrase: {
    ...textStyle('label'),
    flexShrink: 1,
  },
});

/**
 * Draws one status line.
 *
 * @param props.phrase - The words, which the copy owns.
 * @param props.mark - The glyph before them, which names the status.
 * @param props.role - Which status hue writes it.
 */
export function StatusLine({
  phrase,
  mark,
  role,
}: {
  readonly phrase: string;
  readonly mark: StatusMark;
  readonly role: StatusRole;
}): React.JSX.Element {
  const scheme = useScheme();
  const ink = color(STATUS_INK_ROLE[role], scheme);
  const Glyph = STATUS_GLYPH[mark];

  return (
    <View style={styles.line}>
      <Glyph color={ink} size={STATUS_GLYPH_SIZE} />
      <Text style={[styles.phrase, { color: ink }]}>{phrase}</Text>
    </View>
  );
}
