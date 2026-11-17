import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { RESTING_CALLOUT } from '../ui/callout-appearance';
import type { SpaceView } from './garden-screen-model';
import { Callout } from '../ui/callout';
import { OutlineButton } from '../ui/controls';
import { SetupLink } from './space-setup-card';
import { NothingPlanted } from './nothing-planted';
import { ContainerSections } from './containers/container-sections';

const styles = StyleSheet.create({
  body: {
    gap: tokens.space.lg,
    paddingHorizontal: tokens.layout.screenGutter,
    paddingVertical: tokens.layout.screenGutter,
  },
});

function PlantsView({
  space,
  onOpenContainer,
  onOpenPlant,
  onAddPlant,
}: {
  readonly space: SpaceView;
  readonly onOpenContainer: ((containerId: string) => void) | null;
  readonly onOpenPlant: ((plantingId: string) => void) | null;
  readonly onAddPlant: ((containerId: string) => void) | null;
}): React.JSX.Element {
  return (
    <>
      {space.empty ? <NothingPlanted /> : null}
      <ContainerSections
        onAddPlant={onAddPlant}
        onOpenContainer={onOpenContainer}
        onOpenPlant={onOpenPlant}
        sections={space.sections}
      />
    </>
  );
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

export function SpaceViewBody({
  space,
  onOpenContainer = null,
  onOpenPlant = null,
  onAddPlant = null,
  onStartAgain = null,
  onOpenSetup = null,
}: {
  readonly space: SpaceView;
  readonly onOpenContainer?: ((containerId: string) => void) | null;
  readonly onOpenPlant?: ((plantingId: string) => void) | null;
  readonly onAddPlant?: ((containerId: string) => void) | null;
  readonly onStartAgain?: (() => void) | null;
  readonly onOpenSetup?: ((spaceId: string) => void) | null;
}): React.JSX.Element {
  return (
    <View style={styles.body}>
      {space.resting === null ? null : (
        <Callout
          hue={RESTING_CALLOUT.hue}
          mark={RESTING_CALLOUT.mark}
          sentence={space.resting.line}
        />
      )}
      {space.setup === null || onOpenSetup === null ? null : (
        <SetupLink onOpenSetup={onOpenSetup} setup={space.setup} />
      )}
      <RestingControl onStartAgain={onStartAgain} space={space} />
      <PlantsView
        onAddPlant={onAddPlant}
        onOpenContainer={onOpenContainer}
        onOpenPlant={onOpenPlant}
        space={space}
      />
    </View>
  );
}
