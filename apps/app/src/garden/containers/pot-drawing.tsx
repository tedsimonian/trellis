import type { ContainerKind } from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { textStyle, useThemed } from '../../ui/theme';
import { CropIcon, cropLook, type CropLook } from '../crop-icon';

export const VESSEL_WIDTH = 46;
const VESSEL_HEIGHT = 16;
const PLANT_SIZE = 20;
const STROKE = 1.2;

export type CountBelow = 'onTheme' | 'onPaleFrame';

const styles = StyleSheet.create({
  count: {
    ...textStyle('label'),
    color: tokens.color.earth.bulb,
  },
  countOnPaleFrame: {
    ...textStyle('label'),
    color: tokens.color.earth.soilWet,
  },
  plants: {
    flexDirection: 'row',
    marginBottom: -tokens.space['2xs'],
  },
  vessel: {
    alignItems: 'center',
    height: VESSEL_HEIGHT,
    justifyContent: 'center',
    width: VESSEL_WIDTH,
  },
});

function createCountBelowStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    countBelow: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
    },
  });
}

const COUNT_BELOW_THEMES = {
  light: createCountBelowStyles('light'),
  dark: createCountBelowStyles('dark'),
} as const;

function lookOf(slug: string): CropLook {
  const record = CROP_CATALOGUE[slug];
  return record === undefined ? { slug, part: tokens.color.earth.leaf2 } : cropLook(record);
}

export function Plants({
  slugs,
  size = PLANT_SIZE,
}: {
  readonly slugs: readonly string[];
  readonly size?: number;
}): React.JSX.Element {
  return (
    <View style={styles.plants}>
      {slugs.map((slug) => (
        <CropIcon key={slug} look={lookOf(slug)} size={size} />
      ))}
    </View>
  );
}

function VesselShape({
  kind,
  width,
  height,
}: {
  readonly kind: ContainerKind;
  readonly width: number;
  readonly height: number;
}): React.JSX.Element {
  return (
    <Svg height={height} style={StyleSheet.absoluteFill} viewBox="0 0 46 16" width={width}>
      {kind === 'plot' ? (
        <Rect
          fill={tokens.color.earth.soilBed}
          height={13}
          rx={3}
          stroke={tokens.color.earth.soilRim}
          strokeWidth={STROKE}
          transform={[{ translateX: 1 }, { translateY: 2 }]}
          width={44}
        />
      ) : (
        <Path
          d="M10 2h26l-3 12H13z"
          fill={tokens.color.earth.terracotta}
          stroke={tokens.color.earth.soilRim}
          strokeLinejoin="round"
          strokeWidth={STROKE}
        />
      )}
    </Svg>
  );
}

function countLabelOf(count: number): string | null {
  return count > 1 ? `×${String(count)}` : null;
}

function CountUnderVessel({
  on,
  label,
}: {
  readonly on: CountBelow;
  readonly label: string | null;
}): React.JSX.Element {
  const themed = useThemed(COUNT_BELOW_THEMES);
  return (
    <Text style={on === 'onPaleFrame' ? styles.countOnPaleFrame : themed.countBelow}>
      {label ?? ' '}
    </Text>
  );
}

export function Vessel({
  kind,
  count,
  scale = 1,
  countBelow = null,
}: {
  readonly kind: ContainerKind;
  readonly count: number;
  readonly scale?: number;
  readonly countBelow?: CountBelow | null;
}): React.JSX.Element {
  const width = VESSEL_WIDTH * scale;
  const height = VESSEL_HEIGHT * scale;
  const countLabel = countLabelOf(count);
  return (
    <>
      <View style={[styles.vessel, { height, width }]}>
        <VesselShape height={height} kind={kind} width={width} />
        {countBelow === null && countLabel !== null ? (
          <Text style={styles.count}>{countLabel}</Text>
        ) : null}
      </View>
      {countBelow === null ? null : <CountUnderVessel label={countLabel} on={countBelow} />}
    </>
  );
}
