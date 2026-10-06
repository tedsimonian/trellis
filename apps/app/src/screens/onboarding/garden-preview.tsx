import type { Exposure } from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { CropIcon, cropLook, type CropLook } from '../../garden/crop-icon';
import {
  MOST_TILES,
  sketchOf,
  type GardenSketch,
  type SketchTile,
} from '../../garden/garden-sketch';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { WIZARD_GUTTER } from '../../garden/onboarding';
import { textStyle, useThemed } from '../../ui/theme';

const SCENE_HEIGHT = 58;
const VESSEL_WIDTH = 46;
const VESSEL_HEIGHT = 16;
const PLANT_SIZE = 20;
const STRIP_PLANT_SIZE = 16;
const STROKE = 1.2;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    caption: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
    },
    scene: {
      alignItems: 'flex-end',
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.md,
      flexDirection: 'row',
      gap: tokens.space.xs,
      height: SCENE_HEIGHT,
      justifyContent: 'center',
      overflow: 'hidden',
      paddingBottom: tokens.space['2xs'],
    },
    frame: StyleSheet.absoluteFill,
    tile: {
      alignItems: 'center',
      width: VESSEL_WIDTH,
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
    count: {
      ...textStyle('label'),
      color: tokens.color.earth.bulb,
    },
    more: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
      paddingBottom: tokens.space['2xs'],
    },
    inner: {
      gap: tokens.space['2xs'],
    },
    strip: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.xs,
    },
    stripText: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
      flexShrink: 1,
    },
    wrap: {
      paddingBottom: tokens.space.xs,
      paddingHorizontal: WIZARD_GUTTER,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function lookOf(slug: string): CropLook {
  const record = CROP_CATALOGUE[slug];
  return record === undefined ? { slug, part: tokens.color.earth.leaf2 } : cropLook(record);
}

function Plants({
  slugs,
  size = PLANT_SIZE,
}: {
  readonly slugs: readonly string[];
  readonly size?: number;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.plants}>
      {slugs.map((slug) => (
        <CropIcon key={slug} look={lookOf(slug)} size={size} />
      ))}
    </View>
  );
}

function Vessel({ tile }: { readonly tile: SketchTile }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const bed = tile.kind === 'plot';
  return (
    <View style={styles.vessel}>
      <Svg
        height={VESSEL_HEIGHT}
        style={StyleSheet.absoluteFill}
        viewBox="0 0 46 16"
        width={VESSEL_WIDTH}
      >
        {bed ? (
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
      {tile.count > 1 ? <Text style={styles.count}>{`×${String(tile.count)}`}</Text> : null}
    </View>
  );
}

function Tile({ tile }: { readonly tile: SketchTile }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.tile}>
      <Plants slugs={tile.plants} />
      <Vessel tile={tile} />
    </View>
  );
}

const FRAMES: Readonly<Record<Exposure, React.JSX.Element>> = {
  outdoor: <Path d="M0 54h100v4H0z" fill={tokens.color.earth.ground} />,
  indoor: (
    <Path
      d="M8 6h84v44H8zM50 6v44"
      fill={tokens.color.earth.sky}
      stroke={tokens.color.earth.glazingBar}
      strokeWidth={STROKE}
    />
  ),
  greenhouse: (
    <Path
      d="M6 54V22L50 4l44 18v32zM28 54V13M72 54V13M6 30h88"
      fill={tokens.color.earth.glass}
      stroke={tokens.color.earth.glazingBar}
      strokeLinejoin="round"
      strokeWidth={STROKE}
    />
  ),
};

function Frame({ frame }: { readonly frame: GardenSketch['frame'] }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (frame === null) return null;
  return (
    <Svg
      height="100%"
      preserveAspectRatio="none"
      style={styles.frame}
      viewBox="0 0 100 58"
      width="100%"
    >
      {FRAMES[frame]}
    </Svg>
  );
}

function captionOf(sketch: GardenSketch): string | null {
  if (sketch.town === null) return null;
  return sketch.zone === null ? sketch.town : `${sketch.town} · ${sketch.zone}`;
}

function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const showing = Keyboard.addListener('keyboardDidShow', () => {
      setShown(true);
    });
    const hiding = Keyboard.addListener('keyboardDidHide', () => {
      setShown(false);
    });
    return () => {
      showing.remove();
      hiding.remove();
    };
  }, []);
  return shown;
}

function stripPlantsOf(sketch: GardenSketch): readonly string[] {
  const housed = sketch.tiles.flatMap((tile) => tile.plants);
  return [...new Set([...housed, ...sketch.loosePlants])].slice(0, MOST_TILES);
}

function Strip({ sketch }: { readonly sketch: GardenSketch }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.strip}>
      <Plants size={STRIP_PLANT_SIZE} slugs={stripPlantsOf(sketch)} />
      <Text numberOfLines={1} style={styles.stripText}>
        {sketch.summary}
      </Text>
    </View>
  );
}

function Scene({ sketch }: { readonly sketch: GardenSketch }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const caption = captionOf(sketch);
  return (
    <>
      {caption === null ? null : (
        <Text numberOfLines={1} style={styles.caption}>
          {caption}
        </Text>
      )}
      <View style={styles.scene}>
        <Frame frame={sketch.frame} />
        {sketch.tiles.map((tile) => (
          <Tile key={tile.key} tile={tile} />
        ))}
        {sketch.tiles.length === 0 ? <Plants slugs={sketch.loosePlants} /> : null}
        {sketch.hiddenTiles > 0 ? (
          <Text style={styles.more}>{`+${String(sketch.hiddenTiles)}`}</Text>
        ) : null}
      </View>
    </>
  );
}

export function GardenPreview({
  flow,
  slim,
}: {
  readonly flow: OnboardingHandle;
  readonly slim: boolean;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  const keyboardShown = useKeyboardShown();
  if (keyboardShown) return null;
  const sketch = sketchOf(flow.state.answers, flow.plans);
  return (
    <View
      accessibilityLabel={sketch.summary}
      accessibilityRole="image"
      accessible
      style={styles.wrap}
    >
      <View importantForAccessibility="no-hide-descendants" style={styles.inner}>
        {slim ? <Strip sketch={sketch} /> : <Scene sketch={sketch} />}
      </View>
    </View>
  );
}
