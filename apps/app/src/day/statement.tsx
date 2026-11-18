import type { CalendarDay } from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { NEXT_LABEL, nextDayName, nextThingLine } from './copy';
import type { NextThing } from './day';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { RingedCheck, RingedPause } from '../ui/icons';
import { PROSE_MEASURE } from '../ui/prose';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    detail: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      textAlign: 'center',
    },
    next: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      textAlign: 'center',
    },
    nextLabel: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
    sentence: {
      ...textStyle('displayStage'),
      color: color('text.primary', scheme),
      textAlign: 'center',
    },
    statement: {
      alignItems: 'center',
      alignSelf: 'stretch',
      gap: tokens.space.sm,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function Statement({
  sentence,
  detail = null,
  paused = false,
  next,
  today,
}: {
  readonly sentence: string;
  readonly detail?: string | null;
  readonly paused?: boolean;
  readonly next: NextThing | null;
  readonly today: CalendarDay;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.statement}>
      {paused ? (
        <RingedPause color={color('text.primary', scheme)} />
      ) : (
        <RingedCheck color={color('text.primary', scheme)} />
      )}
      <Text style={styles.sentence}>{sentence}</Text>
      {detail === null ? null : <Text style={styles.detail}>{detail}</Text>}
      {next === null ? null : (
        <>
          <Text style={styles.nextLabel}>{NEXT_LABEL}</Text>
          <Text style={styles.next}>
            {nextThingLine(nextDayName(next.date, today), next.headline)}
          </Text>
        </>
      )}
    </View>
  );
}
