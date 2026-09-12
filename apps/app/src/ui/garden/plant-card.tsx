import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { Need } from '../../garden/attention';
import { plantCountLabel } from '../../garden/copy';
import { textStyle, useScheme, useThemed } from '../../theme';
import { ChevronIcon } from '../icons';
import { Pressable } from '../pressable';
import { TrailingWord } from './trailing-word';

/**
 * One plant in a bed, as the card that opens it.
 *
 * The captain played the opened space on 11 September 2026 and asked for three
 * things about this list at once. "Under the 'what is growing here' it is bare,
 * and needs to have its ui adjusted to make it more pleasing and useful to the
 * user. Make them cards instead with basic information on the plant. And show
 * that the card is clickable, because currently it is hard to tell that if it is
 * a CTA or just text on the screen with the current UI and UX". And, of the same
 * list: "'What is growing here' Have the plant names listed with a badge next to
 * it showing the number of plants."
 *
 * So the three asks are the three things this card is: the `.card` surface in
 * place of a ruled row, the chevron that says the surface is a way through, and
 * the badge beside the name.
 *
 * **Nothing here is invented.** `.card` is the design system's own, and the
 * figures are the same three the space card on the overview already spends:
 * `space.sm` over the heading, `space.md` down both sides, `space.md` under the
 * last line, on `bg.raised` inside a hairline at `radius.md`. The badge is
 * `.chip` exactly as `ds-shared.css` publishes it, which is `bg.sunken` under
 * `text.secondary` at `radius.pill`, `space.sm` at each end and
 * `layout.labelChipHeight` tall, with the figure on the `counted` step that
 * card's own comment names for it. The chevron is `PickRow`'s mark at
 * `icon.size.sm` in `text.muted`, which is the one mark this product draws for
 * a press that leads somewhere.
 *
 * **The badge is the departure and it is a real one.** `garden-scale.html`
 * states "No per-space badges" and `garden-plot.html` states "One ring and never
 * a badge, one hue and never a count", and both of those are rules about a bed
 * rather than about a plant: what they refuse is a number standing for how much
 * a place wants doing, which is a claim the word on the right of this same card
 * already makes in words. A count of plants is not that claim. It is the figure
 * the plant's own name carried until this day, moved off the words and onto the
 * shape the system publishes for a stated fact, and it is drawn only where the
 * name really was stating one; see `PlantGroup.shownCount`. It is staged in
 * `docs/design-requests/2026-09-11-a-space-that-opens-its-own-settings.md`
 * along with the card and the chevron.
 *
 * **Where the plant stands is the line under its name**, which is the fact a
 * gardener reading a bed of four containers needs and the one thing the row this
 * replaces already said. It is the card's own second line rather than a third
 * thing on the first, because `.card p` is exactly that line.
 *
 * **The badge and the card exchange surfaces under a press.** A card that is
 * being pressed is drawn on `bg.sunken`, which is the badge's own fill, so the
 * pill would dissolve into the card at the moment the gardener is acting on it.
 * The two roles simply swap instead, which separates by exactly the same amount
 * in both palettes because it is the same pair of tones either way. It is the
 * same idea the ringed season control already keeps, where the glyph moves with
 * the ring under a press rather than being left to stand against a boundary that
 * moved without it; what is new here is that a surface swaps with the mark on it
 * rather than both moving one way along the ramp, and the design request asks
 * the system which of the two a chip inside a pressed card should do.
 *
 * **There is a second `PlantCard` and it is a different thing**, private to
 * `screens/onboarding/crops.tsx`, which draws a crop a gardener has not chosen
 * yet with the control that chooses it. This one draws a plant that is already
 * in a bed. Every reference to either in this repository names its own file
 * beside it, which is what keeps the two apart.
 */

/**
 * How big the mark at the far end of a card is, in dp.
 *
 * `icon.size.sm`, read from `PickRow`, which is the one other surface in this
 * product that draws this mark and which already carries the reasoning: the
 * card draws 18, the icon scale's smallest step is 20 and there is nothing
 * below it, so the step is taken rather than the card's own figure.
 */
const CHEVRON_SIZE = tokens.icon.size.sm;

