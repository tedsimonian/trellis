import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import {
  ADD_MORE,
  BACK_FROM_PLANT,
  CONTAINER,
  NOTHING_ASKING_FOR_THIS_PLANT,
  PLANTS,
  plantStandsIn,
  SEE_WHAT_THIS_CONTAINER_IS,
  TASKS,
} from '../garden/copy';
import type { PlantDetail } from '../garden/plant';
import { textStyle, useThemed } from '../ui/theme';
import { OutlineButton } from '../ui/controls';
import { PickGroup } from '../ui/pick-row';
import { PROSE_MEASURE } from '../ui/prose';
import { PushedScreen } from '../ui/pushed-screen';
import { TaskCard } from '../day/task-card';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      gap: tokens.space.lg,
      paddingBottom: tokens.layout.screenGutter,
    },
    group: {
      gap: tokens.space.xs,
    },
    heading: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    plants: {
      gap: tokens.space.sm,
    },
    sentence: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
    stands: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
    tasks: {
      gap: tokens.space.sm,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function AskingView({
  plant,
  at,
  units,
}: {
  readonly plant: PlantDetail;
  readonly at: Date;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={styles.heading}>
        {TASKS}
      </Text>
      {plant.tasks.length === 0 ? (
        <Text style={styles.sentence}>{NOTHING_ASKING_FOR_THIS_PLANT}</Text>
      ) : (
        <View style={styles.tasks}>
          {plant.tasks.map((task) => (
            <TaskCard at={at} key={task.id} task={task} units={units} />
          ))}
        </View>
      )}
    </View>
  );
}

function PlantsView({
  plant,
  onAddMore,
}: {
  readonly plant: PlantDetail;
  readonly onAddMore: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.plants}>
      <PickGroup label={PLANTS} rows={[{ label: plant.cropName, value: String(plant.count) }]} />
      <OutlineButton label={ADD_MORE} onPress={onAddMore} />
    </View>
  );
}

function ContainerView({
  plant,
  onOpenContainer,
}: {
  readonly plant: PlantDetail;
  readonly onOpenContainer: (containerId: string) => void;
}): React.JSX.Element | null {
  const container = plant.container;
  if (container === null) return null;
  return (
    <PickGroup
      label={CONTAINER}
      rows={[
        {
          label: container.label,
          caption: container.caption,
          hint: SEE_WHAT_THIS_CONTAINER_IS,
          onOpen: () => {
            onOpenContainer(container.containerId);
          },
        },
      ]}
    />
  );
}

export function PlantScreen({
  plant,
  at,
  units,
  onAddMore,
  onOpenContainer,
  onBack,
}: {
  readonly plant: PlantDetail;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onAddMore: () => void;
  readonly onOpenContainer: (containerId: string) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <PushedScreen backLabel={BACK_FROM_PLANT} listed onBack={onBack} title={plant.label}>
      <View style={styles.body}>
        <Text style={styles.stands}>
          {plantStandsIn(plant.spaceName, plant.container?.label ?? null)}
        </Text>
        <AskingView at={at} plant={plant} units={units} />
        {plant.waiting === null ? null : (
          <Text style={styles.sentence}>{plant.waiting.sentence}</Text>
        )}
        <PlantsView onAddMore={onAddMore} plant={plant} />
        <ContainerView onOpenContainer={onOpenContainer} plant={plant} />
      </View>
    </PushedScreen>
  );
}
