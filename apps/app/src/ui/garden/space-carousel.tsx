import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { G, Rect } from 'react-native-svg';

import { ADD_A_SPACE } from '../../garden/copy';
import type { PlotScene } from '../../garden/plot';
import { carouselCardWidth, carouselThumbWidth } from '../../garden/scale';
import type { SpaceCard } from '../../garden/screen';
import { textStyle, useScheme, useThemed } from '../../theme';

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
 * The current card is marked in ink and never in colour: a bar above it and a
 * full-contrast name. Colour in this system means a kind of pressure, and which
 * space you happen to be looking at is not one.
 */

/** The card width the design system draws, on the frame it draws it in. */
const DESIGN_ROW_WIDTH = 348;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    add: {
      alignItems: 'center',
      borderColor: color('border.strong', scheme),
      borderRadius: tokens.radius.sm,
      borderStyle: 'dashed',
      borderWidth: tokens.border.hairline,
      gap: tokens.space['2xs'],
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      padding: tokens.space.xs,
    },
    addLabel: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      textAlign: 'center',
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
    // The mark on the space being looked at. The same bar the tab bar uses, at
    // the one line weight in this system that carries state.
    mark: {
      alignSelf: 'stretch',
      borderRadius: tokens.radius.pill,
      height: tokens.border.strong,
    },
    markCurrent: {
      backgroundColor: color('text.primary', scheme),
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
    row: {
      gap: tokens.touch.gap,
      paddingHorizontal: tokens.space.md,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The shape of one space, with nothing growing in it.
 *
 * The containers only, in a single tone, because at this size the difference
 * between timber and terracotta is smaller than a pixel and the difference
 * between one arrangement of beds and another is not.
 */
function Thumbnail({
  scene,
  width,
}: {
  readonly scene: PlotScene;
  readonly width: number;
}): React.JSX.Element {
  const scheme = useScheme();
  return (
    <Svg
      height={(width * scene.height) / scene.width}
      opacity={tokens.theme.sceneOpacity[scheme]}
      viewBox={`0 0 ${scene.width} ${scene.height}`}
      width={width}
    >
      <Rect fill={tokens.color.neutral['paper-200']} height={scene.height} width={scene.width} />
      <G>
        {scene.containers.map((container) => (
          <Rect
            fill={tokens.color.earth.soilDry}
            height={container.height}
            key={container.key}
            rx={tokens.radius.xs}
            transform={`translate(${container.x} ${container.y})`}
            width={container.width}
          />
        ))}
      </G>
    </Svg>
  );
}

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
      <View style={[styles.mark, card.current && styles.markCurrent]} />
      <Thumbnail scene={card.scene} width={carouselThumbWidth(width)} />
      <Text numberOfLines={1} style={[styles.name, card.current && styles.nameCurrent]}>
        {card.name}
      </Text>
      <Text numberOfLines={1} style={styles.meta}>
        {card.meta}
      </Text>
    </Pressable>
  );
}

/**
 * The last card in the row, which is drawn and does nothing yet.
 *
 * Its destination is the four questions a new space is described by, and those
 * are not drawn. So it is a card and not a control: dashed rather than filled,
 * and not pressable, in the same way the counted line on the Tasks screen states
 * its number without leading anywhere. A control that answered nothing would be
 * worse than a card that states what will go here.
 */
function AddSpaceCard({ width }: { readonly width: number }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={[styles.add, { width }]}>
      <Text style={styles.addLabel}>{ADD_A_SPACE}</Text>
    </View>
  );
}

/**
 * The row of cards.
 *
 * @param props.cards - One per space, with the current one marked.
 * @param props.onOpen - What tapping a card that is not the current one does.
 */
export function SpaceCarousel({
  cards,
  onOpen,
}: {
  readonly cards: readonly SpaceCard[];
  readonly onOpen: (spaceId: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  // The row is the width of the phone, so the card width is worked out from the
  // phone rather than fixed. Exactly four cards fit any screen, which is what
  // the rung above the carousel rests on; on the frame the design system draws
  // in, that arithmetic lands on the width it drew.
  const { width } = useWindowDimensions();
  const cardWidth = carouselCardWidth(width || DESIGN_ROW_WIDTH);

  return (
    <ScrollView
      contentContainerStyle={styles.row}
      horizontal
      showsHorizontalScrollIndicator={false}
    >
      {cards.map((card) => (
        <SpaceCardView card={card} key={card.spaceId} onOpen={onOpen} width={cardWidth} />
      ))}
      <AddSpaceCard width={cardWidth} />
    </ScrollView>
  );
}
