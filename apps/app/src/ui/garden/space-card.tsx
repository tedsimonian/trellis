import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { StatusRole } from '../../day/card';
import type { Need } from '../../garden/attention';
import { ADD_A_SPACE } from '../../garden/copy';
import { INDEX_PILL_PADDING_X } from '../../garden/rows';
import { textStyle, useScheme, useThemed } from '../../theme';
import { PlusIcon } from '../icons';
import { Pressable } from '../pressable';

/**
 * One space on the garden overview, as a card.
 *
 * The captain's playtest of 11 September 2026 asked for the Garden tab to open
 * on "an overview or dashboard of all garden spaces, in card format, with a add
 * space card in there as well". So the overview is a column of cards rather
 * than the column of ruled rows it drew until that day, and the last of them
 * adds a space.
 *
 * **A card says enough to choose between spaces at a glance and no more.** The
 * name, what is actually in it, and the one word that says whether it wants the
 * gardener today. That is the same three pieces the row it replaces carried,
 * because the question a gardener opens this screen with has not changed: which
 * of my beds do I go to. Adding anything else is the crowding the playtest of 3
 * September 2026 refused one shape earlier.
 *
 * It is `.card` from the design system's own stylesheet rather than a shape
 * invented here: `bg.raised` on a hairline boundary at `radius.md`, raised off
 * the canvas, with the heading at `titleMedium` and the line under it at
 * `bodyMedium` in secondary ink. What the card does not publish is a card that
 * is a control and a card that adds one, and both are staged in
 * `docs/design-requests/2026-09-11-a-garden-overview-of-cards.md`.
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
 * How many lines the line under a name is allowed.
 *
 * One, which is the floor `garden/rows.ts` writes that line against: it names
 * as many of a bed's crops as fit the track it is given and counts the rest, so
 * a second line would be the card drawing a sentence the rule already decided
 * not to write.
 */
const META_LINES = 1;

/**
 * The weight a quiet card's name is set in.
 *
 * `.index .sp.quiet .txt b` drops to 500 and to secondary ink, which is how a
 * card below the rule reads as quieter without moving or losing anything. It is
 * the one weight in the app that is not a step of the type scale, because the
 * scale carries the step and not the state.
 */
const QUIET_NAME_WEIGHT = '500';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // `.card` is `background: var(--bg-raised); border: 1px solid
    // var(--border-hairline); border-radius: var(--radius-md); padding: 12px
    // 16px 16px`, which is three figures and not one: `space.sm` on top of the
    // heading, `space.md` down both sides, and `space.md` under the last line.
    card: {
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      gap: tokens.space['2xs'],
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.space.md,
      paddingTop: tokens.space.sm,
    },
    cardPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    // The card that adds a space, which is the last one in the list. A dashed
    // boundary on the canvas rather than a raised surface, which is the mark
    // this product already spends on a box that is an offer rather than a
    // thing: `.spacecar .add` is `2px dashed var(--border-strong)`.
    //
    // A resting bed is dashed where the design system marks one, and the two
    // never meet on this screen: a bed at rest is drawn here exactly as a quiet
    // one is and its own heading carries the whole mark, which is the rule
    // `garden-paused-space.html` settled when the drawing came off the row.
    addCard: {
      alignItems: 'center',
      backgroundColor: color('bg.canvas', scheme),
      borderColor: color('border.strong', scheme),
      borderStyle: 'dashed',
      borderWidth: tokens.border.meaningful,
      flexDirection: 'row',
      gap: tokens.space.xs,
      justifyContent: 'center',
      minHeight: tokens.touch.control,
    },
    addLabel: {
      ...textStyle('titleSmall'),
      color: color('text.secondary', scheme),
    },
    // `.card h5` is 17 over 23 at 600, which is `titleMedium`.
    name: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    nameQuiet: {
      color: color('text.secondary', scheme),
      fontWeight: QUIET_NAME_WEIGHT,
    },
    // The name and whatever the card says on the right of it, on one line.
    head: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    // `.card p` is 15 over 22 in secondary ink, which is `bodyMedium`.
    meta: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    // The word on the right of a card that wants something: on its own status
    // surface, which is the pair the sunlight results were measured on.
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
    // What a quiet card says instead: when it will next want something, in
    // muted ink and on nothing. A surface here would put a mark on a bed that
    // is fine, which is the crowding this tab exists to prevent.
    next: {
      ...textStyle('counted'),
      color: color('text.muted', scheme),
      flexShrink: 0,
      textAlign: 'right',
    },
    nameBox: {
      flexGrow: 1,
      flexShrink: 1,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The one word on the right of a card.
 *
 * A pill where the bed is asking and a bare date where it is not, which are the
 * same slot drawn two ways rather than two slots.
 *
 * @param props.need - What it is asking for, or null.
 * @param props.next - When it will next want something.
 */
function CardTrailing({
  need,
  next,
}: {
  readonly need: Need | null;
  readonly next: string;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  if (need === null) return <Text style={styles.next}>{next}</Text>;
  return (
    <View style={[styles.need, { backgroundColor: color(SURFACE_ROLE[need.role], scheme) }]}>
      <Text style={[styles.needWord, { color: color(INK_ROLE[need.role], scheme) }]}>
        {need.word}
      </Text>
    </View>
  );
}

/**
 * One space, as the card that opens it.
 *
 * @param props.name - What the gardener calls the bed.
 * @param props.meta - What is in it, held to one line.
 * @param props.need - What it is asking for today, or null.
 * @param props.next - When it will next want something.
 * @param props.quiet - True below the rule, where the system sets the name lighter.
 * @param props.onPress - What tapping it does, which is open the space.
 */
export function SpaceCardView({
  name,
  meta,
  need,
  next,
  quiet,
  onPress,
}: {
  readonly name: string;
  readonly meta: string | null;
  readonly need: Need | null;
  readonly next: string;
  readonly quiet: boolean;
  readonly onPress: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.head}>
        <View style={styles.nameBox}>
          <Text style={[styles.name, quiet && styles.nameQuiet]}>{name}</Text>
        </View>
        <CardTrailing need={need} next={next} />
      </View>
      {meta === null ? null : (
        <Text numberOfLines={META_LINES} style={styles.meta}>
          {meta}
        </Text>
      )}
    </Pressable>
  );
}

/**
 * The last card in the list, which opens the steps a new space is described by.
 *
 * The captain asked for it among the cards rather than under them, and that is
 * what makes the space view able to drop the row it draws for the same flow: a
 * gardener on the overview has the way in in front of them.
 *
 * The mark follows the handler, which is the rule the You screen's rows are
 * built on: a control that promises a destination is drawn only where the
 * destination exists, and this one always has one.
 *
 * @param props.onAdd - What it opens, which is the same flow onboarding runs
 *        with everything that belongs to the account already answered.
 */
export function AddSpaceCard({ onAdd }: { readonly onAdd: () => void }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onAdd}
      style={({ pressed }) => [styles.card, styles.addCard, pressed && styles.cardPressed]}
    >
      <PlusIcon color={color('text.secondary', scheme)} size={tokens.icon.size.sm} />
      <Text style={styles.addLabel}>{ADD_A_SPACE}</Text>
    </Pressable>
  );
}
