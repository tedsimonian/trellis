import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ContainerKind } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import type { Need } from '../../garden/attention';
import { sceneCaptions } from '../../garden/copy';
import {
  potOutline,
  SCENE_ASPECT,
  SCENE_GUTTER,
  sunPathOf,
  type GroundLayer,
  type PlacedContainer,
  type PlacedGlyph,
  type PlotScene,
} from '../../garden/plot';
import { PLANNED } from '../../garden/stage';
import type { StatusRole } from '../../day/card';
import { useContainerWidth, useSceneWidth } from '../../layout/use-width';
import { textStyle, useScheme, useThemed } from '../../theme';
import { PlantGlyph } from './plant-glyph';
import { PlantingSite } from './planting-site';

/**
 * The garden plot, drawn.
 *
 * Three primitives and nothing else: a ground layer that says where this place
 * is, container shapes that are the gardener's own beds and pots, and plant
 * glyphs standing in them. `garden/plot.ts` worked out every number below, so
 * this file holds no rule of its own; it decides only which token each shape is
 * filled with.
 *
 * There is no text inside the drawing. A word here would be drawn at the scene's
 * own scale rather than at a step of the type scale, so it could not honour the
 * outdoor floor and would not grow when the phone's text size did.
 * Anything the picture cannot carry is stated underneath it, in real type.
 *
 * There is no pan and no zoom. A garden is not a map to be navigated, and a
 * gesture that moves the picture is a gesture that can lose it. The frame does
 * not grow either: a July scene is drawn in the same box as an April one and the
 * plants get smaller inside it.
 */

/** How much of the sky band the sun's disc takes up. */
const SUN_RADIUS_SHARE = 0.3;

/**
 * How heavy the sun path's dashed line is drawn, in scene units.
 *
 * `garden-plot.html` strokes the arc at 1.6, which is between the hairline and
 * the meaningful weight and on neither. The line depicts a track rather than
 * carrying a status, so it is drawn as the card draws it and named here.
 */
const SUN_PATH_WIDTH = 1.6;

/**
 * The dash and the gap of that line, in scene units.
 *
 * The card's own `stroke-dasharray="4 4"`. It is a dashed line because the sun
 * path is where the sun will be rather than where anything is, and a solid arc
 * over a garden would read as a thing standing in it.
 */
const SUN_PATH_DASH = '4 4';

/** How far outside a container's own edge its ring is drawn. */
const RING_INSET = 3;

/** How many mullions divide a greenhouse's glazing. */
const GLAZING_BARS = 3;

/** The colour role each status hue draws its ring in. */
const RING_ROLE: Readonly<Record<StatusRole, Parameters<typeof color>[0]>> = {
  late: 'status.late.base',
  cold: 'status.cold.base',
  due: 'status.due.base',
  growth: 'status.growth.base',
  rest: 'status.rest.base',
};

/**
 * What each kind of container is made of.
 *
 * Open ground is the exception and is deliberately the same colour as the soil
 * inside it, because open ground has no edge: what the drawing shows there is a
 * worked patch inside drier ground, not a thing with a rim.
 */
const MATERIAL_BY_KIND: Readonly<Record<ContainerKind, string>> = {
  ground: tokens.color.earth.soilDry,
  raised_bed: tokens.color.earth.timber,
  grow_bag: tokens.color.neutral['ink-300'],
  windowsill_tray: tokens.color.earth.stone,
  pot: tokens.color.earth.terracotta,
  plastic_container: tokens.color.neutral['ink-300'],
};

/**
 * What the plants stand in, which is the same wherever they are standing.
 *
 * The palette's own name for it since token version 3.4.0. It was `soilWet`
 * until then, which is a full step darker than the fill `garden-plot.html`
 * draws inside a bed and inside a pot, and measured 1.291 apart from it.
 */
const SOIL = tokens.color.earth.soilBed;

