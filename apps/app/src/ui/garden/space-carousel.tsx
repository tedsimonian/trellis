import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ADD_A_SPACE } from '../../garden/copy';
import { carouselCardWidth } from '../../garden/scale';
import type { SpaceCard } from '../../garden/screen';
import { useContainerWidth } from '../../layout/use-width';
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
 * How many lines a space's own name is allowed.
 *
 * Two, and the row is aligned at the top so cards of different heights sit
 * level. A space name is whatever the gardener typed: "Back yard raised bed"
 * measures 138dp at this step against a 79dp card, so one line would truncate
 * almost every real one.
 *
 * The claim this constant used to carry, that the design system's own row wraps
 * every name including "Add a space", is not true and was measured on
 * 2026-08-20: in `.spacecar`'s own 13/600 not one of the card's four names
 * wraps, because the card gives the whole 79dp to the words and the app was
 * giving 63. See `AddSpaceCard`.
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
    // No padding, because `.spacecar button` has none: the drawing is the card's
    // own width and so are the words under it. The 8dp this carried until
    // 2026-08-20 took a fifth of the card off every name, which is what put "Add
    // a space" on two lines here and on one line in the design system's own row.
    card: {
      borderRadius: tokens.radius.sm,
      gap: tokens.space['2xs'],
      minHeight: tokens.touch.min,
    },
    cardPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    // The two lines under a thumbnail, and neither is a label. The system draws
    // the name at 13/600 and the count under it at 12/400 in `text.secondary`,
    // both in sentence case: "5 plants", never "5 PLANTS". Neither size is a step
    // of this scale, so each takes a whole declared step and keeps the system's
    // own weight and colour relationship: a 600 name over a 400 count.
    //
    // The name is `titleSmall`, which is the smallest step the document declares
    // at that weight. It drew `titleMedium` until 2026-08-20, two steps up rather
    // than one, on a comment claiming an outdoor floor of 15 that
    // `foundations-type.html` does not state: the floor that card states is 12,
    // and 17 is the reading size for instructions rather than a floor for words.
    meta: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    name: {
      ...textStyle('titleSmall'),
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
    // A bed at rest, which `garden-paused-space.html` marks with a dashed
    // boundary on the drawing and nothing else: "this is here, and it is not
    // part of what is going on". The mark this system already spends on the
    // folded panel of quiet containers, on the confirmation card and on a plant
    // that is chosen and not yet in the ground, rather than a new one.
    //
    // The width is this surface's own and only the style and the colour change,
    // so a resting card is the same card with a different edge. The card writes
    // `1px dashed` inline where the row it is drawn on is already two, which
    // reads as the card naming the change rather than restating the width.
    //
    // It composes with `thumbCurrent` rather than replacing it: the dash says
    // the bed is resting and the ink says which card is open, and a resting card
    // that is also the current one has to say both.
    thumbResting: {
      borderColor: color('border.strong', scheme),
      borderStyle: 'dashed',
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
        height={width / tokens.layout.drawnBoxAspect}
        scene={card.scene}
        style={[
          styles.thumb,
          card.resting && styles.thumbResting,
          card.current && styles.thumbCurrent,
        ]}
        width={width}
      />
      {/*
        The name goes quiet on a resting card even where that card is the one
        being looked at, which is what the card draws: `font-weight:500` and
        secondary ink, the same treatment a quiet row on the index gets. The
        drawing carries which card is open, and the two marks are read together.
      */}
      <Text
        numberOfLines={NAME_LINES}
        style={[styles.name, card.current && !card.resting && styles.nameCurrent]}
      >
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
 *
 * **Its label is one line, and it is the one card in the row allowed to be wider
 * than a card.** Walkthrough 5's finding 12: "Add a space" was drawn over two
 * lines, "Add a" over "space", which reads as a control that did not fit rather
 * than as a name that is long. A space name is whatever the gardener typed and
 * has no length, so two lines is right for one; this label is a fixed string of
 * known length and two lines is never right for it.
 *
 * The design system draws all four cards at one width and its own label fits,
 * because it sets the name at 13/600 where the smallest step this scale declares
 * at that weight is 15. Measured on 2026-08-20 in the face the phone draws with:
 * "Add a space" is 71.5dp at the card's 13 and 81.4dp at the scale's 15, against
 * a card of 79. So the drawing keeps the card's width exactly, the words take
 * the 2.4dp more they need, and the row still holds its four without scrolling:
 * three cards, this one and the gaps come to 382dp inside 412.
 *
 * Following the card's 13 instead would put the app on a sentence-case size
 * `foundations-type.html` keeps for one step and one surface, which is the
 * accessibility rule rather than a drawing question, so the scale wins and the
 * card gives up the 2.4dp.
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
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onAdd}
      style={({ pressed }) => [styles.card, { minWidth: width }, pressed && styles.cardPressed]}
    >
      <View style={[styles.add, { height: width / tokens.layout.drawnBoxAspect, width }]}>
        <PlusIcon color={color('text.secondary', scheme)} size={tokens.icon.size.md} />
      </View>
      <Text numberOfLines={1} style={styles.name}>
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
  // The track is the container and not the window, because the row sits in the
  // same block as everything else on the tab and the rail is not part of it.
  // Exactly four cards fit it at every width, which is what the rung above the
  // carousel rests on: 79dp on the reference phone, 66 at the 360dp floor, and
  // 132.75 on the captain's unfolded panel, because a container fills.
  const cardWidth = carouselCardWidth(useContainerWidth());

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
