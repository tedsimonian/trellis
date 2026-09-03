import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { StatusRole } from '../../day/card';
import type { Need } from '../../garden/attention';
import { INDEX_PILL_PADDING_X } from '../../garden/rows';
import { textStyle, useScheme, useThemed } from '../../theme';
import { Pressable } from '../pressable';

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
 * **The right of the row is one slot and never two.** A row that wants something
 * says so in a word on its own status surface, and a row that wants nothing says
 * when it next will. The word carries the hue and the hue adds nothing the word
 * did not already say, so kind and urgency stay one axis here as everywhere
 * else. There is no count on any row, because a number on the six things that
 * are perfectly fine is the crowding this tab exists to prevent.
 */

/** The colour role each status hue writes its word in. */
const INK_ROLE: Readonly<Record<StatusRole, Parameters<typeof color>[0]>> = {
  late: 'status.late.ink',
  cold: 'status.cold.ink',
  due: 'status.due.ink',
  growth: 'status.growth.ink',
  rest: 'status.rest.ink',
};

/** The surface each of those words is set on. */
const SURFACE_ROLE: Readonly<Record<StatusRole, Parameters<typeof color>[0]>> = {
  late: 'status.late.surface',
  cold: 'status.cold.surface',
  due: 'status.due.surface',
  growth: 'status.growth.surface',
  rest: 'status.rest.surface',
};

/**
 * The weight a quiet row's name is set in.
 *
 * `.index .sp.quiet .txt b` drops to 500 and to secondary ink, which is how a
 * row below the rule reads as quieter without moving or losing anything. It is
 * the one weight in the app that is not a step of the type scale, because the
 * scale carries the step and not the state.
 */
const QUIET_NAME_WEIGHT = '500';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    meta: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
    // The word on the right of a row that wants something: on its own status
    // surface, which is the pair the sunlight results were measured on. The
    // count badge the system bans is a number on a row that is fine; this is a
    // word on a row that is not, and the system draws it as a pill.
    need: {
      alignItems: 'center',
      borderRadius: tokens.radius.pill,
      flexShrink: 0,
      justifyContent: 'center',
      paddingHorizontal: INDEX_PILL_PADDING_X,
      paddingVertical: tokens.space['2xs'],
    },
    needWord: {
      ...textStyle('label'),
    },
    // What a quiet row says instead: when it will next want something, in muted
    // ink and on nothing. A surface here would put a mark on a thing that is
    // fine, which is the crowding this tab exists to prevent.
    //
    // `counted` and not `label`. The label step is upper case by definition,
    // because it is the step for a kicker or a status word, and this is a date:
    // `garden-scale.html` draws `.index .sp .rest` in mixed case on no transform
    // at all, and a shouted date reads as a warning on a row that is fine.
    rest: {
      ...textStyle('counted'),
      color: color('text.muted', scheme),
      flexShrink: 0,
      textAlign: 'right',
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
 * The one word on the right of a row.
 *
 * A pill where the thing is asking and a bare date where it is not, which are
 * the same slot drawn two ways rather than two slots. Nothing at all where there
 * is neither: on a plant list the name already says where the plant has got to,
 * so a row with no date has nothing left to withhold.
 *
 * @param props.need - What it is asking for, or null.
 * @param props.next - When it will next want something, or null.
 */
function RowTrailing({
  need,
  next,
}: {
  readonly need: Need | null;
  readonly next: string | null;
}): React.JSX.Element | null {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  if (need === null) {
    return next === null ? null : <Text style={styles.rest}>{next}</Text>;
  }
  return (
    <View style={[styles.need, { backgroundColor: color(SURFACE_ROLE[need.role], scheme) }]}>
      <Text style={[styles.needWord, { color: color(INK_ROLE[need.role], scheme) }]}>
        {need.word}
      </Text>
    </View>
  );
}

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
      <RowTrailing need={need} next={next} />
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
