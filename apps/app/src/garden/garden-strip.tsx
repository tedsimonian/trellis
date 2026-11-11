import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTextScale } from '../layout/use-width';
import { Pressable } from '../ui/pressable';
import { textStyle, useThemed } from '../ui/theme';
import { stripPotLabel } from './copy';
import { Vessel } from './containers/pot-drawing';
import { StageDrawing } from './stage/stage-drawing';
import type { StripPot } from './strip';

const POT_WIDTH = 72;
const PLANT_SIZE = 28;
const PEEK_FRACTION = 0.5;
const MOST_OF_A_POT = 0.75;

function potsBeforePeek(potWidth: number, gap: number, visibleWidth: number): number {
  const wholePots = Math.floor((visibleWidth + gap) / (potWidth + gap));
  const shownOfNext = (visibleWidth - wholePots * (potWidth + gap)) / potWidth;
  return shownOfNext > MOST_OF_A_POT ? wholePots + 1 : wholePots;
}

function peekingPotWidth(
  potWidth: number,
  potCount: number,
  gap: number,
  visibleWidth: number,
): number {
  const allPotsWidth = potCount * potWidth + (potCount - 1) * gap;
  if (visibleWidth <= 0 || allPotsWidth <= visibleWidth) return potWidth;
  const wholeBeforePeek = potsBeforePeek(potWidth, gap, visibleWidth);
  if (wholeBeforePeek >= potCount) return (visibleWidth - (potCount - 1) * gap) / potCount;
  const peeking = (visibleWidth - wholeBeforePeek * gap) / (wholeBeforePeek + PEEK_FRACTION);
  return Math.min(potWidth, peeking);
}

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    strip: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.md,
      marginHorizontal: tokens.layout.screenGutter,
    },
    pots: {
      gap: tokens.space.xs,
      paddingHorizontal: tokens.space.sm,
      paddingVertical: tokens.space.xs,
    },
    pot: {
      alignItems: 'center',
      minHeight: tokens.touch.min,
    },
    potPressed: {
      opacity: tokens.opacity.pressed,
    },
    planned: {
      opacity: tokens.opacity.planned,
    },
    name: {
      ...textStyle('legend'),
      color: color('text.primary', scheme),
      textAlign: 'center',
    },
    stage: {
      ...textStyle('legend'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
    ground: {
      alignItems: 'center',
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function PotView({
  pot,
  width,
  onOpen,
}: {
  readonly pot: StripPot;
  readonly width: number;
  readonly onOpen: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scale = useTextScale();
  return (
    <Pressable
      accessibilityLabel={stripPotLabel(pot.cropName, pot.stage)}
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [styles.pot, { width }, pressed && styles.potPressed]}
    >
      <View style={[styles.ground, pot.planned && styles.planned]}>
        <StageDrawing shape={pot.shape} size={PLANT_SIZE} tint={pot.tint} />
        <Vessel count={pot.count} kind={pot.kind} scale={scale} />
      </View>
      <Text numberOfLines={2} style={styles.name}>
        {pot.cropName}
      </Text>
      <Text style={styles.stage}>{pot.stage}</Text>
    </Pressable>
  );
}

export function GardenStrip({
  pots,
  onOpenPlant,
}: {
  readonly pots: readonly StripPot[];
  readonly onOpenPlant: (spaceId: string, plantingId: string) => void;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  const scale = useTextScale();
  const [stripWidth, setStripWidth] = useState(0);
  if (pots.length === 0) return null;
  const width = peekingPotWidth(
    POT_WIDTH * scale,
    pots.length,
    tokens.space.xs,
    stripWidth - tokens.space.sm,
  );
  return (
    <View style={styles.strip}>
      <ScrollView
        contentContainerStyle={styles.pots}
        onLayout={(event) => {
          setStripWidth(event.nativeEvent.layout.width);
        }}
        horizontal
        showsHorizontalScrollIndicator={false}
      >
        {pots.map((pot) => (
          <PotView
            key={pot.key}
            onOpen={() => {
              onOpenPlant(pot.spaceId, pot.plantingId);
            }}
            pot={pot}
            width={width}
          />
        ))}
      </ScrollView>
    </View>
  );
}
