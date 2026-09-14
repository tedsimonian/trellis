import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { Need } from '../../garden/attention';
import { ADD_A_SPACE } from '../../garden/copy';
import { textStyle, useScheme, useThemed } from '../../theme';
import { cardSurface, pressedCardSurface } from '../card-surface';
import { PlusIcon } from '../icons';
import { Pressable } from '../pressable';
import { QUIET_NAME_WEIGHT, TrailingWord } from './trailing-word';

const META_LINES = 1;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    card: cardSurface(scheme),
    cardPressed: pressedCardSurface(scheme),
    addCard: {
      alignItems: 'center',
      backgroundColor: color('bg.canvas', scheme),
      borderColor: color('border.strong', scheme),
      borderStyle: 'dashed',
      borderWidth: tokens.border.meaningful,
      flexDirection: 'row',
      gap: tokens.space.xs,
      justifyContent: 'center',
      minHeight: tokens.touch.control,
    },
    addLabel: {
      ...textStyle('titleSmall'),
      color: color('text.secondary', scheme),
    },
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
      flexDirection: 'row',
      gap: tokens.space.sm,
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

export function AddSpaceCard({ onAdd }: { readonly onAdd: () => void }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onAdd}
      style={({ pressed }) => [styles.card, styles.addCard, pressed && styles.cardPressed]}
    >
      <PlusIcon color={color('text.secondary', scheme)} size={tokens.icon.size.sm} />
      <Text style={styles.addLabel}>{ADD_A_SPACE}</Text>
    </Pressable>
  );
}
