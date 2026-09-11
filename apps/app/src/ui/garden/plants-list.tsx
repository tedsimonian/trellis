import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { SEE_HOW_THIS_PLANT_IS_DOING, WHAT_IS_GROWING_HERE } from '../../garden/copy';
import type { PlantRow } from '../../garden/screen';
import { textStyle, useThemed } from '../../theme';
import { GardenRow } from './garden-row';

/**
 * What is growing in one bed, as a heading and a row per plant.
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
 * it: a heading with a rule across the rest of the line, and `GardenRow` under
 * it carrying the name, where the plant stands, and the press that opens it.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The heading and the rows under it, at the step the index puts between its
    // own heading and the first row of a group. The rows carry the rule between
    // them, so there is no gap of their own to set.
    group: {
      gap: tokens.space['2xs'],
    },
    // A word and a rule across the rest of the line, which is the division the
    // index already draws over each of its groups and the diary draws over each
    // month. A heading with nothing beside it reads as a row rather than as a
    // division, and this one stands over rows of exactly that shape.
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
 * The rows are uncapped and unfolded. A plant is what a tap acts on, so a cap
 * would leave one unreachable while its neighbour was reached, which is the
 * captain's decision of 9 August 2026; and a list of forty single lines is a
 * list rather than the wall of wrapped chips the fold was buying its way out of.
 *
 * @param props.plants - One row per plant, in the order they were planted.
 * @param props.onOpenPlant - What tapping a row does, or null where nothing has
 *        wired the plant screen behind it. The press is the row's only mark, so
 *        a row that leads nowhere is drawn as the statement it is.
 * @returns The heading and the rows, or nothing at all where the bed holds
 *        nothing: a heading over no rows is a claim about a garden that is not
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
        <GardenRow
          hint={SEE_HOW_THIS_PLANT_IS_DOING}
          key={plant.plantingId}
          meta={plant.where}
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
        />
      ))}
    </View>
  );
}