/**
 * How many lines the line under a name is allowed.
 *
 * One, which is the floor `containerNameUnder` writes that line against: it
 * names the bed and the thing in it and nothing else, so a second line would be
 * the card drawing a sentence nothing wrote.
 */
const WHERE_LINES = 1;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // `.card` is `background: var(--bg-raised); border: 1px solid
    // var(--border-hairline); border-radius: var(--radius-md); padding: 12px
    // 16px 16px`, which is three figures and not one.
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
    // `.chip` is `min-height: 32px; padding: 0 12px; border-radius:
    // var(--radius-pill); background: var(--bg-sunken); color:
    // var(--text-secondary)`, whole: the vertical figure really is nought and
    // the height is what holds the pill open.
    badge: {
      alignItems: 'center',
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.pill,
      flexShrink: 0,
      justifyContent: 'center',
      minHeight: tokens.layout.labelChipHeight,
      paddingHorizontal: tokens.space.sm,
    },
    badgePressed: {
      backgroundColor: color('bg.raised', scheme),
    },
    // "Type is the counted step, declared with .t-counted above", which is that
    // stylesheet's own comment over the chip.
    badgeCount: {
      ...textStyle('counted'),
      color: color('text.secondary', scheme),
    },
    // The name, whatever it is asking for, and the mark, on one line.
    head: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    // `.card h5` is 17 over 23 at 600, which is `titleMedium`.
    name: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
      flexShrink: 1,
    },
    // The name and the figure beside it, which is what the captain asked for by
    // that word: the badge belongs to the name rather than to the far end of the
    // card, so it stands at the step the system puts between a word and the mark
    // that qualifies it and the pair grows into whatever room is left.
    nameLine: {
      alignItems: 'center',
      flexDirection: 'row',
      flexGrow: 1,
      flexShrink: 1,
      gap: tokens.space.xs,
    },
    // `.card p` is 15 over 22 in secondary ink, which is `bodyMedium`.
    where: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The card.
 *
 * A `View` where nothing is wired behind it and a control where something is,
 * which is the rule `PickRow` keeps one tab over and the rule the row this
 * replaces kept: a mark that promises a destination is drawn only where the
 * destination exists. So a card with no handler carries no chevron either, and
 * what is left is the same card stating the same three facts.
 *
 * @param props.name - What the plant is and how far it has got, which
 *        `plantRowLabel` writes.
 * @param props.count - How many plants are standing, or null where the name
 *        never stated a figure.
 * @param props.where - Which container it stands in, or null where the bed holds
 *        one and naming it would say the same thing twice.
 * @param props.need - What it is asking for today, or null.
 * @param props.next - When it will next want something, or null.
 * @param props.hint - What a screen reader hears about where the card leads.
 * @param props.onPress - What tapping it does, or null where nothing is wired.
 */
export function PlantCard({
  name,
  count,
  where,
  need,
  next,
  hint,
  onPress,
}: {
  readonly name: string;
  readonly count: number | null;
  readonly where: string | null;
  readonly need: Need | null;
  readonly next: string | null;
  readonly hint: string;
  readonly onPress: (() => void) | null;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);

  const body = (pressed: boolean): React.JSX.Element => (
    <>
      <View style={styles.head}>
        <View style={styles.nameLine}>
          <Text style={styles.name}>{name}</Text>
          {count === null ? null : (
            <View style={[styles.badge, pressed && styles.badgePressed]}>
              <Text accessibilityLabel={plantCountLabel(count)} style={styles.badgeCount}>
                {count}
              </Text>
            </View>
          )}
        </View>
        <TrailingWord need={need} next={next} />
        {onPress === null ? null : (
          <ChevronIcon color={color('text.muted', scheme)} size={CHEVRON_SIZE} />
        )}
      </View>
      {where === null ? null : (
        <Text numberOfLines={WHERE_LINES} style={styles.where}>
          {where}
        </Text>
      )}
    </>
  );

  if (onPress === null) return <View style={styles.card}>{body(false)}</View>;

  return (
    <Pressable
      accessibilityHint={hint}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      {({ pressed }: { readonly pressed: boolean }) => body(pressed)}
    </Pressable>
  );
}
