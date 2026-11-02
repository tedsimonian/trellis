import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';

import type { Need } from './attention';
import { CropIcon, type CropLook } from './crop-icon';
import { plantCountLabel } from './copy';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { cardSurface, pressedCardSurface } from '../ui/card-surface';
import { ChevronIcon } from '../ui/icons';
import { Pressable } from '../ui/pressable';
import { StageBarView } from './stage/stage-bar-view';
import type { StageBar } from './stage/stage-bar';
import { TrailingWord } from './trailing-word';

const CHEVRON_SIZE = tokens.icon.size.sm;

const CROP_ICON_SIZE = tokens.icon.size.lg;

const WHERE_LINES = 1;

const LABEL_CHIP_HEIGHT = 32;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    card: cardSurface(scheme),
    cardPressed: pressedCardSurface(scheme),
    cardEnded: {
      opacity: tokens.opacity.planned,
    },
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
    trailing: {
      alignSelf: 'flex-start',
    },
    where: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function Line({
  text,
  style,
  lines,
}: {
  readonly text: string | null;
  readonly style: TextStyle;
  readonly lines?: number;
}): React.JSX.Element | null {
  if (text === null) return null;
  return (
    <Text numberOfLines={lines} style={style}>
      {text}
    </Text>
  );
}

export function PlantCard({
  name,
  look,
  count,
  bar,
  where,
  need,
  ready,
  ended,
  hint,
  onPress,
}: {
  readonly name: string;
  readonly look: CropLook;
  readonly count: number | null;
  readonly bar: StageBar | null;
  readonly where: string | null;
  readonly need: Need | null;
  readonly ready: string | null;
  readonly ended: boolean;
  readonly hint: string;
  readonly onPress: (() => void) | null;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);

  const body = (pressed: boolean): React.JSX.Element => (
    <>
      <View style={styles.head}>
        <View style={styles.nameLine}>
          <CropIcon look={look} size={CROP_ICON_SIZE} />
          <Text style={styles.name}>{name}</Text>
          {count === null ? null : (
            <View style={[styles.badge, pressed && styles.badgePressed]}>
              <Text accessibilityLabel={plantCountLabel(count)} style={styles.badgeCount}>
                {count}
              </Text>
            </View>
          )}
        </View>
        {onPress === null ? null : (
          <ChevronIcon color={color('text.muted', scheme)} size={CHEVRON_SIZE} />
        )}
      </View>
      {need === null && ready === null ? null : (
        <View style={styles.trailing}>
          <TrailingWord need={need} next={ready} />
        </View>
      )}
      <StageBarView bar={bar} tint={look.part} />
      <Line lines={WHERE_LINES} style={styles.where} text={where} />
    </>
  );

  if (onPress === null) {
    return <View style={[styles.card, ended && styles.cardEnded]}>{body(false)}</View>;
  }

  return (
    <Pressable
      accessibilityHint={hint}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        ended && styles.cardEnded,
        pressed && styles.cardPressed,
      ]}
    >
      {({ pressed }: { readonly pressed: boolean }) => body(pressed)}
    </Pressable>
  );
}
