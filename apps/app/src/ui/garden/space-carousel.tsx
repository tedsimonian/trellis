import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ADD_A_SPACE } from '../../garden/copy';
import { carouselCardWidth, carouselThumbWidth } from '../../garden/scale';
import type { SpaceCard } from '../../garden/screen';
import { useReadingMeasure } from '../../layout/use-width';
import { textStyle, useScheme, useThemed } from '../../theme';
import { PlusIcon } from '../icons';
import { Pressable } from '../pressable';
import { SpaceThumbnail } from './space-thumbnail';

/**
 * The space carousel: a row of drawn cards under the plot, and the way between
 * two or three spaces.
 *
 * Cards rather than a dropdown or a segmented control, because a space is a
 * place and a place has a shape. The shape on the card is the same shape as the
 * plot above it, so a gardener recognises the greenhouse without reading its
 * name, which is the whole reason the switcher is drawn at all.
 *
 * The card carries no plants and no ring. A thumbnail is far below the size at
 * which one growth stage can be told from the one before it, so a glyph there
 * would be decoration claiming to be information; the count under the card is
 * the fact the drawing is too small to carry. There is no badge on any card
 * either, here or anywhere else in this product.
 *
 * The current card is marked in ink and never in colour: the frame the system
 * draws around every thumbnail changes from hairline to full-contrast ink, and
 * the name goes with it. A mark that is a state on an element already drawn is
 * the system's own; an extra element above the card would be a second thing that
 * appears and disappears, and it would say with a bar what the tab bar's bar
 * already says about something else.
 */

/**
 * The track the design system draws the row of cards in, in dp.
 *
 * `.spacecar` is `padding: 12px var(--gutter) 16px` inside the 412dp reference
 * phone, so the track is `layout.readingColumnMax`, and a card on it is exactly
 * 79dp. It is the fallback for the one frame in which a window has no width
 * yet, and never the row's real width, which is read from the window.
 */
const DESIGN_ROW_WIDTH = tokens.layout.readingColumnMax;

/**
 * How many lines a card's name is allowed.
 *
 * Two, because the system's own row wraps every one of them: "Back beds",
 * "Kitchen sill" and "Add a space" are each drawn over two lines in a 73dp
 * card, and the row is aligned at the top so cards of different heights sit
 * level. One line would truncate almost every real space name.
 */
