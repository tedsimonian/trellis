import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { Need } from '../../garden/attention';
import { plantCountLabel } from '../../garden/copy';
import { textStyle, useScheme, useThemed } from '../../theme';
import { cardSurface, pressedCardSurface } from '../card-surface';
import { ChevronIcon } from '../icons';
import { Pressable } from '../pressable';
import { TrailingWord } from './trailing-word';

const CHEVRON_SIZE = tokens.icon.size.sm;

const WHERE_LINES = 1;

const LABEL_CHIP_HEIGHT = 32;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    card: cardSurface(scheme),
    cardPressed: pressedCardSurface(scheme),
    badge: {
      alignItems: 'center',
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.pill,
      flexShrink: 0,
      justifyContent: 'center',
      minHeight: LABEL_CHIP_HEIGHT,
      paddingHorizontal: tokens.space.sm,
    },
    badgePressed: {
      backgroundColor: color('bg.raised', scheme),
    },
    badgeCount: {
      ...textStyle('counted'),
      color: color('text.secondary', scheme),
    },
    head: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    name: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
      flexShrink: 1,
    },
    nameLine: {
      alignItems: 'center',
      flexDirection: 'row',
      flexGrow: 1,
      flexShrink: 1,
      gap: tokens.space.xs,
    },
    where: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function PlantCard({
  name,
  count,
  where,
  need,
  next,
  hint,
  onPress,
}: {
  readonly name: string;
  readonly count: number | null;
  readonly where: string | null;
  readonly need: Need | null;
  readonly next: string | null;
  readonly hint: string;
  readonly onPress: (() => void) | null;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);

  const body = (pressed: boolean): React.JSX.Element => (
    <>
      <View style={styles.head}>
        <View style={styles.nameLine}>
          <Text style={styles.name}>{name}</Text>
          {count === null ? null : (
            <View style={[styles.badge, pressed && styles.badgePressed]}>
              <Text accessibilityLabel={plantCountLabel(count)} style={styles.badgeCount}>
                {count}
              </Text>
            </View>
          )}
        </View>
        <TrailingWord need={need} next={next} />
        {onPress === null ? null : (
          <ChevronIcon color={color('text.muted', scheme)} size={CHEVRON_SIZE} />
        )}
      </View>
      {where === null ? null : (
        <Text numberOfLines={WHERE_LINES} style={styles.where}>
          {where}
        </Text>
      )}
    </>
  );

  if (onPress === null) return <View style={styles.card}>{body(false)}</View>;

  return (
    <Pressable
      accessibilityHint={hint}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      {({ pressed }: { readonly pressed: boolean }) => body(pressed)}
    </Pressable>
  );
}
