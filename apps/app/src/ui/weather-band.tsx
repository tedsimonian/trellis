import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useScheme, useThemed } from '../theme';
import { AlertIcon, QuestionIcon, type IconProps } from './icons';

/**
 * The design system's band: a glyph, then one sentence, on a status surface
 * inside a status line.
 *
 * It is the component the system reaches for when a surface has to state a fact
 * the gardener did not ask about and cannot act on. That is why it is a band
 * across the width rather than a card: a card would read as a job.
 *
 * The system's shared stylesheet gives it three tones, `cold`, `rest` and
 * `due`, and `component-states.html` draws two of them: `rest` under a cloud
 * for a fact with no urgency in it, and `due` under an alert for a caution
 * about how certain the product's own figures are. Both are here. `cold` is
 * still absent, and it arrives with the surface that needs it rather than being
 * written on speculation.
 */

/**
 * The glyph's size beside the band's text, which is the smallest step of the
 * icon scale and exactly what the system's own stylesheet draws.
 */
const BAND_GLYPH_SIZE = tokens.icon.size.sm;

/** The two tones the system draws, and the glyph each one carries. */
const TONES = {
  rest: { Glyph: QuestionIcon, ink: 'status.rest.ink' },
  due: { Glyph: AlertIcon, ink: 'status.due.ink' },
} as const;

/** Which tone a band is drawn in. */
type Tone = keyof typeof TONES;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    band: {
      alignItems: 'center',
      alignSelf: 'stretch',
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space.xs,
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
    restBand: {
      backgroundColor: color('status.rest.surface', scheme),
      borderColor: color('status.rest.line', scheme),
    },
    restSentence: {
      color: color('status.rest.ink', scheme),
    },
    sentence: {
      ...textStyle('bodyMedium'),
      // So a long sentence wraps inside the band rather than pushing the glyph
      // off the front of it.
      flexShrink: 1,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** Which pair of styles each tone draws, so the lookup is a table and not a chain. */
const TONE_STYLE = {
  rest: { band: 'restBand', sentence: 'restSentence' },
  due: { band: 'dueBand', sentence: 'dueSentence' },
} as const satisfies Readonly<Record<Tone, { band: string; sentence: string }>>;

/**
 * The band itself.
 *
 * @param props.sentence - The fact, which the copy owns.
 * @param props.tone - Which of the system's tones it is drawn in.
 */
function Band({
  sentence,
  tone,
}: {
  readonly sentence: string;
  readonly tone: Tone;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const { Glyph } = TONES[tone];
  const glyph: IconProps = { color: color(TONES[tone].ink, scheme), size: BAND_GLYPH_SIZE };
  return (
    <View style={[styles.band, styles[TONE_STYLE[tone].band]]}>
      <Glyph {...glyph} />
      <Text style={[styles.sentence, styles[TONE_STYLE[tone].sentence]]}>{sentence}</Text>
    </View>
  );
}

/**
 * One quiet fact, stated and left alone.
 *
 * @param props.sentence - The fact, which the copy owns.
 * @returns The band, in the resting tone.
 */
export function RestBand({ sentence }: { readonly sentence: string }): React.JSX.Element {
  return <Band sentence={sentence} tone="rest" />;
}

/**
 * A caution about how certain a figure the product is already showing really is.
 *
 * The tone `component-states.html` gives a stale forecast, and for the same
 * reason: a number the gardener will act on, which the product knows less about
 * than usual, has to say so where the number is rather than anywhere else.
 *
 * @param props.sentence - The caution, which the copy owns.
 * @returns The band, in the due tone.
 */
export function DueBand({ sentence }: { readonly sentence: string }): React.JSX.Element {
  return <Band sentence={sentence} tone="due" />;
}
