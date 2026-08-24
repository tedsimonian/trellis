import { color, tokens, type ColorRole, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { BandHue, BandMark } from '../band';
import { textStyle, useScheme, useThemed } from '../theme';
import { AlertIcon, ClockIcon, CloudIcon, LeafIcon, QuestionIcon, type IconProps } from './icons';
import { PROSE_MEASURE } from './prose';

/**
 * The design system's band: a mark, then one sentence, on a status surface inside
 * a status line.
 *
 * It is the component the system reaches for when a surface has to state a fact
 * the gardener did not ask about and cannot act on. That is why it is a band
 * across the width rather than a card: a card would read as a job.
 *
 * `scenario-add-space.html` settles what a band is and what it is not: the hue's
 * own surface, a `border.hairline` boundary in its line colour, its ink, radius
 * `radius.sm`, `space.xs` above and below on `space.sm` either side, and a mark
 * at the icon scale's smallest step with `touch.gap` between the mark and the
 * words. A coloured rectangle with no boundary and no mark is not this component.
 *
 * **The mark is a property of the band and not of its hue.** Two bands in the
 * resting hue say entirely different things, and the glyph is the only thing that
 * tells them apart at arm's length in the sun, so every caller states its own
 * rather than inheriting one from the colour it chose.
 */

/**
 * The mark's size beside the band's text, which is the smallest step of the icon
 * scale and exactly what the system's own stylesheet draws.
 */
const BAND_MARK_SIZE = tokens.icon.size.sm;

/**
 * The gap between the mark and the words.
 *
 * The touch scale's own gap, which `scenario-add-space.html` names for this
 * component by that name. It is the same figure as `space.xs`, and taking it from
 * the spacing scale instead would leave the band agreeing with the system by
 * coincidence rather than by citation.
 */
const BAND_MARK_GAP = tokens.touch.gap;

/** Which glyph each named mark draws, so the lookup is a table and not a chain. */
const BAND_GLYPH = {
  alert: AlertIcon,
  clock: ClockIcon,
  cloud: CloudIcon,
  leaf: LeafIcon,
  question: QuestionIcon,
} as const satisfies Readonly<Record<BandMark, (props: IconProps) => React.JSX.Element>>;

/** Which ink each hue writes its sentence and draws its mark in. */
const BAND_INK = {
  due: 'status.due.ink',
  rest: 'status.rest.ink',
} as const satisfies Readonly<Record<BandHue, ColorRole>>;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    band: {
      alignItems: 'center',
      alignSelf: 'stretch',
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: BAND_MARK_GAP,
      paddingHorizontal: tokens.space.sm,
      paddingVertical: tokens.space.xs,
    },
    dueBand: {
      backgroundColor: color('status.due.surface', scheme),
      borderColor: color('status.due.line', scheme),
    },
    dueSentence: {
      color: color('status.due.ink', scheme),
    },
    // The mark holds its size while the sentence beside it takes what is left.
    // `.weatherband svg` in the shared stylesheet says `flex: 0 0 auto` for the
    // same reason, and the box is here rather than on the glyph because
    // `react-native-svg` draws a bare `<svg>` on the web, which is a flex item
    // with the CSS default of shrinking. Measured on 17 August 2026: on the two
    // bands whose sentence wraps to a second line the mark came out 10dp rather
    // than 20, which is half the size the design system states and under the
    // size an outline can be told apart at in sunlight. Yoga defaults a node to
    // not shrinking, so a phone drew it right and only the picture was wrong.
    mark: {
      flexShrink: 0,
      height: BAND_MARK_SIZE,
      width: BAND_MARK_SIZE,
    },
    restBand: {
      backgroundColor: color('status.rest.surface', scheme),
      borderColor: color('status.rest.line', scheme),
    },
    restSentence: {
      color: color('status.rest.ink', scheme),
    },
    sentence: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      // So a long sentence wraps inside the band rather than pushing the mark
      // off the front of it.
      flexShrink: 1,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** Which pair of styles each hue draws, so the lookup is a table and not a chain. */
const HUE_STYLE = {
  due: { band: 'dueBand', sentence: 'dueSentence' },
  rest: { band: 'restBand', sentence: 'restSentence' },
} as const satisfies Readonly<Record<BandHue, { band: string; sentence: string }>>;

/**
 * The band itself.
 *
 * @param props.sentence - The fact, which the copy owns.
 * @param props.hue - Which of the system's status hues it is drawn in.
 * @param props.mark - Which glyph names what the band is about.
 */
export function Band({
  sentence,
  hue,
  mark,
}: {
  readonly sentence: string;
  readonly hue: BandHue;
  readonly mark: BandMark;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const Glyph = BAND_GLYPH[mark];
  const glyph: IconProps = { color: color(BAND_INK[hue], scheme), size: BAND_MARK_SIZE };
  return (
    <View style={[styles.band, styles[HUE_STYLE[hue].band]]}>
      <View style={styles.mark}>
        <Glyph {...glyph} />
      </View>
      <Text style={[styles.sentence, styles[HUE_STYLE[hue].sentence]]}>{sentence}</Text>
    </View>
  );
}