/** The ground a scene's containers sit on, and what the sky over them looks like. */
function GroundView({
  layer,
  width,
  height,
}: {
  readonly layer: GroundLayer;
  readonly width: number;
  readonly height: number;
}): React.JSX.Element {
  if (layer.kind === 'indoor') {
    return (
      <G>
        <Rect fill={tokens.color.earth.wall} height={layer.windowHeight} width={width} />
        <Rect
          fill={tokens.color.earth.glass}
          height={layer.windowHeight - SCENE_GUTTER * 2}
          stroke={tokens.color.neutral['paper-300']}
          strokeWidth={tokens.border.meaningful}
          transform={`translate(${SCENE_GUTTER} ${SCENE_GUTTER})`}
          width={width - SCENE_GUTTER * 2}
        />
        {/*
          Indoors does not stand on earth, so this band is not `earth.ground`
          and the closeness of `ground` to `wall` is why: the two measure 1.088
          apart and the palette keeps them out of one drawing. The card draws
          the whole indoor room in `earth.wall` with a stone sill across it,
          which this scene does not draw yet, so the band under the window is
          still the paper step it has always been. It is the one part of this
          picture the palette has no answer for.
        */}
        <Rect
          fill={tokens.color.neutral['paper-200']}
          height={height - layer.windowHeight}
          transform={`translate(0 ${layer.windowHeight})`}
          width={width}
        />
      </G>
    );
  }

  const sky = layer.glazed ? tokens.color.earth.glass : tokens.color.earth.sky;
  const arc = sunPathOf(width, layer.skyHeight);
  return (
    <G>
      <Rect fill={sky} height={layer.skyHeight} width={width} />
      {/*
        The earth a space stands on, and the palette's own name for it since
        token version 3.4.0. It was `paper-200` until then, which is a page
        colour standing in for a ground colour and measured 1.094 apart from the
        one `garden-plot.html` draws.
      */}
      <Rect
        fill={tokens.color.earth.ground}
        height={height - layer.skyHeight}
        transform={`translate(0 ${layer.skyHeight})`}
        width={width}
      />
      {/*
        The sun's whole day, drawn after the ground for the reason the card draws
        it there: the arc stands on the horizon, so half its weight falls below
        the line at each end, and ground drawn over it would clip both feet.
      */}
      <Path
        d={`M${arc.startX} ${arc.y}A${arc.radiusX} ${arc.radiusY} 0 0 1 ${arc.endX} ${arc.y}`}
        fill="none"
        stroke={tokens.color.earth.sunPath}
        strokeDasharray={SUN_PATH_DASH}
        strokeWidth={SUN_PATH_WIDTH}
      />
      {/*
        The one warm accent in the picture, and the palette's own name for it.
        `garden-plot.html` draws the disc in `#D9963A`, which is `earth.bloom` to
        the digit, so nothing here is picked by eye. It was filled with
        `paper-50` until 2026-08-14, which drew the sun in the colour of the page.

        It stands on the arc's own track rather than across the scene's width, so
        each end of the day sits on the foot of the path instead of a whole inset
        outside it. A north-facing bed draws no disc at all, because the sun does
        not cross the sky this scene shows; `garden/plot.ts` decides that.
      */}
      {layer.sunAlongTrack === undefined ? null : (
        <Circle
          cx={arc.startX + (arc.endX - arc.startX) * layer.sunAlongTrack}
          cy={layer.skyHeight / 2}
          fill={tokens.color.earth.bloom}
          r={layer.skyHeight * SUN_RADIUS_SHARE}
        />
      )}
      {layer.glazed ? <Glazing height={height} width={width} /> : null}
    </G>
  );
}

/**
 * The frame over a greenhouse, and never a drop of rain under it.
 *
 * A greenhouse is the outdoor sky with glass over it: the same sun, the same
 * season, and no weather at all. Drawing rain inside one would claim the model
 * knows something about the air in there that it does not.
 */
