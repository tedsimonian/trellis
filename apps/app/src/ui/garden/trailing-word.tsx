import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { StatusRole } from '../../day/card';
import type { Need } from '../../garden/attention';
import { INDEX_PILL_PADDING_X } from '../../garden/rows';
import { textStyle, useScheme, useThemed } from '../../theme';

/**
 * The one word on the right of anything the Garden tab draws.
 *
 * A pill where the thing is asking and a bare date where it is not, which are
 * the same slot drawn two ways rather than two slots. Nothing at all where there
 * is neither: on a plant list the name already says where the plant has got to,
 * so a row with no date has nothing left to withhold.
 *
 * **It is one module because it is one slot.** The tab draws it on a ruled row
 * inside a space and on a card on the overview, and the answer it gives is the
 * same answer about the same garden in both places. Two copies of it is how two
 * surfaces come to disagree about the same bed, which is the argument
 * `garden-row.tsx`'s own docblock already makes about the row and the argument
 * `ui/purpose-choices.tsx` makes about a closed question. It became two copies
 * on 11 September 2026, when the overview's rows became cards, and it is one
 * again the same day.
 *
 * The right of the row is one slot and never two: the word carries the hue and
 * the hue adds nothing the word did not already say, so kind and urgency stay
 * one axis here as everywhere else.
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
 * The weight a quiet name is set in, on a row and on a card alike.
 *
 * `.index .sp.quiet .txt b` drops to 500 and to secondary ink, which is how a
 * thing below the rule reads as quieter without moving or losing anything. It is
 * the one weight in the app that is not a step of the type scale, because the
 * scale carries the step and not the state.
 */
export const QUIET_NAME_WEIGHT = '500';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The word on the right of something that wants attention: on its own status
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
    // What a quiet one says instead: when it will next want something, in muted
    // ink and on nothing. A surface here would put a mark on a thing that is
    // fine, which is the crowding this tab exists to prevent.
    //
    // `counted` and not `label`. The label step is upper case by definition,
    // because it is the step for a kicker or a status word, and this is a date:
    // `garden-scale.html` draws `.index .sp .rest` in mixed case on no transform
    // at all, and a shouted date reads as a warning on a thing that is fine.
    rest: {
      ...textStyle('counted'),
      color: color('text.muted', scheme),
      flexShrink: 0,
      textAlign: 'right',
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The word, the date, or nothing.
 *
 * @param props.need - What it is asking for, or null.
 * @param props.next - When it will next want something, or null.
 */
export function TrailingWord({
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
