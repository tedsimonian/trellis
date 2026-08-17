import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ContainerKind } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import type { Need } from '../../garden/attention';
import { containerCaption } from '../../garden/copy';
import {
  SCENE_ASPECT,
  SCENE_GUTTER,
  sunPathOf,
  type GroundLayer,
  type PlacedContainer,
  type PlotScene,
} from '../../garden/plot';
import type { StatusRole } from '../../day/card';
import { textStyle, useScheme, useThemed } from '../../theme';
import { PlantGlyph } from './plant-glyph';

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
 * outdoor floor of 15 and would not grow when the phone's text size did.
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
      */}
      <Circle
        cx={width * layer.sunShare}
        cy={layer.skyHeight / 2}
        fill={tokens.color.earth.bloom}
        r={layer.skyHeight * SUN_RADIUS_SHARE}
      />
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
 * The thing itself: a bed seen from above, or a pot seen from the side.
 *
 * A pot gets a rim strip across its top, which is the line its plants stand on
 * and the only part of a pot that shows what is in it. A bed does not, because a
 * bed is looked down into and its soil is the whole of it.
 */
function ContainerShape({ container }: { readonly container: PlacedContainer }): React.JSX.Element {
  const pot = container.form === 'pot';
  return (
    <G>
      <Rect
        fill={MATERIAL_BY_KIND[container.kind]}
        height={pot ? container.height - RING_INSET : container.height}
        rx={tokens.radius.xs}
        transform={`translate(${container.x} ${pot ? container.y + RING_INSET : container.y})`}
        width={container.width}
      />
      {pot ? (
        <Rect
          fill={tokens.color.earth.soilRim}
          height={container.soilHeight * 2}
          rx={tokens.radius.xs}
          transform={`translate(${container.x} ${container.y})`}
          width={container.width}
        />
      ) : null}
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
        <PlantGlyph
          archetype={glyph.plant.archetype}
          cropPart={glyph.plant.cropPart}
          key={glyph.key}
          leaf={glyph.plant.leaf}
          size={glyph.size}
          stage={glyph.plant.stage}
          x={glyph.x}
          y={glyph.y}
        />
      ))}
      <AskingRing container={container} need={need} scheme={scheme} />
    </G>
  );
}

/**
 * How far a scene that stands for the whole space sits inside the screen, in dp.
 *
 * Narrower than the reading column, because a scene is looked at rather than
 * read. `garden-plot.html` and `garden-scale.html` both wrap the scene in
 * `padding:0 12px` while the cards and chips under it stay at the gutter, so
 * the picture of the place is the widest thing on the screen. It is a step of
 * the spacing scale rather than a figure of the drawing's own, and it is the
 * same step `SCENE_GUTTER` spaces the containers inside the picture by.
 *
 * The captions under it are real type and stay in the reading column at
 * `layout.screenGutter`, which is why the two insets are stated apart here
 * rather than inherited from one wrapper. A caption at the drawing's own inset
 * lines up with nothing else on the screen.
 */
const SCENE_INSET = tokens.space.sm;

/**
 * How big the drawing may be drawn, in dp.
 *
 * The captain settled it as a size in device-independent pixels rather than as
 * a proportion of the screen on 14 August 2026. A ceiling stops a gardener
 * seeing their garden smaller on a bigger phone, which reads as the app getting
 * worse; the proportional alternative, 200dp against the shortest supported
 * screen's scrolling area, was rejected with it.
 *
 * **Both figures are the design system's own as of token version 3.8.0**, and
 * neither is named here any more. `layout.drawnBoxMaxWidth` is 388, which is
 * the 412dp reference phone less `space.sm` each side, and that inset is
 * `SCENE_INSET`. `layout.drawnBoxMaxHeight` is 256, which is that width through
 * the scene's own 348 by 230 coordinate space: 388 x 230 / 348 = 256.4368,
 * taken to the four point step it lands on. The two are one cap stated twice
 * and they agree to 0.44dp, so the height is the one that binds. The system's
 * own card says the same thing from the other side: at 412 the scene's height
 * "lands 0.44 over the height cap, which is where that cap was derived from".
 *
 * What binding costs is 0.44dp of the scene's own ratio rather than 0.44dp of
 * the picture, because a clamped height does not pull the width back with it.
 * Measured off the 412 capture, the box draws 387.6 by 256 against the card's
 * 388.00 by 256.42, which is a squeeze of 0.16 per cent and is what both
 * published figures ask for. Taking the width from the token rather than
 * deriving it from the height widened that box by a quarter of a dp; nothing
 * else about the picture moved.
 *
 * The height is deliberately not `layout.drawnBoxAspect` applied to the width.
 * That ratio is what a thumbnail box is drawn at, no thumbnail is ever 388
 * wide, and 388 through it gives 301.78, which the width cap means the system
 * could state and never reach.
 *
 * **Both are now a backstop rather than a working limit, and the block is what
 * does the job.** The box is the block less `SCENE_INSET` each side and the
 * block stops at `layout/width.ts`'s own cap, so the picture is never offered more
 * than 388 whatever the screen does. Before the cap it would have wanted 451dp
 * of height on the captain's unfolded 707dp panel, which is what these two were
 * carrying on their own. The one thing the height still does is shave the 0.44
 * above. Keep them: they are the design system's own rule 2, and they are what
 * would hold if the block ever stopped being the narrower of the two.
 */
const PLOT_MAX_HEIGHT = tokens.layout.drawnBoxMaxHeight;

/** The other half of that cap, which the scene's own shape makes the looser one. */
const PLOT_MAX_WIDTH = tokens.layout.drawnBoxMaxWidth;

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
    // The whole space: the drawing takes the wider inset of its own.
    drawingSpace: {
      paddingHorizontal: SCENE_INSET,
    },
    // The picture itself: one fixed shape, filling the width it is given until
    // the ceiling stops it, and centred in whatever is left after that.
    picture: {
      alignSelf: 'center',
      aspectRatio: SCENE_ASPECT,
      maxHeight: PLOT_MAX_HEIGHT,
      maxWidth: PLOT_MAX_WIDTH,
      width: '100%',
    },
    // Part of something else: the drawing stays in the reading column, so both
    // halves take the same inset.
    drawingColumn: {
      paddingHorizontal: tokens.layout.screenGutter,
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
 * the counting threshold. `containerCaption` holds both halves of that rule, so
 * this component renders the lines it is given and decides nothing.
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
}: {
  readonly scene: PlotScene;
  readonly needs: ReadonlyMap<string, Need>;
  readonly label: string;
  readonly width?: SceneWidth;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const captions = scene.containers.flatMap((container) => {
    const line = containerCaption(container.label, container.tally);
    return line === null ? [] : [{ key: container.key, line }];
  });

  return (
    <View style={styles.frame}>
      <View style={width === 'column' ? styles.drawingColumn : styles.drawingSpace}>
        <View accessibilityLabel={label} accessibilityRole="image" style={styles.picture}>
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
