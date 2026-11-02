import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { Need } from './attention';
import { textStyle, useThemed } from '../ui/theme';
import { cardSurface, pressedCardSurface } from '../ui/card-surface';
import { Pressable } from '../ui/pressable';
import { QUIET_NAME_WEIGHT, TrailingWord } from './trailing-word';

const META_LINES = 1;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    card: cardSurface(scheme),
    cardPressed: pressedCardSurface(scheme),
    name: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    nameQuiet: {
      color: color('text.secondary', scheme),
      fontWeight: QUIET_NAME_WEIGHT,
    },
    head: {
      alignItems: 'center',
      columnGap: tokens.space.sm,
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    meta: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    nameBox: {
      flexGrow: 1,
      flexShrink: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function SpaceCardView({
  name,
  meta,
  need,
  next,
  quiet,
  onPress,
}: {
  readonly name: string;
  readonly meta: string | null;
  readonly need: Need | null;
  readonly next: string;
  readonly quiet: boolean;
  readonly onPress: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.head}>
        <View style={styles.nameBox}>
          <Text style={[styles.name, quiet && styles.nameQuiet]}>{name}</Text>
        </View>
        <TrailingWord need={need} next={next} />
      </View>
      {meta === null ? null : (
        <Text numberOfLines={META_LINES} style={styles.meta}>
          {meta}
        </Text>
      )}
    </Pressable>
  );
}
