import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import type { Run } from '../day/frost';
import { textStyle, useScheme, useThemed } from '../theme';
import { FrostIcon } from './icons';

/**
 * How the product marks a frost: in the frost colour, beside the frost glyph,
 * and never by the number alone.
 *
 * A figure below freezing reads `-2°C` to one gardener and `28°F` to another,
 * and 28 carries none of the alarm minus does. So the figure takes the frost
 * colour wherever it stands, and the surface it stands on carries the glyph with
 * the word beside it. The icon set is explicit that this is a pair rather than a
 * choice: an icon may replace a word only for back, close and camera, and frost
 * is named among the four that always carry their word as well.
 *
 * Everything here draws and decides nothing. `day/frost.ts` is what works out
 * which figures are below freezing, and it does it from the stored value.
 */

/**
 * The glyph's size on a statusline, which the shared component stylesheet states
 * as 15px beside its 13px text.
 *
 * Off the icon scale, whose smallest step is 20dp, and it belongs with the
 * carousel chip's 16dp glyph in the small set of numbers the design system draws
 * and carries no token for. A step of the icon scale here would stand taller
 * than the line it sits on.
 */
const STATUS_GLYPH_SIZE = 15;

/** The glyph's size beside body text, which is the smallest step the icon scale states. */
const SENTENCE_GLYPH_SIZE = tokens.icon.size.sm;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The design system's cold statusline: a glyph, then the word it confirms,
    // at the kicker step and in the frost ink.
    line: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space['2xs'],
    },
    sentence: {
      ...textStyle('bodyMedium'),
      color: color('status.cold.ink', scheme),
      flexShrink: 1,
    },
    word: {
      ...textStyle('label'),
      color: color('status.cold.ink', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The frost glyph beside the word that names it.
 *
 * The statusline the design system draws under a card's prose, which is where a
 * surface says what weather it is talking about. It is the glyph half of the
 * mark: the figure itself takes the frost colour where it stands in the
 * sentence above.
 *
 * @param props.word - The word naming the weather, which the copy owns.
 */
export function FrostTag({ word }: { readonly word: string }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.line}>
      <FrostIcon color={color('status.cold.ink', scheme)} size={STATUS_GLYPH_SIZE} />
      <Text style={styles.word}>{word}</Text>
    </View>
  );
}

/**
 * A whole sentence about a frost: the glyph, then the words, all in the frost ink.
 *
 * The same statusline at the body step, for a line that is a sentence rather
 * than a status word. The sentence names frost in words itself, so the glyph is
 * confirming what is already written rather than carrying it.
 *
 * @param props.sentence - The sentence, which the copy owns and which names frost.
 */
export function FrostSentence({ sentence }: { readonly sentence: string }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.line}>
      <FrostIcon color={color('status.cold.ink', scheme)} size={SENTENCE_GLYPH_SIZE} />
      <Text style={styles.sentence}>{sentence}</Text>
    </View>
  );
}

/**
 * A sentence with its below-freezing figures drawn in the frost colour.
 *
 * One `Text` with nested ones inside it rather than a row of them, so the
 * sentence still wraps as a sentence and the marked figure cannot be pushed onto
 * a line of its own.
 *
 * @param props.runs - The sentence split by `markFreezing`, in order.
 * @param props.style - The surface's own style for this piece of prose.
 */
export function FrostMarkedText({
  runs,
  style,
}: {
  readonly runs: readonly Run[];
  readonly style: StyleProp<TextStyle>;
}): React.JSX.Element {
  const scheme = useScheme();
  return (
    <Text style={style}>
      {runs.map((run, index) =>
        run.freezing ? (
          <Text
            key={`${String(index)}:${run.text}`}
            style={{ color: color('status.cold.ink', scheme) }}
          >
            {run.text}
          </Text>
        ) : (
          run.text
        ),
      )}
    </Text>
  );
}