const NAME_LINES = 2;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The card that adds a space: the system's dashed box with the plus inside
    // it, and the words underneath in the same place every other card puts its
    // name. Two dp, because the dashed line is the whole of the shape.
    add: {
      alignItems: 'center',
      borderColor: color('border.strong', scheme),
      borderRadius: tokens.radius.sm,
      borderStyle: 'dashed',
      borderWidth: tokens.border.meaningful,
      justifyContent: 'center',
    },
    card: {
      borderRadius: tokens.radius.sm,
      gap: tokens.space['2xs'],
      minHeight: tokens.touch.min,
      padding: tokens.space.xs,
    },
    cardPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    // The two lines under a thumbnail, and neither is a label. The system draws
    // the name at 13/600 and the count under it at 12/400 in `text.secondary`,
    // both in sentence case: "5 plants", never "5 PLANTS". Neither size is a
    // step of this scale and both sit under the outdoor floor of 15, so each
    // takes the nearest step at or above the floor and keeps the system's own
    // weight and colour relationship: a 600 name over a 400 count.
    meta: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    name: {
      ...textStyle('titleMedium'),
      color: color('text.secondary', scheme),
    },
    nameCurrent: {
      color: color('text.primary', scheme),
    },
    // `.spacecar` is `gap: var(--space-carousel-gap); padding: 12px
    // var(--gutter) 16px`, so the row is inset by the screen's own gutter like
    // everything else in the block and not by the `md` step it had been drawing.
    // That inset is what makes the track the reading measure, which is what
    // lands a card on the 79dp the design system publishes.
    row: {
      alignItems: 'flex-start',
      gap: tokens.touch.gap,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // The frame around the drawing, which is also the mark on the space being
    // looked at. Two dp, so the edge survives against the canvas in both themes.
    thumb: {
      backgroundColor: color('bg.sunken', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.meaningful,
      overflow: 'hidden',
    },
    thumbCurrent: {
      borderColor: color('text.primary', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** One space, as a card. */
function SpaceCardView({
  card,
  width,
  onOpen,
}: {
  readonly card: SpaceCard;
  readonly width: number;
  readonly onOpen: (spaceId: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const thumbWidth = carouselThumbWidth(width);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: card.current }}
      onPress={() => {
        onOpen(card.spaceId);
      }}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.cardPressed]}
    >
      {/*
        The width comes from the block the row is drawn in, so the rule the rung
        rests on stays true on every screen, and the height follows it at the one
        shape the system gives every box that holds a drawing. Neither is a
        declared number.
      */}
      <SpaceThumbnail
        height={thumbWidth / tokens.layout.drawnBoxAspect}
        scene={card.scene}
        style={[styles.thumb, card.current && styles.thumbCurrent]}
        width={thumbWidth}
      />
      <Text numberOfLines={NAME_LINES} style={[styles.name, card.current && styles.nameCurrent]}>
        {card.name}
      </Text>
      <Text numberOfLines={1} style={styles.meta}>
        {card.meta}
      </Text>
    </Pressable>
  );
}

/**
 * The last card in the row, which opens the six steps a new space is described by.
 *
 * A control now, and drawn the way the system draws it: the dashed box with the
 * plus inside it and the words underneath, in the same place every other card
 * puts its name. It became one the day the flow behind it existed;
 * `garden-plot.html` had always said what it does, which is "the same flow
 * onboarding runs, with everything that belongs to the account already
 * answered".
 *
 * The mark follows the handler, which is the rule the You screen's rows are
 * built on: a card that promises a destination is drawn as a control only where
 * the destination exists.
 */
function AddSpaceCard({
  width,
  onAdd,
}: {
  readonly width: number;
  readonly onAdd: () => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const boxWidth = carouselThumbWidth(width);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onAdd}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.cardPressed]}
    >
      <View
        style={[styles.add, { height: boxWidth / tokens.layout.drawnBoxAspect, width: boxWidth }]}
      >
        <PlusIcon color={color('text.secondary', scheme)} size={tokens.icon.size.md} />
      </View>
      <Text numberOfLines={NAME_LINES} style={styles.name}>
        {ADD_A_SPACE}
      </Text>
    </Pressable>
  );
}

/**
 * The row of cards.
 *
 * @param props.cards - One per space, with the current one marked. Empty where
 *        the garden holds one space and the row is the add card alone. See
 *        `garden/add-entry.ts`.
 * @param props.onOpen - What tapping a card that is not the current one does.
 * @param props.onAdd - What the last card does, which is open the six steps.
 */
export function SpaceCarousel({
  cards,
  onOpen,
  onAdd,
}: {
  readonly cards: readonly SpaceCard[];
  readonly onOpen: (spaceId: string) => void;
  readonly onAdd: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  // The track is the reading measure and not the window, because the row sits
  // in the same capped block as everything else on the tab. Exactly four cards
  // fit it at every width, which is what the rung above the carousel rests on:
  // 79dp from the reference phone up and 66 at the 360dp floor. Fed the window
  // it gave 89 on the reference phone and 163 on an unfolded panel.
  const measure = useReadingMeasure();
  const cardWidth = carouselCardWidth(measure || DESIGN_ROW_WIDTH);

  return (
    <ScrollView
      contentContainerStyle={styles.row}
      horizontal
      showsHorizontalScrollIndicator={false}
    >
      {cards.map((card) => (
        <SpaceCardView card={card} key={card.spaceId} onOpen={onOpen} width={cardWidth} />
      ))}
      <AddSpaceCard onAdd={onAdd} width={cardWidth} />
    </ScrollView>
  );
}
