import { color } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { STATUS_INK_ROLE, type StatusMark, type StatusRole } from '../day/card';
import { textStyle, useScheme } from '../theme';
import { AlertIcon, FrostIcon, LeafIcon, QuestionIcon, type IconProps } from './icons';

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
 * `.statusline svg` is 15 by 15 beside its 13px text. Off the icon scale, whose
 * smallest step is 20, and it belongs with the carousel chip's 16dp glyph in
 * the small set of sizes the design system draws and carries no token for. A
 * step of the icon scale here would stand taller than the line it sits on.
 */
export const STATUS_GLYPH_SIZE = 15;

/**
 * How far the glyph stands from the words, in dp.
 *
 * `.statusline` is `gap: 6px`, which falls between the spacing scale's 2xs and
 * xs steps. It is the same six the app bar's own pill sets inside itself, and
 * it is stated here with the rule it came from rather than rounded onto a step
 * the system did not draw between a glyph and the word it introduces.
 */
const STATUS_LINE_GAP = 6;

/** The glyph each mark draws, out of the icon set's own named shapes. */
const MARK_GLYPH: Readonly<
  Record<Exclude<StatusMark, null>, (props: IconProps) => React.JSX.Element>
> = {
  alert: AlertIcon,
  frost: FrostIcon,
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
    gap: STATUS_LINE_GAP,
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
 * @param props.mark - The glyph before them, or null where the set draws none.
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
  const Glyph = mark === null ? null : MARK_GLYPH[mark];

  return (
    <View style={styles.line}>
      {Glyph === null ? null : <Glyph color={ink} size={STATUS_GLYPH_SIZE} />}
      <Text style={[styles.phrase, { color: ink }]}>{phrase}</Text>
    </View>
  );
}
