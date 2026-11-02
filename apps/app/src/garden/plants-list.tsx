import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { SEE_HOW_THIS_PLANT_IS_DOING, WHAT_IS_GROWING_HERE } from './copy';
import type { PlantRow } from './screen';
import { textStyle, useThemed } from '../ui/theme';
import { PlantCard } from './plant-card';

const CARD_GAP = tokens.space.sm;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    cards: {
      gap: CARD_GAP,
    },
    group: {
      gap: CARD_GAP,
    },
    heading: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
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

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function PlantCards({
  plants,
  onOpenPlant,
}: {
  readonly plants: readonly PlantRow[];
  readonly onOpenPlant: ((plantingId: string) => void) | null;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (plants.length === 0) return null;
  return (
    <View style={styles.cards}>
      {plants.map((plant) => (
        <PlantCard
          count={plant.count}
          hint={SEE_HOW_THIS_PLANT_IS_DOING}
          key={plant.plantingId}
          bar={plant.bar}
          look={plant.look}
          name={plant.label}
          need={plant.need}
          ready={plant.ready}
          ended={plant.ended}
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
        <Text accessibilityRole="header" style={styles.headingLabel}>
          {WHAT_IS_GROWING_HERE}
        </Text>
        <View style={styles.headingRule} />
      </View>
      <PlantCards onOpenPlant={onOpenPlant} plants={plants} />
    </View>
  );
}
