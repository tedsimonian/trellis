import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { SEE_HOW_THIS_PLANT_IS_DOING, WHAT_IS_GROWING_HERE } from '../../garden/copy';
import type { PlantRow } from '../../garden/screen';
import { textStyle, useThemed } from '../../theme';
import { PlantCard } from './plant-card';

/**
 * What is growing in one bed, as a heading and a card per plant.
 *
 * It was the space screen's own drawing until 11 September 2026, and it is one
 * drawing with two readers now, because the captain played the add-a-plant view
 * that day and met the same list drawn a second way: "Highlight the section more
 * with what is currently growing more, right now it is hard to read and even
 * recognize it is what is currently growing. Also make the items clickable and
 * have them bring you to the correct plant view."
 *
 * What that screen drew instead was a wrapped row of filled pills with no
 * heading over it and no press on any of them, so the one thing a gardener
 * needed to recognise was the one thing nothing marked. This is the shape the
 * product already publishes for the same question, so nothing was invented for
 * it: a heading with a rule across the rest of the line, and a card under it
 * carrying the name, the count, where the plant stands, and the press that
 * opens it.
 *
 * **The rows became cards the same day**, on the captain's playtest of the
 * opened space: "Under the 'what is growing here' it is bare, and needs to have
 * its ui adjusted to make it more pleasing and useful to the user. Make them
 * cards instead with basic information on the plant." So both readers moved
 * together, which is the whole reason this is one module: a bed's own plants and
 * the same bed's plants read from the screen that adds one more cannot be drawn
 * two ways.
 */

/**
 * The step between any two cards in the list.
 *
 * `space.sm`, read from `ui/garden/space-index.tsx`, which is the other list of
 * cards this tab draws and which carries the reasoning: the rows this list drew
 * until 11 September 2026 sat at `space.2xs`, because each carried a hairline of
 * its own and the hairline was the division; a card carries its own boundary, so
 * the division is the gap.
 */
const CARD_GAP = tokens.space.sm;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The heading and the cards under it, at the step the overview puts between
    // any two of its own cards.
    group: {
      gap: CARD_GAP,
    },
    // A word and a rule across the rest of the line, which is the division the
    // index already draws over each of its groups and the diary draws over each
    // month. A heading with nothing beside it reads as a row rather than as a
    // division.
    heading: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    // `labelSmall`, which is what `garden-scale.html` draws a group heading on
    // the garden at and is the type floor.
    headingLabel: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    headingRule: {
      backgroundColor: color('border.hairline', scheme),
      flexGrow: 1,
      flexShrink: 1,
      height: tokens.border.hairline,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The plants in one bed, drawn.
 *
 * The cards are uncapped and unfolded. A plant is what a tap acts on, so a cap
 * would leave one unreachable while its neighbour was reached, which is the
 * captain's decision of 9 August 2026; and a list of forty cards is a list
 * rather than the wall of wrapped chips the fold was buying its way out of.
 *
 * @param props.plants - One card per plant, in the order they were planted.
 * @param props.onOpenPlant - What tapping a card does, or null where nothing has
 *        wired the plant screen behind it. The chevron follows that handler, so
 *        a card that leads nowhere is drawn as the statement it is.
 * @returns The heading and the cards, or nothing at all where the bed holds
 *        nothing: a heading over no cards is a claim about a garden that is not
 *        true, which is `PlantGroups`' own rule said about this list.
 */
export function PlantsList({
  plants,
  onOpenPlant,
}: {
  readonly plants: readonly PlantRow[];
  readonly onOpenPlant: ((plantingId: string) => void) | null;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (plants.length === 0) return null;
  return (
    <View style={styles.group}>
      <View style={styles.heading}>
        <Text style={styles.headingLabel}>{WHAT_IS_GROWING_HERE}</Text>
        <View style={styles.headingRule} />
      </View>
      {plants.map((plant) => (
        <PlantCard
          count={plant.count}
          hint={SEE_HOW_THIS_PLANT_IS_DOING}
          key={plant.plantingId}
          name={plant.label}
          need={plant.need}
          next={plant.next}
          onPress={
            onOpenPlant === null
              ? null
              : () => {
                  onOpenPlant(plant.plantingId);
                }
          }
          where={plant.where}
        />
      ))}
    </View>
  );
}
