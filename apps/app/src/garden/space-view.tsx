import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { RESTING_BAND } from '../ui/band-appearance';
import { ADD_A_CONTAINER, ADD_A_PLANT } from './copy';
import type { SpaceView } from './screen';
import type { SetupCall } from './setup';
import { textStyle, useThemed } from '../ui/theme';
import { Band } from '../ui/band';
import { OutlineButton } from '../ui/controls';
import { PROSE_MEASURE } from '../ui/prose';
import { NothingPlanted } from './nothing-planted';
import { ContainerSections } from './container-sections';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      gap: tokens.space.lg,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.layout.screenGutter,
    },
    setup: {
      gap: tokens.space.xs,
    },
    setupCaption: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.muted', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function PlantsView({
  space,
  onOpenContainer,
  onOpenPlant,
}: {
  readonly space: SpaceView;
  readonly onOpenContainer: ((containerId: string) => void) | null;
  readonly onOpenPlant: ((plantingId: string) => void) | null;
}): React.JSX.Element {
  return (
    <>
      {space.empty ? <NothingPlanted /> : null}
      <ContainerSections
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

function SetupControl({
  setup,
  onOpenSetup,
}: {
  readonly setup: SetupCall | null;
  readonly onOpenSetup: (() => void) | null;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (setup === null || onOpenSetup === null) return null;
  return (
    <View style={styles.setup}>
      <OutlineButton label={setup.label} onPress={onOpenSetup} />
      <Text style={styles.setupCaption}>{setup.caption}</Text>
    </View>
  );
}

export function SpaceViewBody({
  space,
  onOpenContainer = null,
  onOpenPlant = null,
  onOpenSetup = null,
  onAddPlanting = null,
  onAddContainer = null,
  onStartAgain = null,
}: {
  readonly space: SpaceView;
  readonly onOpenContainer?: ((containerId: string) => void) | null;
  readonly onOpenPlant?: ((plantingId: string) => void) | null;
  readonly onOpenSetup?: (() => void) | null;
  readonly onAddPlanting?: (() => void) | null;
  readonly onAddContainer?: (() => void) | null;
  readonly onStartAgain?: (() => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);

  return (
    <View style={styles.body}>
      {space.resting === null ? null : (
        <Band hue={RESTING_BAND.hue} mark={RESTING_BAND.mark} sentence={space.resting.line} />
      )}
      <RestingControl onStartAgain={onStartAgain} space={space} />
      <PlantsView onOpenContainer={onOpenContainer} onOpenPlant={onOpenPlant} space={space} />
      <SetupControl onOpenSetup={onOpenSetup} setup={space.setup} />
      <AddPlantingControl onAddPlanting={onAddPlanting} />
      <AddContainerControl onAddContainer={onAddContainer} />
    </View>
  );
}
