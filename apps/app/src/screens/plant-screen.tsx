import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  ADD_MORE,
  BACK_FROM_PLANT,
  CLOSE_THIS_MENU,
  COMING_UP,
  CONTAINER,
  MORE_ABOUT_THIS_PLANT,
  NOTHING_ASKING_FOR_THIS_PLANT,
  NOTHING_COMING_UP,
  PLANT_ACTION_LABEL,
  plantEndedSentence,
  PLANTS,
  plantStandsIn,
  SO_FAR,
  STILL_TO_COME,
  SEE_WHAT_THIS_CONTAINER_IS,
  TASKS,
  THIS_PLANT,
} from '../garden/copy';
import { calendarDayAndShortMonth } from '../model/calendar';
import type { PlantDetail } from '../garden/plant';
import type { PlantAction } from '../garden/plant-actions';
import type { TimelineRow } from '../garden/timeline';
import { textStyle, useThemed } from '../ui/theme';
import { ActionSheet } from '../ui/action-sheet';
import { GlyphControl } from '../ui/app-bar';
import { MoreIcon } from '../ui/icons';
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
          {plant.tasks.map(({ task, batch }) => (
            <TaskCard at={at} batch={batch} key={task.id} task={task} units={units} />
          ))}
        </View>
      )}
    </View>
  );
}

function ComingUpView({ plant }: { readonly plant: PlantDetail }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.group}>
      <Text style={styles.heading}>{COMING_UP}</Text>
      {plant.comingUp.length === 0 ? (
        <Text style={styles.sentence}>{NOTHING_COMING_UP}</Text>
      ) : (
        <PickGroup
          rows={plant.comingUp.map((row) => ({
            label: row.headline,
            value: calendarDayAndShortMonth(row.on),
          }))}
        />
      )}
    </View>
  );
}

function TimelineView({ plant }: { readonly plant: PlantDetail }): React.JSX.Element {
  const { past, ahead } = plant.timeline;
  return (
    <>
      <TimelineGroup label={SO_FAR} rows={past} />
      <TimelineGroup label={STILL_TO_COME} rows={ahead} />
    </>
  );
}

function dated(row: TimelineRow): { readonly value?: string } {
  if (row.on === null) return {};
  return { value: `${row.about ? 'About ' : ''}${calendarDayAndShortMonth(row.on)}` };
}

function TimelineGroup({
  label,
  rows,
}: {
  readonly label: string;
  readonly rows: readonly TimelineRow[];
}): React.JSX.Element | null {
  if (rows.length === 0) return null;
  return (
    <PickGroup label={label} rows={rows.map((row) => ({ label: row.label, ...dated(row) }))} />
  );
}

function PlantsView({
  plant,
  onAddMore,
}: {
  readonly plant: PlantDetail;
  readonly onAddMore: (() => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.plants}>
      <PickGroup label={PLANTS} rows={[{ label: plant.cropName, value: String(plant.count) }]} />
      {onAddMore === null ? null : <OutlineButton label={ADD_MORE} onPress={onAddMore} />}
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

function StandingView({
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
    <>
      <AskingView at={at} plant={plant} units={units} />
      {plant.waiting === null ? null : (
        <Text style={styles.sentence}>{plant.waiting.sentence}</Text>
      )}
      <ComingUpView plant={plant} />
    </>
  );
}

function StandsView({ plant }: { readonly plant: PlantDetail }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Text style={styles.stands}>
      {plantStandsIn(plant.spaceName, plant.container?.label ?? null)}
    </Text>
  );
}

function ShallowView({ plant }: { readonly plant: PlantDetail }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (plant.tooShallow === null) return null;
  return <Text style={styles.sentence}>{plant.tooShallow}</Text>;
}

function EndedView({ plant }: { readonly plant: PlantDetail }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return <Text style={styles.sentence}>{plantEndedSentence(plant.status, plant.endedOn)}</Text>;
}

function MenuControl({
  actions,
  onOpen,
}: {
  readonly actions: readonly PlantAction[];
  readonly onOpen: () => void;
}): React.JSX.Element | null {
  if (actions.length === 0) return null;
  return <GlyphControl glyph={MoreIcon} label={MORE_ABOUT_THIS_PLANT} onPress={onOpen} />;
}

function PlantMenu({
  actions,
  onPick,
  onDismiss,
}: {
  readonly actions: readonly PlantAction[];
  readonly onPick: (action: PlantAction) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  return (
    <ActionSheet
      actions={actions.map((action) => ({ action, label: PLANT_ACTION_LABEL[action] }))}
      dismissLabel={CLOSE_THIS_MENU}
      heading={THIS_PLANT}
      onDismiss={onDismiss}
      onPick={onPick}
    />
  );
}

function isEnded(plant: PlantDetail): boolean {
  return plant.status === 'failed' || plant.status === 'removed' || plant.status === 'harvested';
}

function PlantBody({
  plant,
  at,
  units,
  onAddMore,
  onOpenContainer,
}: {
  readonly plant: PlantDetail;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onAddMore: () => void;
  readonly onOpenContainer: (containerId: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const ended = isEnded(plant);
  return (
    <View style={styles.body}>
      <StandsView plant={plant} />
      <TimelineView plant={plant} />
      {ended ? <EndedView plant={plant} /> : <StandingView at={at} plant={plant} units={units} />}
      <PlantsView onAddMore={ended ? null : onAddMore} plant={plant} />
      <ShallowView plant={plant} />
      <ContainerView onOpenContainer={onOpenContainer} plant={plant} />
    </View>
  );
}

export function PlantScreen({
  plant,
  at,
  units,
  onAddMore,
  onChoose,
  onOpenContainer,
  onBack,
}: {
  readonly plant: PlantDetail;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onAddMore: () => void;
  readonly onChoose: (action: PlantAction) => void;
  readonly onOpenContainer: (containerId: string) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <PushedScreen
      backLabel={BACK_FROM_PLANT}
      listed
      onBack={onBack}
      title={plant.label}
      trailing={
        <MenuControl
          actions={plant.actions}
          onOpen={() => {
            setMenuOpen(true);
          }}
        />
      }
    >
      <PlantBody
        at={at}
        onAddMore={onAddMore}
        onOpenContainer={onOpenContainer}
        plant={plant}
        units={units}
      />
      {menuOpen ? (
        <PlantMenu
          actions={plant.actions}
          onDismiss={() => {
            setMenuOpen(false);
          }}
          onPick={(action) => {
            setMenuOpen(false);
            onChoose(action);
          }}
        />
      ) : null}
    </PushedScreen>
  );
}
