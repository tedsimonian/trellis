import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { Task, UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import {
  STATUS_BASE_ROLE,
  STATUS_INK_ROLE,
  statusKicker,
  statusRole,
  type StatusRole,
} from './card';
import { isConfirmation, questionAbout } from './confirmation';
import { freezingFigures, markFreezing } from './frost';
import { overdueLine, windowBar } from './window';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { elevation } from '../ui/elevation';
import { FrostMarkedText } from './frost-text';
import { Pressable } from '../ui/pressable';
import { StatusLine } from './status-line';
import { WindowBar } from './window-bar';
import { PROSE_MEASURE } from '../ui/prose';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
    },
    card: {
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.space.md,
      paddingTop: tokens.space.sm,
      ...elevation('raised'),
    },
    headline: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
    batch: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
    },
    headlineOnTheDay: {
      ...textStyle('displayStage'),
      color: color('text.primary', scheme),
    },
    rule: {
      borderLeftWidth: tokens.border.heavy,
    },
    questionRule: {
      borderColor: color('border.strong', scheme),
      borderLeftWidth: tokens.border.meaningful,
      borderStyle: 'dashed',
      borderWidth: tokens.border.meaningful,
    },
    kicker: {
      marginBottom: tokens.space.sm,
    },
    status: {
      ...textStyle('bodyMedium'),
      marginTop: tokens.space.xs,
    },
    cardPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    window: {
      marginTop: tokens.space.sm,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function LateLine({
  task,
  at,
  onTheDay,
}: {
  readonly task: Task;
  readonly at: Date;
  readonly onTheDay: boolean;
}): React.JSX.Element | null {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const late = onTheDay ? null : overdueLine(task, at);
  if (late === null) return null;
  const role = statusRole(task, at);
  return (
    <Text style={[styles.status, { color: color(STATUS_INK_ROLE[role], scheme) }]}>{late}</Text>
  );
}

function CardFoot({
  task,
  at,
  onTheDay,
}: {
  readonly task: Task;
  readonly at: Date;
  readonly onTheDay: boolean;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  const bar = isConfirmation(task) ? null : windowBar(task, at);
  if (bar !== null) {
    return (
      <View style={styles.window}>
        <WindowBar bar={bar} />
      </View>
    );
  }
  return <LateLine at={at} onTheDay={onTheDay} task={task} />;
}

function useCardBox(task: Task, role: StatusRole, done: boolean): StyleProp<ViewStyle> {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  if (questionAbout(task) === 'job') return [styles.card, styles.questionRule];
  if (done) return styles.card;
  return [styles.card, styles.rule, { borderLeftColor: color(STATUS_BASE_ROLE[role], scheme) }];
}

export type TaskCardSurface = 'day' | 'elsewhere';

function CardKicker({
  task,
  at,
  onTheDay,
}: {
  readonly task: Task;
  readonly at: Date;
  readonly onTheDay: boolean;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (!onTheDay) return null;
  const kicker = statusKicker(task, at);
  return (
    <View style={styles.kicker}>
      <StatusLine mark={kicker.mark} phrase={kicker.phrase} role={kicker.role} />
    </View>
  );
}

function CardContent({
  task,
  at,
  units,
  onTheDay,
  done,
  batch,
}: {
  readonly task: Task;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onTheDay: boolean;
  readonly done: boolean;
  readonly batch: string | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <CardKicker at={at} onTheDay={onTheDay} task={task} />
      <Text style={onTheDay ? styles.headlineOnTheDay : styles.headline}>{task.headline}</Text>
      {batch === null ? null : <Text style={styles.batch}>{batch}</Text>}
      {task.card_body === '' ? null : (
        <FrostMarkedText
          runs={markFreezing(task.card_body, freezingFigures(task, units))}
          style={styles.body}
        />
      )}
      {done ? null : <CardFoot at={at} onTheDay={onTheDay} task={task} />}
    </>
  );
}

export function TaskCard({
  task,
  at,
  units,
  surface = 'elsewhere',
  onPress,
  done = false,
  batch = null,
}: {
  readonly task: Task;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly surface?: TaskCardSurface;
  readonly onPress?: () => void;
  readonly done?: boolean;
  readonly batch?: string | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const box = useCardBox(task, statusRole(task, at), done);
  const content = (
    <CardContent
      at={at}
      batch={batch}
      done={done}
      onTheDay={surface === 'day'}
      task={task}
      units={units}
    />
  );

  if (onPress === undefined) return <View style={box}>{content}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [box, pressed && styles.cardPressed]}
    >
      {content}
    </Pressable>
  );
}
