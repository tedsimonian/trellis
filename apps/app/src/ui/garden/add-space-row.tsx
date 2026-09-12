import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { ADD_A_SPACE } from '../../garden/copy';
import { textStyle, useScheme, useThemed } from '../../theme';
import { PlusIcon } from '../icons';
import { Pressable } from '../pressable';

/**
 * The row under an opened space, which is the way in to describing another one.
 *
 * It was the space switcher until 11 September 2026: a control per space beside
 * this one, and the add control last in the row. The captain's playtest of that
 * day replaced the switching half of it with the garden overview, which the tab
 * now opens on at every count above one space, so the only garden that still
 * draws this row is a garden of one and there is nothing in it to switch to.
 * What is left is the add control, which stays because a gardener who has just
 * finished setting up has exactly one space and the overview they would find it
 * on is the screen they are not being shown. See `garden/add-entry.ts`.
 *
 * It is the pill this product draws under a bed, at the touch floor, with the
 * plus and the words on it. The design system draws the add control as a dashed
 * box with the plus inside it and the words underneath, and that box was the
 * drawing this row no longer holds; it is on the `Design system catch-up` list
 * in `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.
 */

/** The gap between the glyph and the words. */
const ADD_GLYPH_GAP = tokens.space.xs;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The pill, at the touch floor rather than at the label chip's own height,
    // because this is a control and there is no drawing here for a shorter one
    // to keep in step with.
    chip: {
      alignItems: 'center',
      backgroundColor: color('bg.sunken', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.pill,
      borderWidth: tokens.border.meaningful,
      flexDirection: 'row',
      gap: ADD_GLYPH_GAP,
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      paddingHorizontal: tokens.space.md,
    },
    chipPressed: {
      backgroundColor: color('bg.raised', scheme),
    },
    // The smallest step the scale declares at the weight the card sets a space
    // name in. `foundations-type.html` keeps 13 for one step on one surface, so
    // the scale wins and the words take the room they need.
    label: {
      ...textStyle('titleSmall'),
      color: color('text.secondary', scheme),
    },
    // `.spacecar` is `padding: 12px var(--gutter) 16px`, so the row is inset by
    // the screen's own gutter like everything else in the block. It holds one
    // control, so it starts at the leading edge rather than filling the width:
    // a control stretched across the screen would read as the primary act of
    // the space above it.
    row: {
      alignItems: 'flex-start',
      paddingHorizontal: tokens.layout.screenGutter,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The row.
 *
 * The mark follows the handler, which is the rule the You screen's rows are
 * built on: a control that promises a destination is drawn only where the
 * destination exists, and this one always has one.
 *
 * @param props.onAdd - What it opens, which is the same flow onboarding runs
 *        with everything that belongs to the account already answered.
 */
export function AddSpaceRow({ onAdd }: { readonly onAdd: () => void }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        onPress={onAdd}
        style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
      >
        <PlusIcon color={color('text.secondary', scheme)} size={tokens.icon.size.sm} />
        <Text style={styles.label}>{ADD_A_SPACE}</Text>
      </Pressable>
    </View>
  );
}
