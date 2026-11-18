import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  CLOSE_THIS_MENU,
  COMING_UP,
  IF_YOU_HAVENT_ANSWERED,
  CONTAINER,
  MORE_OPTIONS,
  NOTHING_ASKING_FOR_THIS_PLANT,
  HOW_MANY,
  NOTHING_COMING_UP,
  NOTHING_ELSE_COMING_UP,
  PLANT_ACTION_LABEL,
  plantEndedSentence,
  SO_FAR,
  STILL_TO_COME,
  SEE_WHAT_THIS_CONTAINER_IS,
  TASKS,
} from '../garden/copy';
import { calendarDayAndShortMonth } from '../model/calendar';
import type { PlantDetail } from '../garden/plant';
import type { PlantAction } from '../garden/plant-actions';
import type { TimelineRow } from '../garden/timeline/plant-timeline';
import { textStyle, useThemed } from '../ui/theme';
import { ActionSheet } from '../ui/action-sheet';
import { GlyphControl } from '../ui/app-bar';
import { MoreIcon } from '../ui/icons';
import { Callout } from '../ui/callout';
import { ListedBlock } from '../ui/listed-block';
import { PickGroup } from '../ui/pick-row';
import { PICK_ROW_HEADING_INSET } from '../ui/pick-row-inset';
import { PROSE_MEASURE } from '../ui/prose';
import { PushedScreen } from '../ui/pushed-screen';
import { TaskCard } from '../day/task-card';
import { BACK } from '../ui/copy';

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
      paddingHorizontal: PICK_ROW_HEADING_INSET,
    },
    sentence: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      paddingHorizontal: PICK_ROW_HEADING_INSET,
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
  onOpenTask,
}: {
  readonly plant: PlantDetail;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onOpenTask: (taskId: string) => void;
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
        <ListedBlock style={styles.tasks}>
          {plant.tasks.map(({ task, batch }) => (
            <TaskCard
              at={at}
              batch={batch}
              key={task.id}
              onPress={() => {
                onOpenTask(task.id);
              }}
              task={task}
              units={units}
            />
          ))}
        </ListedBlock>
      )}
    </View>
  );
}

function ComingUpView({ plant }: { readonly plant: PlantDetail }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={styles.heading}>
        {COMING_UP}
      </Text>
      {plant.comingUp.length === 0 ? (
        <Text style={styles.sentence}>
          {plant.tasks.length === 0 ? NOTHING_COMING_UP : NOTHING_ELSE_COMING_UP}
        </Text>
      ) : (
        <PickGroup
          rows={plant.comingUp.map((row) => ({
            label: row.headline,
            ...(row.assumed ? { caption: IF_YOU_HAVENT_ANSWERED } : {}),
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

function HowManyView({
  plant,
  onChangeCount,
}: {
  readonly plant: PlantDetail;
  readonly onChangeCount: (() => void) | null;
}): React.JSX.Element {
  const value = String(plant.count);
  return (
    <PickGroup
      rows={[
        onChangeCount === null
          ? { label: HOW_MANY, value }
          : { label: HOW_MANY, value, onOpen: onChangeCount },
      ]}
    />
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
  onOpenTask,
}: {
  readonly plant: PlantDetail;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onOpenTask: (taskId: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <AskingView at={at} onOpenTask={onOpenTask} plant={plant} units={units} />
      {plant.waiting === null ? null : (
        <Text style={styles.sentence}>{plant.waiting.sentence}</Text>
      )}
      {plant.tooLateNotice === null ? null : (
        <ListedBlock>
          <Callout hue="rest" mark="clock" sentence={plant.tooLateNotice} />
        </ListedBlock>
      )}
      <ComingUpView plant={plant} />
    </>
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
  return <GlyphControl glyph={MoreIcon} label={MORE_OPTIONS} onPress={onOpen} />;
}

type MenuGroup = 'edit' | 'ending' | 'remove';

function groupOf(action: PlantAction | undefined): MenuGroup {
  if (action === 'remove') return 'remove';
  if (action === 'died' || action === 'pulled-out' || action === 'finished') return 'ending';
  return 'edit';
}

function PlantMenu({
  plant,
  onPick,
  onDismiss,
}: {
  readonly plant: PlantDetail;
  readonly onPick: (action: PlantAction) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  return (
    <ActionSheet
      actions={plant.actions.map((action, index) => ({
        action,
        label: PLANT_ACTION_LABEL[action],
        divided: index > 0 && groupOf(action) !== groupOf(plant.actions[index - 1]),
        danger: action === 'remove',
      }))}
      dismissLabel={CLOSE_THIS_MENU}
      heading={plant.cropName}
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
  onChangeCount,
  onOpenContainer,
  onOpenTask,
}: {
  readonly plant: PlantDetail;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onChangeCount: () => void;
  readonly onOpenContainer: (containerId: string) => void;
  readonly onOpenTask: (taskId: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const ended = isEnded(plant);
  return (
    <View style={styles.body}>
      <TimelineView plant={plant} />
      {ended ? (
        <EndedView plant={plant} />
      ) : (
        <StandingView at={at} onOpenTask={onOpenTask} plant={plant} units={units} />
      )}
      <HowManyView
        onChangeCount={plant.actions.includes('count') ? onChangeCount : null}
        plant={plant}
      />
      <ShallowView plant={plant} />
      <ContainerView onOpenContainer={onOpenContainer} plant={plant} />
    </View>
  );
}

export function PlantScreen({
  plant,
  at,
  units,
  onChangeCount,
  onChoose,
  onOpenContainer,
  onOpenTask,
  onBack,
}: {
  readonly plant: PlantDetail;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onChangeCount: () => void;
  readonly onChoose: (action: PlantAction) => void;
  readonly onOpenContainer: (containerId: string) => void;
  readonly onOpenTask: (taskId: string) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <PushedScreen
      backLabel={BACK}
      body="listed"
      onBack={onBack}
      subtitle={plant.subtitle}
      title={plant.title}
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
        onChangeCount={onChangeCount}
        onOpenContainer={onOpenContainer}
        onOpenTask={onOpenTask}
        plant={plant}
        units={units}
      />
      {menuOpen ? (
        <PlantMenu
          onDismiss={() => {
            setMenuOpen(false);
          }}
          onPick={(action) => {
            setMenuOpen(false);
            onChoose(action);
          }}
          plant={plant}
        />
      ) : null}
    </PushedScreen>
  );
}
