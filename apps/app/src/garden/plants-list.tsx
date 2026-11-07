import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { SEE_HOW_THIS_PLANT_IS_DOING } from './copy';
import type { PlantRow } from './garden-screen-model';
import { PlantCard } from './plant-card';
import { ShownAnchor } from './scroll-to-shown';

const styles = StyleSheet.create({
  cards: {
    gap: tokens.space.sm,
  },
});

export function PlantCards({
  plants,
  onOpenPlant,
}: {
  readonly plants: readonly PlantRow[];
  readonly onOpenPlant: ((plantingId: string) => void) | null;
}): React.JSX.Element | null {
  if (plants.length === 0) return null;
  return (
    <View style={styles.cards}>
      {plants.map((plant) => (
        <ShownAnchor key={plant.plantingId} shown={{ kind: 'planting', id: plant.plantingId }}>
          <PlantCard
            count={plant.count}
            hint={SEE_HOW_THIS_PLANT_IS_DOING}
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
        </ShownAnchor>
      ))}
    </View>
  );
}
