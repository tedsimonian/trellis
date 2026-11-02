import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { Task } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import type { Answer } from '../model/job-answer';
import type { StageLine } from './stage-line';
import { statusKicker } from './card';
import { ANSWERED_LABELS, SEEN_LABEL } from './copy';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { CheckIcon, ChevronIcon } from '../ui/icons';
import { Pressable } from '../ui/pressable';
import { StatusLine } from './status-line';

const ROW_GLYPH_SIZE = tokens.icon.size.sm;

const POINTS_DOWN = { transform: [{ rotate: '90deg' }] } as const;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    answered: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
    },
    answeredRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
      minHeight: tokens.touch.min,
      paddingVertical: tokens.space.xs,
    },
    answeredHeadline: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      flexGrow: 1,
      flexShrink: 1,
    },
    answeredLabel: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      flexShrink: 1,
      textAlign: 'right',
    },
    pair: {
      alignItems: 'baseline',
      columnGap: tokens.space.sm,
      flexDirection: 'row',
      flexGrow: 1,
      flexShrink: 1,
      flexWrap: 'wrap',
    },
    stageDetail: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    stageLine: {
      gap: tokens.space['2xs'],
      paddingBottom: tokens.space.xs,
      paddingLeft: tokens.space.lg,
    },
    stageTitle: {
      ...textStyle('bodyMedium'),
      color: color('text.primary', scheme),
    },
    closed: {
      alignItems: 'center',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space.sm,
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.md,
      paddingVertical: tokens.space.sm,
    },
    batch: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    closedPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    closedText: {
      flexGrow: 1,
      flexShrink: 1,
      gap: tokens.space['2xs'],
    },
    headline: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    mark: {
      alignItems: 'center',
      width: ROW_GLYPH_SIZE,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function ClosedTaskRow({
  task,
  at,
  batch = null,
  onOpen,
}: {
  readonly task: Task;
  readonly at: Date;
  readonly batch?: string | null;
  readonly onOpen: () => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const kicker = statusKicker(task, at);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: false }}
      onPress={onOpen}
      style={({ pressed }) => [styles.closed, pressed && styles.closedPressed]}
    >
      <View style={styles.closedText}>
        <StatusLine mark={kicker.mark} phrase={kicker.phrase} role={kicker.role} />
        <Text style={styles.headline}>{task.headline}</Text>
        {batch === null ? null : <Text style={styles.batch}>{batch}</Text>}
      </View>
      <View style={POINTS_DOWN}>
        <ChevronIcon color={color('text.muted', scheme)} size={ROW_GLYPH_SIZE} />
      </View>
    </Pressable>
  );
}

export function AnsweredTaskRow({
  headline,
  answer,
  seen,
  stage,
}: {
  readonly headline: string;
  readonly answer: Answer;
  readonly seen: boolean;
  readonly stage: StageLine | null;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.answered}>
      <View style={styles.answeredRow}>
        <View style={styles.mark}>
          {answer === 'done' ? (
            <CheckIcon color={color('text.muted', scheme)} size={ROW_GLYPH_SIZE} />
          ) : null}
        </View>
        <View style={styles.pair}>
          <Text style={styles.answeredHeadline}>{headline}</Text>
          <Text style={styles.answeredLabel}>
            {seen && answer === 'done' ? SEEN_LABEL : ANSWERED_LABELS[answer]}
          </Text>
        </View>
      </View>
      {stage === null ? null : (
        <View style={styles.stageLine}>
          <Text style={styles.stageTitle}>{stage.title}</Text>
          {stage.detail === '' ? null : <Text style={styles.stageDetail}>{stage.detail}</Text>}
        </View>
      )}
    </View>
  );
}
