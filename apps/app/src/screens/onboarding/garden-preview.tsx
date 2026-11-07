import type { Exposure } from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import {
  MOST_TILES,
  sketchOf,
  type GardenSketch,
  type SketchTile,
} from '../../garden/garden-sketch';
import { Plants, VESSEL_WIDTH, Vessel, type CountBelow } from '../../garden/containers/pot-drawing';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import { useContainerWidth, useTextScale } from '../../layout/use-width';
import { WIZARD_GUTTER } from '../../garden/setup/onboarding-frame';
import { textStyle, useThemed } from '../../ui/theme';

const SCENE_HEIGHT = 58;
const SCENE_GAP = tokens.space.xs;
const MORE_MARK_SLOTS = 1;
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
      gap: SCENE_GAP,
      justifyContent: 'center',
      overflow: 'hidden',
      paddingBottom: tokens.space['2xs'],
    },
    frame: StyleSheet.absoluteFill,
    tile: {
      alignItems: 'center',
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

function usePreviewScale(): number {
  const room = useContainerWidth(WIZARD_GUTTER) - MOST_TILES * SCENE_GAP;
  const fullest = (MOST_TILES + MORE_MARK_SLOTS) * VESSEL_WIDTH;
  return Math.min(useTextScale(), room / fullest);
}

function Tile({
  tile,
  scale,
  countBelow,
}: {
  readonly tile: SketchTile;
  readonly scale: number;
  readonly countBelow: CountBelow | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={[styles.tile, { width: VESSEL_WIDTH * scale }]}>
      <Plants slugs={tile.plants} />
      <Vessel countBelow={countBelow} count={tile.count} kind={tile.kind} scale={scale} />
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

function countBelowOn(frame: GardenSketch['frame']): CountBelow {
  return frame === 'indoor' || frame === 'greenhouse' ? 'onPaleFrame' : 'onTheme';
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
  const icons = stripPlantsOf(sketch);
  return (
    <View style={styles.strip}>
      {icons.length === 0 ? null : <Plants size={STRIP_PLANT_SIZE} slugs={icons} />}
      <Text style={styles.stripText}>{sketch.summary}</Text>
    </View>
  );
}

function useCountBelow(sketch: GardenSketch, scale: number): CountBelow | null {
  const textOutgrowsVessel = useTextScale() > scale;
  return textOutgrowsVessel && sketch.tiles.some((tile) => tile.count > 1)
    ? countBelowOn(sketch.frame)
    : null;
}

function Scene({ sketch }: { readonly sketch: GardenSketch }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scale = usePreviewScale();
  const minHeight = SCENE_HEIGHT * scale;
  const countBelow = useCountBelow(sketch, scale);
  return (
    <>
      {sketch.town === null ? null : <Text style={styles.caption}>{sketch.town}</Text>}
      <View style={[styles.scene, { minHeight }]}>
        <Frame frame={sketch.frame} />
        {sketch.tiles.map((tile) => (
          <Tile countBelow={countBelow} key={tile.key} scale={scale} tile={tile} />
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
  const sketch = sketchOf(flow.state.answers, flow.plans, flow.state.cursor.route !== 'Shortlist');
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
