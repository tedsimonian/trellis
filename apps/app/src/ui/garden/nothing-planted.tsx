import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { NOTHING_PLANTED, NOTHING_PLANTED_SENTENCE } from '../../garden/copy';
import { textStyle, useThemed } from '../../theme';
import { PROSE_MEASURE } from '../prose';

/**
 * What a space with nothing in it says.
 *
 * A space with nothing in it says so and never apologises. The space itself is
 * the empty state: it is already the gardener's, already the right shape, and
 * the only thing missing is a plant, which is why there is no illustration of a
 * place drawn above a place.
 *
 * It is a component of its own because two surfaces say it. The opened space
 * draws it where its list of plants would be, and the setup screen draws it
 * where its list of cards would be, and both are the same claim about the same
 * bed: two drawings of one sentence are two places for it to be corrected in one
 * of them.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      gap: tokens.space['2xs'],
    },
    heading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    sentence: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** The position, and no apology for it. */
export function NothingPlanted(): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.body}>
      <Text style={styles.heading}>{NOTHING_PLANTED}</Text>
      <Text style={styles.sentence}>{NOTHING_PLANTED_SENTENCE}</Text>
    </View>
  );
}