function Glazing({
  width,
  height,
}: {
  readonly width: number;
  readonly height: number;
}): React.JSX.Element {
  const bars = Array.from(
    { length: GLAZING_BARS },
    (_unused, index) => (width * (index + 1)) / (GLAZING_BARS + 1),
  );
  return (
    <G>
      {bars.map((x) => (
        <Path
          d={`M${x} 0V${height}`}
          key={x}
          stroke={tokens.color.earth.glass}
          strokeWidth={tokens.border.meaningful}
        />
      ))}
      {/*
        The frame around the glass, at the same weight as the bars inside it.
        The system's own glass drawing strokes the frame and the mullions at one
        width, and this line depicts a thing rather than reporting a status, so
        it takes the meaningful weight and not the heavy one.
      */}
      <Rect
        fill="none"
        height={height}
        stroke={tokens.color.earth.glass}
        strokeWidth={tokens.border.meaningful}
        width={width}
      />
    </G>
  );
}

/**
 * A pot, which is the one container seen from the side.
 *
 * `garden-plot.html` draws it as a rim across the mouth with a body hanging
 * under it, narrowing from the shoulder to the foot and rounded off at the two
 * bottom corners. The taper is the whole of what makes a pot read as a pot
 * rather than as a box on its end, and until 20 August 2026 the app drew the
 * box. Every figure comes from `potOutline`, so this decides no shape of its
 * own.
 *
 * @param props.container - The pot, placed.
 */
function PotShape({ container }: { readonly container: PlacedContainer }): React.JSX.Element {
  const { mouth, shoulder, foot, radius } = potOutline(container);
  const left = container.x;
  const right = container.x + container.width;
  const shoulderY = container.y + mouth;
  const footY = container.y + container.height;
  return (
    <G>
      <Path
        d={[
          `M${left + shoulder} ${shoulderY}`,
          `H${right - shoulder}`,
          `L${right - foot} ${footY - radius}`,
          `A${radius} ${radius} 0 0 1 ${right - foot - radius} ${footY}`,
          `H${left + foot + radius}`,
          `A${radius} ${radius} 0 0 1 ${left + foot} ${footY - radius}`,
          'Z',
        ].join('')}
        fill={MATERIAL_BY_KIND[container.kind]}
      />
      {/*
        The rim across the mouth, which is the line the plants stand on and the
        only part of a pot that shows what is in it. It runs the pot's full
        width where the body is inset, which is the shoulder the card draws.
      */}
      <Rect
        fill={tokens.color.earth.soilRim}
        height={mouth}
        rx={tokens.radius.xs}
        transform={`translate(${container.x} ${container.y})`}
        width={container.width}
      />
    </G>
  );
}

/**
 * A bed, a tray, a bag or a patch of open ground, all of which are looked down into.
 *
 * One rounded rectangle, because the soil is the whole of it and there is no
 * side to see.
 *
 * @param props.container - The container, placed.
 */
function BedShape({ container }: { readonly container: PlacedContainer }): React.JSX.Element {
  return (
    <Rect
      fill={MATERIAL_BY_KIND[container.kind]}
      height={container.height}
      rx={tokens.radius.xs}
      transform={`translate(${container.x} ${container.y})`}
      width={container.width}
    />
  );
}

/** The thing itself, then the soil in it, which is what the plants stand on. */
function ContainerShape({ container }: { readonly container: PlacedContainer }): React.JSX.Element {
  return (
    <G>
      {container.form === 'pot' ? (
        <PotShape container={container} />
      ) : (
        <BedShape container={container} />
      )}
      <Rect
        fill={SOIL}
        height={container.soilHeight}
        transform={`translate(${container.soil.x} ${container.soil.y})`}
        width={container.soilWidth}
      />
    </G>
  );
}

/**
 * The one ring a container gets when it has something to say.
 *
 * A ring and never a badge, and one hue rather than a count: kind and urgency
 * are the same axis in this system, so the colour already says which kind of
 * pressure the work is under. What the work actually is sits in the cards below
 * the picture, where it can be read.
 */
