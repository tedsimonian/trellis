import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { Task, UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import {
  STATUS_BASE_ROLE,
  STATUS_INK_ROLE,
  statusKicker,
  statusRole,
  type StatusRole,
} from './card';
import { isConfirmation, type ConfirmationDegree } from './confirmation';
import { freezingFigures, markFreezing } from './frost';
import { overdueLine, windowBar } from './window';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { ChoiceButton } from '../ui/controls';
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
    degrees: {
      gap: tokens.space.xs,
      marginTop: tokens.space.md,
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

function CardAnswers({
  degrees,
  onAnswer,
}: {
  readonly degrees: readonly ConfirmationDegree[];
  readonly onAnswer: ((degree: ConfirmationDegree) => void) | undefined;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (degrees.length === 0) return null;
  return (
    <View style={styles.degrees}>
      {degrees.map((degree) => (
        <ChoiceButton
          key={degree.label}
          label={degree.label}
          onPress={() => {
            onAnswer?.(degree);
          }}
        />
      ))}
    </View>
  );
}

function CardFoot({
  task,
  at,
  onTheDay,
  role,
  kickerPhrase,
}: {
  readonly task: Task;
  readonly at: Date;
  readonly onTheDay: boolean;
  readonly role: StatusRole;
  readonly kickerPhrase: string | null;
}): React.JSX.Element | null {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const bar = isConfirmation(task) ? null : windowBar(task, at);
  if (bar !== null) {
    return (
      <View style={styles.window}>
        <WindowBar bar={bar} statedAbove={kickerPhrase === bar.sentence} />
      </View>
    );
  }

  const late = onTheDay ? null : overdueLine(task, at);
  if (late === null) return null;
  return (
    <Text style={[styles.status, { color: color(STATUS_INK_ROLE[role], scheme) }]}>{late}</Text>
  );
}

export type TaskCardSurface = 'day' | 'elsewhere';

export function TaskCard({
  task,
  at,
  units,
  surface = 'elsewhere',
  onPress,
  degrees = [],
  onAnswer,
  done = false,
}: {
  readonly task: Task;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly surface?: TaskCardSurface;
  readonly onPress?: () => void;
  readonly degrees?: readonly ConfirmationDegree[];
  readonly onAnswer?: (degree: ConfirmationDegree) => void;
  readonly done?: boolean;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const onTheDay = surface === 'day';
  const role = statusRole(task, at);
  const asking = degrees.length > 0;
  const kicker = onTheDay ? statusKicker(task, at) : null;
  const box = asking
    ? [styles.card, styles.questionRule]
    : done
      ? styles.card
      : [styles.card, styles.rule, { borderLeftColor: color(STATUS_BASE_ROLE[role], scheme) }];

  const content = (
    <>
      {kicker === null ? null : (
        <View style={styles.kicker}>
          <StatusLine mark={kicker.mark} phrase={kicker.phrase} role={kicker.role} />
        </View>
      )}
      <Text style={onTheDay ? styles.headlineOnTheDay : styles.headline}>{task.headline}</Text>
      <FrostMarkedText
        runs={markFreezing(task.card_body, freezingFigures(task, units))}
        style={styles.body}
      />
      <CardAnswers degrees={degrees} onAnswer={onAnswer} />
      {done ? null : (
        <CardFoot
          at={at}
          kickerPhrase={kicker?.phrase ?? null}
          onTheDay={onTheDay}
          role={role}
          task={task}
        />
      )}
    </>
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
