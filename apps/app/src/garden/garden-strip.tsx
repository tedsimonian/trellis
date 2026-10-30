import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Pressable } from '../ui/pressable';
import { textStyle, useThemed } from '../ui/theme';
import { stripPotLabel } from './copy';
import { Plants, VESSEL_WIDTH, Vessel } from './pot';
import type { StripPot } from './strip';

const POT_WIDTH = 72;
const PLANT_SIZE = 28;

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
      width: POT_WIDTH,
    },
    potPressed: {
      opacity: 0.6,
    },
    planned: {
      opacity: 0.55,
    },
    name: {
      ...textStyle('label'),
      color: color('text.primary', scheme),
      textAlign: 'center',
    },
    stage: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
    ground: {
      alignItems: 'center',
      width: VESSEL_WIDTH,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function PotView({
  pot,
  onOpen,
}: {
  readonly pot: StripPot;
  readonly onOpen: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityLabel={stripPotLabel(pot.cropName, pot.stage)}
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [styles.pot, pressed && styles.potPressed]}
    >
      <View style={[styles.ground, pot.planned && styles.planned]}>
        <Plants size={PLANT_SIZE} slugs={[pot.slug]} />
        <Vessel count={pot.count} kind={pot.kind} />
      </View>
      <Text numberOfLines={1} style={styles.name}>
        {pot.cropName}
      </Text>
      <Text numberOfLines={1} style={styles.stage}>
        {pot.stage}
      </Text>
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
  if (pots.length === 0) return null;
  return (
    <View style={styles.strip}>
      <ScrollView
        contentContainerStyle={styles.pots}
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
          />
        ))}
      </ScrollView>
    </View>
  );
}