function AskingRing({
  container,
  need,
  scheme,
}: {
  readonly container: PlacedContainer;
  readonly need: Need | undefined;
  readonly scheme: ColorScheme;
}): React.JSX.Element | null {
  if (need === undefined) return null;
  return (
    <Rect
      fill="none"
      height={container.height + RING_INSET * 2}
      rx={tokens.radius.sm}
      stroke={color(RING_ROLE[need.role], scheme)}
      // The heavy weight, which is the one the system gives a line that carries
      // state. Saying this container is asking, in the hue of what it is asking
      // for, is the whole job of this ring.
      strokeWidth={tokens.border.heavy}
      transform={`translate(${container.x - RING_INSET} ${container.y - RING_INSET})`}
      width={container.width + RING_INSET * 2}
    />
  );
}

/**
 * One plant, or the spot a plant is going into.
 *
 * The one branch in this file, and it is here rather than inside `PlantGlyph`
 * because a site is not a growth stage: it is what the drawing says while there
 * is nothing to draw a stage of. See `planting-site.tsx`.
 */
function GlyphView({
  glyph,
  scheme,
}: {
  readonly glyph: PlacedGlyph;
  readonly scheme: ColorScheme;
}): React.JSX.Element {
  if (glyph.plant.state === PLANNED) {
    return <PlantingSite scheme={scheme} size={glyph.size} x={glyph.x} y={glyph.y} />;
  }
  return (
    <PlantGlyph
      archetype={glyph.plant.archetype}
      cropPart={glyph.plant.cropPart}
      leaf={glyph.plant.leaf}
      size={glyph.size}
      stage={glyph.plant.state}
      x={glyph.x}
      y={glyph.y}
    />
  );
}

/** One container, its soil, and everything standing in it. */
function ContainerView({
  container,
  need,
  scheme,
}: {
  readonly container: PlacedContainer;
  readonly need: Need | undefined;
  readonly scheme: ColorScheme;
}): React.JSX.Element {
  return (
    <G>
      <ContainerShape container={container} />
      {container.glyphs.map((glyph) => (
        <GlyphView glyph={glyph} key={glyph.key} scheme={scheme} />
      ))}
      <AskingRing container={container} need={need} scheme={scheme} />
    </G>
  );
}

/**
 * Where a scene's width comes from, and why it is not decided here.
 *
 * A scene fills like everything else: `layout/width.ts` answers the whole space
 * with the content region less `space.sm` each side, and a scene that has
 * become part of something else with the container itself. The two insets are
 * different on purpose. `garden-plot.html` and `garden-scale.html` both wrap the
 * scene in `padding:0 12px` while the cards and chips under it stay at the
 * gutter, so the picture of the place is the widest thing on the screen; a
 * caption at the drawing's own inset would line up with nothing else on it.
 *
 * **The height is never a figure.** It is the width through the scene's own 348
 * by 230 coordinate space, which is `SCENE_ASPECT`, at every width: 388 draws
 * 256.44 tall on the reference phone and 603 draws 398.53 on the captain's
 * unfolded panel. `layout.drawnBoxMaxHeight` and `layout.drawnBoxMaxWidth` were
 * both removed from the design system on 17 August 2026, and 388 came back as
 * `layout.drawnBoxMinWidth`: a floor on how small a plant may be drawn rather
 * than a cap on how large the box may be. What happens under that floor is the
 * shortlist `garden-scale.html` already specifies, not a smaller picture.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    caption: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
    captions: {
      gap: tokens.space['2xs'],
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.xs,
    },
    // Where the picture sits: it is given its width as a number, so all this
    // does is stand it in the middle of whatever the surface left.
    drawing: {
      alignItems: 'center',
    },
    // The picture itself: one fixed shape, at the width the layout module
    // answered with, and as tall as that width makes it.
    picture: {
      aspectRatio: SCENE_ASPECT,
    },
    // A bed at rest. `garden-paused-space.html` puts the dashed boundary on the
    // box the scene is drawn into rather than inside the scene, so the scene
    // stays one drawing at two sizes and the thumbnail carries the same mark
    // from its own stylesheet. `radius.md` and the clip are the card's own, and
    // they are on this style rather than on the plain picture because a picture
    // with no boundary has no corner to round.
    //
    // Nothing else about the drawing moves: the card refuses lowering the
    // scene's opacity, drawing the containers empty and greying the name, each
    // for a reason of its own.
    pictureResting: {
      borderColor: color('border.strong', scheme),
      borderRadius: tokens.radius.md,
      borderStyle: 'dashed',
      borderWidth: tokens.border.hairline,
      overflow: 'hidden',
    },
    frame: {
      alignSelf: 'stretch',
    },
  });
}

/**
 * How wide a scene is allowed to be drawn.
 *
 * `space` is the whole space, which is the drawing's own surface and runs wider
 * than the prose. `column` is a drawing that has become part of something else,
 * such as a shortlist under a heading that names what it is a shortlist of: it
 * is no longer the whole space, and a picture indented differently from its own
 * heading reads as a different thing.
 */
