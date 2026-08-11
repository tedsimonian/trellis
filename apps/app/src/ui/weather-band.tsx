import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useScheme, useThemed } from '../theme';
import { QuestionIcon } from './icons';

/**
 * The design system's band: a glyph, then one sentence, on a status surface
 * inside a status line.
 *
 * It is the component the system reaches for when a surface has to state a fact
 * the gardener did not ask about and cannot act on. That is why it is a band
 * across the width rather than a card: a card would read as a job.
 *
 * The system's shared stylesheet gives it three tones, `cold`, `rest` and
 * `due`. Only `rest` is drawn here, because rest is the tone for a fact with no
 * weather and no urgency in it, and it is the only one a surface in this app
 * has needed. The other two arrive with the surface that needs them rather than
 * being written on speculation.
 */

/**
 * The glyph's size beside the band's text, which is the smallest step of the
 * icon scale and exactly what the system's own stylesheet draws.
 */
const BAND_GLYPH_SIZE = tokens.icon.size.sm;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    band: {
      alignItems: 'center',
      alignSelf: 'stretch',
      backgroundColor: color('status.rest.surface', scheme),
      borderColor: color('status.rest.line', scheme),
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space.xs,
      paddingHorizontal: tokens.space.sm,
      paddingVertical: tokens.space.xs,
    },
    sentence: {
      ...textStyle('bodyMedium'),
      color: color('status.rest.ink', scheme),
      // So a long sentence wraps inside the band rather than pushing the glyph
      // off the front of it.
      flexShrink: 1,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * One quiet fact, stated and left alone.
 *
 * @param props.sentence - The fact, which the copy owns.
 * @returns The band, in the resting tone.
 */
export function RestBand({ sentence }: { readonly sentence: string }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.band}>
      <QuestionIcon color={color('status.rest.ink', scheme)} size={BAND_GLYPH_SIZE} />
      <Text style={styles.sentence}>{sentence}</Text>
    </View>
  );
}
