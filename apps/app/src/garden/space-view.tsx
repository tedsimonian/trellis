import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { RESTING_BAND } from '../ui/band-appearance';
import { ADD_A_CONTAINER, ADD_A_PLANT } from './copy';
import type { SpaceView } from './screen';
import { Band } from '../ui/band';
import { OutlineButton } from '../ui/controls';
import { NothingPlanted } from './nothing-planted';
import { PlantsList } from './plants-list';

const styles = StyleSheet.create({
  body: {
    gap: tokens.space.lg,
    paddingHorizontal: tokens.layout.screenGutter,
    paddingVertical: tokens.layout.screenGutter,
  },
});

function PlantsView({
  space,
  onOpenPlant,
}: {
  readonly space: SpaceView;
  readonly onOpenPlant: ((plantingId: string) => void) | null;
}): React.JSX.Element {
  if (space.empty) return <NothingPlanted />;
  return <PlantsList onOpenPlant={onOpenPlant} plants={space.plants} />;
}

function RestingControl({
  space,
  onStartAgain,
}: {
  readonly space: SpaceView;
  readonly onStartAgain: (() => void) | null;
}): React.JSX.Element | null {
  const resting = space.resting;
  if (resting === null || onStartAgain === null) return null;
  return <OutlineButton label={resting.control} onPress={onStartAgain} />;
}

function AddPlantingControl({
  onAddPlanting,
}: {
  readonly onAddPlanting: (() => void) | null;
}): React.JSX.Element | null {
  if (onAddPlanting === null) return null;
  return <OutlineButton label={ADD_A_PLANT} onPress={onAddPlanting} />;
}

function AddContainerControl({
  onAddContainer,
}: {
  readonly onAddContainer: (() => void) | null;
}): React.JSX.Element | null {
  if (onAddContainer === null) return null;
  return <OutlineButton label={ADD_A_CONTAINER} onPress={onAddContainer} />;
}

export function SpaceViewBody({
  space,
  onOpenPlant = null,
  onAddPlanting = null,
  onAddContainer = null,
  onStartAgain = null,
}: {
  readonly space: SpaceView;
  readonly onOpenPlant?: ((plantingId: string) => void) | null;
  readonly onAddPlanting?: (() => void) | null;
  readonly onAddContainer?: (() => void) | null;
  readonly onStartAgain?: (() => void) | null;
}): React.JSX.Element {
  return (
    <View style={styles.body}>
      {space.resting === null ? null : (
        <Band hue={RESTING_BAND.hue} mark={RESTING_BAND.mark} sentence={space.resting.line} />
      )}
      <RestingControl onStartAgain={onStartAgain} space={space} />
      <PlantsView onOpenPlant={onOpenPlant} space={space} />
      <AddPlantingControl onAddPlanting={onAddPlanting} />
      <AddContainerControl onAddContainer={onAddContainer} />
    </View>
  );
}