export type SceneWidth = 'space' | 'column';

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The three primitives, filling whatever box they are put in.
 *
 * The one drawing of a garden scene in the app. It fills its parent rather than
 * setting a size, so the same drawing serves the plot at full width and the
 * thumbnail at the head of a row, and a space cannot be drawn one way large and
 * another way small.
 *
 * @param props.scene - The geometry, already worked out.
 * @param props.needs - What each container is asking for, which is what a ring
 *        means. Empty draws no ring at all.
 */
export function SceneDrawing({
  scene,
  needs,
}: {
  readonly scene: PlotScene;
  readonly needs: ReadonlyMap<string, Need>;
}): React.JSX.Element {
  const scheme = useScheme();
  return (
    <Svg
      height="100%"
      opacity={tokens.theme.sceneOpacity[scheme]}
      viewBox={`0 0 ${scene.width} ${scene.height}`}
      width="100%"
    >
      <GroundView height={scene.height} layer={scene.ground} width={scene.width} />
      {scene.containers.map((container) => (
        <ContainerView
          container={container}
          key={container.key}
          need={needs.get(container.containerId)}
          scheme={scheme}
        />
      ))}
    </Svg>
  );
}

/**
 * Draws a whole scene, and states underneath it whatever it could not carry.
 *
 * A container is named here whatever is standing in it, because the name is the
 * gardener's own word for the thing; only the count of what is in it waits for
 * the counting threshold. The last line is what the picture could not fit at
 * all, which a crowded space reaches once the plant-size floor stops the scene
 * shrinking. `sceneCaptions` holds every one of those rules, so this component
 * renders the lines it is given and decides nothing.
 *
 * The captions live on this component and not on `SceneDrawing`, which is what
 * keeps them off a thumbnail: a thumbnail is a space at a glance and the row it
 * heads already carries the space's own name, so a stack of container names
 * under a 57dp drawing would be most of what a gardener saw of the picture.
 *
 * @param props.scene - The geometry, already worked out.
 * @param props.needs - What each container is asking for, which is what a ring means.
 * @param props.label - One sentence naming the place, for a gardener who cannot see it.
 * @param props.width - How wide the drawing may be. Defaults to the whole space.
 */
export function PlotSceneView({
  scene,
  needs,
  label,
  width = 'space',
  resting = false,
}: {
  readonly scene: PlotScene;
  readonly needs: ReadonlyMap<string, Need>;
  readonly label: string;
  readonly width?: SceneWidth;
  /** Whether the bed is at rest, which puts the dashed boundary on the box. */
  readonly resting?: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const captions = sceneCaptions(scene);
  // Both readings every time, because a hook cannot be called conditionally,
  // and the variant picks between them. Neither one is a cap: they are the two
  // widths the surface has to offer, and the picture takes all of whichever it
  // is given.
  const spaceWidth = useSceneWidth();
  const columnWidth = useContainerWidth();
  const box = width === 'column' ? columnWidth : spaceWidth;

  return (
    <View style={styles.frame}>
      <View style={styles.drawing}>
        <View
          accessibilityLabel={label}
          accessibilityRole="image"
          style={[styles.picture, resting && styles.pictureResting, { width: box }]}
        >
          <SceneDrawing needs={needs} scene={scene} />
        </View>
      </View>
      {captions.length === 0 ? null : (
        <View style={styles.captions}>
          {captions.map((caption) => (
            <Text key={caption.key} style={styles.caption}>
              {caption.line}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}
