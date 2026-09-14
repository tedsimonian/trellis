import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { StatusRole } from '../../day/card';
import type { Need } from '../../garden/attention';
import { INDEX_PILL_PADDING_X } from '../../garden/rows';
import { textStyle, useScheme, useThemed } from '../../theme';

const INK_ROLE: Readonly<Record<StatusRole, Parameters<typeof color>[0]>> = {
  late: 'status.late.ink',
  cold: 'status.cold.ink',
  due: 'status.due.ink',
  growth: 'status.growth.ink',
  rest: 'status.rest.ink',
};

const SURFACE_ROLE: Readonly<Record<StatusRole, Parameters<typeof color>[0]>> = {
  late: 'status.late.surface',
  cold: 'status.cold.surface',
  due: 'status.due.surface',
  growth: 'status.growth.surface',
  rest: 'status.rest.surface',
};

export const QUIET_NAME_WEIGHT = '500';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    need: {
      alignItems: 'center',
      borderRadius: tokens.radius.pill,
      flexShrink: 0,
      justifyContent: 'center',
      paddingHorizontal: INDEX_PILL_PADDING_X,
      paddingVertical: tokens.space['2xs'],
    },
    needWord: {
      ...textStyle('label'),
    },
    rest: {
      ...textStyle('counted'),
      color: color('text.muted', scheme),
      flexShrink: 0,
      textAlign: 'right',
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function TrailingWord({
  need,
  next,
}: {
  readonly need: Need | null;
  readonly next: string | null;
}): React.JSX.Element | null {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  if (need === null) {
    return next === null ? null : <Text style={styles.rest}>{next}</Text>;
  }
  return (
    <View style={[styles.need, { backgroundColor: color(SURFACE_ROLE[need.role], scheme) }]}>
      <Text style={[styles.needWord, { color: color(INK_ROLE[need.role], scheme) }]}>
        {need.word}
      </Text>
    </View>
  );
}
