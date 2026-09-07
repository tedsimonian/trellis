import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { ADD_A_SPACE } from '../../garden/copy';
import type { SpaceCard } from '../../garden/screen';
import { textStyle, useScheme, useThemed } from '../../theme';
import { PlusIcon } from '../icons';
import { Pressable } from '../pressable';

/**
 * The space switcher: one control per space, and the way between two or three
 * of them.
 *
 * **It says which places there are and which one is open, and nothing else.**
 * Each space was a drawn card with a count under it until 3 September 2026, on
 * the argument that a place has a shape and a gardener should recognise the
 * greenhouse without reading its name. The captain's playtest of that day
 * refused the drawings across the whole tab: they take up too much space and do
 * not match the design system. What a switcher is for survives that intact,
 * because the name is what a gardener is choosing between, and what is in each
 * bed is on the bed itself and on the index.
 *
 * The count under the name went with the drawing rather than in spite of it. A
 * row of three counts is three facts about beds the gardener is not looking at,
 * which is what the same playtest meant by too much shown at once, and the bed
 * they do open states its own.
 *
 * The current space is marked in ink and never in colour, which is the one rule
 * the card states about this row that a drawing was not needed for: the boundary
 * goes from hairline to full-contrast ink and the words go with it. There is no
 * badge on any of them, here or anywhere else in this product.
 */

/**
 * How many lines a space's own name is allowed.
 *
 * One. A control sized to its own words has no reason to wrap, and the row
 * scrolls where three names are long. It was two while the name sat under a card
 * of a fixed drawn width, which is a constraint that went with the drawing.
 */
const NAME_LINES = 1;

/** The gap between the glyph and the words on the one control that carries both. */
const ADD_GLYPH_GAP = tokens.space.xs;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // One space, as a control sized to its own name. The pill this product
    // already draws under a bed, at the touch floor rather than at the label
    // chip's own height, because every one of these is a control and there is no
    // drawing here for a shorter one to keep in step with.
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
    // The space being looked at. Ink on the boundary the row already draws,
    // which is a state on an element that is there rather than a second element
    // that appears and disappears.
    chipCurrent: {
      borderColor: color('text.primary', scheme),
    },
    chipPressed: {
      backgroundColor: color('bg.raised', scheme),
    },
    // A bed at rest, which `garden-paused-space.html` marks with a dashed
    // boundary and nothing else: "this is here, and it is not part of what is
    // going on". The mark this system already spends on a thing that is present
    // and set apart, rather than a new one. Nothing is greyed and nothing is
    // dimmed, because the bed has not gone anywhere.
    //
    // It composes with `chipCurrent` rather than replacing it: the dash says the
    // bed is resting and the ink says which one is open, and a resting bed that
    // is also the open one has to say both.
    chipResting: {
      borderColor: color('border.strong', scheme),
      borderStyle: 'dashed',
    },
    // The smallest step the scale declares at the weight the card sets a space
    // name in. `foundations-type.html` keeps 13 for one step on one surface, so
    // the scale wins and the words take the room they need.
    label: {
      ...textStyle('titleSmall'),
      color: color('text.secondary', scheme),
    },
    labelCurrent: {
      color: color('text.primary', scheme),
    },
    // `.spacecar` is `gap: var(--space-carousel-gap); padding: 12px
    // var(--gutter) 16px`, so the row is inset by the screen's own gutter like
    // everything else in the block. The gap is the step the system puts between
    // any two independent targets.
    row: {
      alignItems: 'center',
      gap: tokens.touch.gap,
      paddingHorizontal: tokens.layout.screenGutter,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * One space, as the control that opens it.
 *
 * @param props.card - The space, and whether it is the one being looked at.
 * @param props.onOpen - What tapping it does.
 */
function SpaceCardView({
  card,
  onOpen,
}: {
  readonly card: SpaceCard;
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
      style={({ pressed }) => [
        styles.chip,
        card.resting && styles.chipResting,
        card.current && styles.chipCurrent,
        pressed && styles.chipPressed,
      ]}
    >
      {/*
        The name goes quiet on a resting bed even where that bed is the one being
        looked at, which is what the card draws: secondary ink, the same
        treatment a quiet row on the index gets. The boundary carries which one
        is open, and the two marks are read together.
      */}
      <Text
        numberOfLines={NAME_LINES}
        style={[styles.label, card.current && !card.resting && styles.labelCurrent]}
      >
        {card.name}
      </Text>
    </Pressable>
  );
}

/**
 * The last control in the row, which opens the five steps a new space is
 * described by.
 *
 * The plus and the words, in the same pill every space beside it takes. The
 * design system draws it as a dashed box with the plus inside it and the words
 * underneath, and that box was the drawing this row no longer holds; the dash
 * itself is spent on a resting bed one control over, so what tells this one
 * apart is the glyph rather than a second meaning for one mark. The box is on
 * the `Design system catch-up` list in
 * `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.
 *
 * The mark follows the handler, which is the rule the You screen's rows are
 * built on: a control that promises a destination is drawn only where the
 * destination exists, and this one always has one.
 *
 * @param props.onAdd - What it opens, which is the same flow onboarding runs
 *        with everything that belongs to the account already answered.
 */
function AddSpaceCard({ onAdd }: { readonly onAdd: () => void }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onAdd}
      style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
    >
      <PlusIcon color={color('text.secondary', scheme)} size={tokens.icon.size.sm} />
      <Text numberOfLines={NAME_LINES} style={styles.label}>
        {ADD_A_SPACE}
      </Text>
    </Pressable>
  );
}

/**
 * The row of controls.
 *
 * @param props.cards - One per space, with the current one marked. Empty where
 *        the garden holds one space and the row is the add control alone. See
 *        `garden/add-entry.ts`.
 * @param props.onOpen - What tapping a space that is not the current one does.
 * @param props.onAdd - What the last control does, which is open the five steps.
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

  return (
    <ScrollView
      contentContainerStyle={styles.row}
      horizontal
      showsHorizontalScrollIndicator={false}
    >
      {cards.map((card) => (
        <SpaceCardView card={card} key={card.spaceId} onOpen={onOpen} />
      ))}
      <AddSpaceCard onAdd={onAdd} />
    </ScrollView>
  );
}
