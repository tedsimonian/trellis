import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { Need } from '../../garden/attention';
import { textStyle, useThemed } from '../../theme';
import { Pressable } from '../pressable';
import { QUIET_NAME_WEIGHT, TrailingWord } from './trailing-word';

/**
 * One row of the Garden tab: a name, a line under it, and one word on the right.
 *
 * The tab draws this row about two different things and it is one component
 * rather than two. On the index each row is a space, and inside a space each row
 * is a plant; both answer the same question, which is what this is and whether
 * it wants me, and both are read in the same sweep down a list. Two copies of
 * one row is how two surfaces come to disagree about the same garden, which is
 * the argument `ui/purpose-choices.tsx` already makes about a closed question.
 *
 * **It opens with words.** Every row on this tab began with a drawing of the
 * place until 3 September 2026, and the captain's playtest that day found the
 * tab hard to read and hard to navigate and named the drawings first: they take
 * up too much space and do not match the design system. So the drawing is gone
 * and the width it took is width the line under the name now gets, which
 * `garden/rows.ts` spends on naming more of a bed's crops before it counts the
 * rest.
 *
 * **The right of the row is one slot and never two**, and `trailing-word.tsx`
 * is that slot: a row that wants something says so in a word on its own status
 * surface, and a row that wants nothing says when it next will. It is a module
 * of its own because the card on the garden overview draws the same slot about
 * the same garden. There is no count on any row, because a number on the six
 * things that are perfectly fine is the crowding this tab exists to prevent.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    meta: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
    row: {
      alignItems: 'center',
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space.sm,
      minHeight: tokens.touch.control,
      paddingVertical: tokens.space.xs,
    },
    rowBody: {
      flexGrow: 1,
      flexShrink: 1,
      gap: tokens.space['2xs'],
    },
    rowPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    rowName: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    rowNameQuiet: {
      color: color('text.secondary', scheme),
      fontWeight: QUIET_NAME_WEIGHT,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The row.
 *
 * A `View` where nothing is wired behind it and a control where something is,
 * which is the rule `PickRow` already keeps one tab over: a mark that promises a
 * destination is drawn only where the destination exists, and here the mark is
 * the press itself.
 *
 * @param props.name - What the row is about, which is its heading.
 * @param props.meta - The one line under it, or null where there is nothing to
 *        say. Held to one line, because a row that takes a second one pushes
 *        every row below it down the screen: what the row says is capped where
 *        it is written, and this is the floor under that.
 * @param props.need - What it is asking for, or null.
 * @param props.next - When it will next want something, or null.
 * @param props.quiet - True where the system sets the name lighter, which is a
 *        row below the index's own rule.
 * @param props.hint - What a screen reader hears about where the row leads.
 * @param props.onPress - What tapping it does, or null where nothing is wired.
 */
export function GardenRow({
  name,
  meta,
  need = null,
  next = null,
  quiet = false,
  hint,
  onPress = null,
}: {
  readonly name: string;
  readonly meta: string | null;
  readonly need?: Need | null;
  readonly next?: string | null;
  readonly quiet?: boolean;
  readonly hint?: string;
  readonly onPress?: (() => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const body = (
    <>
      <View style={styles.rowBody}>
        <Text style={[styles.rowName, quiet && styles.rowNameQuiet]}>{name}</Text>
        {meta === null ? null : (
          <Text numberOfLines={1} style={styles.meta}>
            {meta}
          </Text>
        )}
      </View>
      <TrailingWord need={need} next={next} />
    </>
  );

  if (onPress === null) return <View style={styles.row}>{body}</View>;

  return (
    <Pressable
      accessibilityHint={hint}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      {body}
    </Pressable>
  );
}
