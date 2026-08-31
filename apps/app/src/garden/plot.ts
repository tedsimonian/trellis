import { tokens } from '@trellis/design-tokens';
import { assertNever, type Container, type ContainerKind, type GardenSpace } from '@trellis/domain';

import { FORM_BY_KIND, type ContainerForm } from './container-form';
import { containerRung, type ContainerRung } from './scale';
import { TALLY_JOINER, tallyPlanned } from './copy';
import type { GlyphPlant } from './planting';
import { isInTheGround } from './stage';

/**
 * The garden plot, worked out as geometry before anything is drawn.
 *
 * A space is drawn rather than described, and the drawing is three primitives:
 * a ground layer, container shapes and plant glyphs. This module produces all
 * three as plain numbers so that the component below it holds no rule of its own
 * and so that the whole layout can be tested without a renderer.
 *
 * Two decisions run through everything here. The frame does not grow: a July
 * scene is drawn in the same box as an April one and the plants get smaller
 * inside it, because a scene that grew or scrolled sideways would stop being
 * readable at a glance and a glance is the whole point of a picture. And depth
 * is draw order rather than perspective: rows are emitted back to front so that
 * a mature glyph overlapping the row behind it reads as a closed canopy, with no
 * shadows, no scaling by row and no vanishing point.
 */

/**
 * The width of the scene's coordinate space.
 *
 * A viewBox rather than a size: the scene is drawn at this width and scaled to
 * whatever the phone is, so every figure below is a proportion of a picture and
 * not a length on a screen.
 */
const SCENE_WIDTH = 348;

/**
 * The height of that coordinate space.
 *
 * The captain settled the shape on 14 August 2026: the picture is a fixed 348 by
 * 230, which is `garden-plot.html`'s own `viewBox`, and it is the same object on
 * every screen and in every garden. So the height is the card's and never the
 * sum of whatever rows a garden happens to have; a small garden gets more ground
 * around it rather than a shorter picture. Measured before that call, the design
 * drew 256dp and the app drew 167dp on the same garden.
 */
const SCENE_HEIGHT = 230;

/**
 * The shape of the picture, which is what the box holding it is given.
 *
 * Derived from the two figures above rather than stated again, so the drawn box
 * and the coordinate space can never disagree.
 */
export const SCENE_ASPECT = SCENE_WIDTH / SCENE_HEIGHT;

/**
 * The gap between containers, and between a container and the edge of the scene.
 *
 * The design system's own small step rather than a figure of the drawing's own,
 * so the rhythm inside the picture is the rhythm outside it.
 */
export const SCENE_GUTTER = tokens.space.sm;

/**
 * The gap between the ground layer and the first row of containers under it.
 *
 * Fourteen and not the gutter, because that is what every card scene draws and
 * none of them draws twelve: `garden-plot.html` puts its first bed at y 44 under
 * a sky band 30 deep, `garden-scale.html`'s rung one puts one at y 42 under a
 * band of 28, and its rung three, which has no sky at all, opens with 14 of bare
 * ground. Off the spacing scale, so it is named here as the cards' own figure
 * rather than rounded onto a step none of them used.
 *
 * It is the reserve at the foot of the picture as well, so the ground shows the
 * same amount of itself above the first row and below the last.
 */
const SCENE_TOP_GAP = 14;

/** How tall the sky band is on an outdoor scene, before the ground begins. */
const SKY_HEIGHT = 30;

/** Columns a row of containers is packed into when every container is drawn at full size. */
const COLUMNS_AT_FULL_SIZE = 4;

/** Columns a row is packed into once there are too many containers for full size. */
const COLUMNS_WHEN_SCALED = 6;

/**
 * Where a glyph's feet are, as a share of its own box.
 *
 * Every glyph is authored in a 40 by 40 box standing on a ground line four units
 * up from the bottom, so a container can place any of them at any size by
 * setting the box and aligning this line with its soil.
 */
const GLYPH_FOOT_SHARE = 0.9;

/** Rows a container's plants are laid out in once there are too many for one. */
const GRID_ROWS = 2;

/** How much of a container's own width one plant standing alone is drawn at. */
const PORTRAIT_WIDTH_SHARE = 0.86;

/** What one kind of container looks like, in the scene's own units. */
interface ContainerShape {
  /** How many columns of a row it takes up. */
  readonly columns: number;
  /** How tall it is drawn at full size. */
  readonly height: number;
}

/**
 * The drawn size of each kind of container.
 *
 * Which of the two forms it takes lives in `container-form`, because the chip
 * under the picture reads the same fact. Everything left here is a proportion:
 * open ground is the whole width because it has no edges, and a pot is one
 * column because a windowsill holds several.
 *
 * A tray is two columns for that same reason and it is deliberately not four.
 * `garden-scale.html`'s rung three draws a container 312 units wide in a scene
 * of 332, which is four columns, but that container is a cold frame holding four
 * seed trays and this vocabulary has no cold frame: `container_kind.yaml` calls
 * `windowsill_tray` "a shallow indoor tray" that "suits microgreens and nothing
 * that roots". Widening it to four was measured on 20 August 2026 and costs a
 * container: two trays on a sill stop fitting the indoor box at any legible
 * plant size, so one of the two is left undrawn.
 */
const SHAPE_BY_KIND: Readonly<Record<ContainerKind, ContainerShape>> = {
  ground: { columns: 4, height: 96 },
  raised_bed: { columns: 2, height: 96 },
  grow_bag: { columns: 2, height: 62 },
  windowsill_tray: { columns: 2, height: 52 },
  pot: { columns: 1, height: 58 },
  plastic_container: { columns: 1, height: 58 },
};

/** How thick the rim around a bed's soil is drawn. */
const BED_RIM = 7;

/** How deep a pot's rim strip is, which is also the line its plants stand on. */
const POT_RIM = 7;

/**
 * The pot `garden-plot.html` draws, in that card's own scene units.
 *
 * Four figures off one drawing: the rim across its mouth, the shoulder the body
 * hangs from, the foot it stands on, and how far apart the card sets two of
 * them. The pitch is the interesting one, because 72 is exactly the column a
 * four column row gives a container in a scene 348 wide, so the card is saying
 * that a pot does not fill its cell the way a bed does.
 */
const CARD_POT_RIM_WIDTH = 62;
const CARD_POT_SHOULDER_WIDTH = 58;
const CARD_POT_FOOT_WIDTH = 43;
const CARD_POT_PITCH = 72;

/**
 * How wide a pot is drawn, as a share of the cell it is packed into.
 *
 * A pot is a round thing standing in a square cell and the card leaves it that
 * gap. Everything else fills its cell.
 */
const POT_WIDTH_SHARE = CARD_POT_RIM_WIDTH / CARD_POT_PITCH;

/** How far in from each side of the rim a pot's shoulder stands, as a share of its width. */
const POT_SHOULDER_SHARE = (CARD_POT_RIM_WIDTH - CARD_POT_SHOULDER_WIDTH) / 2 / CARD_POT_RIM_WIDTH;

/** How far in from each side its foot stands, as a share of the same width. */
const POT_FOOT_SHARE = (CARD_POT_RIM_WIDTH - CARD_POT_FOOT_WIDTH) / 2 / CARD_POT_RIM_WIDTH;

/**
 * The radius the foot's two corners are drawn at, in scene units.
 *
 * The card's own `a4 4` at each corner of the body's foot. Off the radius scale,
 * so it is taken as the card draws it rather than rounded onto `radius.xs`.
 */
const POT_FOOT_RADIUS = 4;

/**
 * How many rim depths deep a pot's mouth is drawn.
 *
 * The rim itself and the soil sitting in it, which is the band the plants stand
 * on and the point the tapered body below begins at.
 */
const POT_MOUTH_RIMS = 2;

/**
 * The narrowest a column may be drawn, in the scene's own units.
 *
 * A container is a rim around soil, so a column narrower than two rims has no
 * soil left in it at all and the drawing stops being a drawing of a place.
 * Derived from the rim rather than chosen, so it moves the day the rim does.
 *
 * It is one of the two limits on the re-packing below and nothing else reads
 * it. The other is `renderRule.plotGlyphMinSize`, which bites first in any
 * space with something planted in it: a container keeps a usable rim long after
 * the plants standing in it have stopped being legible.
 */
const MIN_COLUMN_WIDTH = BED_RIM * 2;

/** What fills the space behind the containers. */
export type GroundLayer =
  | {
      readonly kind: 'outdoor';
      /** How tall the sky band is. */
      readonly skyHeight: number;
      /**
       * Where the sun sits on its path, as a share of the track it runs on.
       *
       * Absent where the sun never crosses the sky this scene shows, which is a
       * north-facing bed and nothing else. See `sunAlongTrackOf`.
       */
      readonly sunAlongTrack: number | undefined;
      /** True for a greenhouse, which is the sky with a glass frame over it. */
      readonly glazed: boolean;
    }
  | {
      readonly kind: 'indoor';
      /** The window the light comes from, which is also how the aspect was given. */
      readonly windowHeight: number;
    };

/** One plant, placed. */
export interface PlacedGlyph {
  readonly key: string;
  readonly plantingId: string;
  readonly plant: GlyphPlant;
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

/** One container, placed, with its plants in it. */
export interface PlacedContainer {
  readonly key: string;
  readonly containerId: string;
  readonly kind: ContainerKind;
  readonly form: ContainerForm;
  /** The container's own name, on the first of its units and nowhere else. */
  readonly label: string | null;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** The soil, which is the rectangle the plants stand in or on. */
  readonly soil: { readonly x: number; readonly y: number };
  readonly soilWidth: number;
  readonly soilHeight: number;
  /** True where this container has something to say, which is drawn as a ring. */
  readonly asking: boolean;
  readonly glyphs: readonly PlacedGlyph[];
  /**
   * What is in it, once there are too many plants to count by eye.
   *
   * Null below that point, because a count beside four visible plants is the
   * picture arguing with itself.
   */
  readonly tally: string | null;
}

/** A whole scene, ready to draw. */
export interface PlotScene {
  readonly width: number;
  readonly height: number;
  readonly ground: GroundLayer;
  readonly containers: readonly PlacedContainer[];
  /**
   * How many containers the picture meant to draw and could not fit.
   *
   * The picture's own count and not the space's. A space past the shortlist
   * rung has already decided to draw only what is asking, and the surface
   * around the drawing states that in words twice over, so counting it again
   * here would be the picture arguing with the screen it sits on. This counts
   * the ones the box ran out of room for at the plant-size floor, which is the
   * one fact nothing else on the screen knows.
   */
  readonly notDrawn: number;
  /**
   * Which containers those are, in the order the gardener added them.
   *
   * The count alone is what this carried until 25 August 2026, and a count is
   * all a gardener could ever get: the picture said three more containers were
   * not in it and there was nowhere at all to find out which three, so a bed of
   * forty had containers on it that no surface in the app could reach. Nothing
   * a gardener builds is out of reach because there is a lot of it, so the
   * screen folds these into a panel of their own and every one of them is one
   * tap away.
   *
   * The picture's own set, on the same reading `notDrawn` takes: a container the
   * shortlist rung deliberately set aside is not in here, because that rung
   * never meant to draw it and the panel of quiet containers already names it.
   *
   * A container is in here where any of its units went undrawn, so a group of
   * three grow bags the box could fit two of is named once rather than counted
   * as a third of a row. `notDrawn` counts the units, because that is what the
   * picture ran out of room for.
   */
  readonly undrawn: readonly string[];
}

/**
 * How big the scene will be drawn, which is the one thing that changes what
 * stands in a container.
 *
 * A plot is drawn the width of the screen and a thumbnail at a fraction of it,
 * and the same geometry at both sizes is what put a five-pixel plant on a
 * thumbnail. Everything else about the two drawings is identical, deliberately:
 * the ground, the containers and their materials are the place itself and a
 * thumbnail that simplified them would be a different place.
 */
export type SceneSize = 'plot' | 'thumbnail';

/** What the scene needs beyond the space itself. */
export interface PlotInput {
  readonly space: GardenSpace;
  /** The plants in each container, keyed by container identifier. */
  readonly plants: ReadonlyMap<string, readonly GlyphPlant[]>;
  /** Container identifiers with something to say today. */
  readonly asking: ReadonlySet<string>;
  /** How big it will be drawn. A scene is the plot itself unless it says otherwise. */
  readonly drawnAs?: SceneSize;
}

/**
 * How far inside the scene's own edges the sun path stands, in scene units.
 *
 * `garden-plot.html` draws the arc as `M18 30a156 22 0 01312 0` in the same
 * 348 by 230 viewBox this scene uses, so the inset is the card's own 18. It is
 * off the spacing scale, so it is named here as the card's figure rather than
 * rounded onto a step the card did not use.
 */
const SUN_PATH_INSET = 18;

/**
 * How far the arc stands above the horizon at its peak, in scene units.
 *
 * The `22` of that same arc, which puts the top of the path eight units under
 * the top of a thirty unit sky band. Off the scale like the inset, and named
 * for the same reason.
 */
const SUN_PATH_RISE = 22;

/** Compass bearings that put the sun at each end of its path across the scene. */
const SUNRISE_BEARING = 90;
const SUNSET_BEARING = 270;

/** The bearing a space faces when it is looking at the midday sun. */
const MIDDAY_BEARING = 180;

/**
 * The bearing of a bed the sun never crosses the sky in front of.
 *
 * Nought degrees, which is what `BEARING_DEGREES` stores for north, and the one
 * answer the track has no place on at all.
 */
const AWAY_FROM_THE_SUN_BEARING = 0;

/**
 * The two ends of the track, which are the two feet of the arc.
 *
 * Read along the track rather than along the scene, so a bearing at either end
 * stands on the path the card draws. Both were the scene's own edges until
 * 30 August 2026, which put each of them a whole inset outside its own arc with
 * half the disc off the scene.
 */
const SUN_ALONG_TRACK_AT_SUNRISE = 0;
const SUN_ALONG_TRACK_AT_SUNSET = 1;

/**
 * Where the sun sits over a space that faces the midday sun, as a share of the
 * scene's own width.
 *
 * Read off the cards rather than derived. `garden-plot.html` puts the disc at
 * `cx 215.76` in a scene 348 wide and `garden-scale.html`'s rung one puts it at
 * `cx 206` in a scene 332 wide, and each is 0.62 of its own scene's width to the
 * digit. The app read the middle of the scene here until 20 August 2026,
 * which put the sun 42 units left of every specimen in the system.
 */
const SUN_SCENE_SHARE_AT_MIDDAY = 0.62;

/**
 * How far along the track one share of the scene's width stands.
 *
 * The two cards state midday as a share of the whole scene and every other
 * position along the track the arc runs on, so the two frames meet here rather
 * than in each figure. The track is the scene less an inset at each end, so a
 * position `x` in scene units is `(x - inset) / (width - inset * 2)` along it.
 *
 * @param share - A share of the scene's own width.
 * @returns The same place, as a share of the track.
 */
function alongTheTrackFromScene(share: number): number {
  return (share * SCENE_WIDTH - SUN_PATH_INSET) / (SCENE_WIDTH - SUN_PATH_INSET * 2);
}

/** Where the sun sits over a space facing the midday sun, along its own track. */
const SUN_ALONG_TRACK_AT_MIDDAY = alongTheTrackFromScene(SUN_SCENE_SHARE_AT_MIDDAY);

/**
 * Where it sits over a space nobody has been asked about.
 *
 * The peak of the arc, which is 174 in the card's own scene and claims nothing.
 * The midday figure above is a claim about a bearing, so it is not the answer
 * here, and neither is the silence a north-facing bed draws: that one is a fact
 * about where the sun goes and this one is nobody having said.
 */
const SUN_ALONG_TRACK_UNASKED = 0.5;

/** One run of the sun's track: the bearings it covers, and the share at each end. */
interface SunRun {
  readonly fromBearing: number;
  readonly toBearing: number;
  readonly fromShare: number;
  readonly toShare: number;
}

/**
 * The two runs the track is read in.
 *
 * Two rather than one because midday is not halfway along it: the cards put the
 * midday sun at 0.62 of the scene and the ends of the track are the two feet of
 * the arc, so a single straight reading would miss every drawing in the system.
 */
const MORNING: SunRun = {
  fromBearing: SUNRISE_BEARING,
  toBearing: MIDDAY_BEARING,
  fromShare: SUN_ALONG_TRACK_AT_SUNRISE,
  toShare: SUN_ALONG_TRACK_AT_MIDDAY,
};
const AFTERNOON: SunRun = {
  fromBearing: MIDDAY_BEARING,
  toBearing: SUNSET_BEARING,
  fromShare: SUN_ALONG_TRACK_AT_MIDDAY,
  toShare: SUN_ALONG_TRACK_AT_SUNSET,
};

/**
 * How far along one run of the track a bearing stands.
 *
 * @param bearing - The compass bearing, already inside the run.
 * @param run - The run to read it against.
 * @returns The share of the scene's width.
 */
function alongTheTrack(bearing: number, run: SunRun): number {
  const through = (bearing - run.fromBearing) / (run.toBearing - run.fromBearing);
  return run.fromShare + (run.toShare - run.fromShare) * through;
}

/**
 * Where the sun sits, as a share of its own track.
 *
 * The space's own aspect and nothing else: a space facing east is looking at the
 * morning sun and a space facing west is looking at the evening one, so the sun
 * sits where the space is pointed. Midday is not halfway between the two,
 * because the cards put it at `SUN_SCENE_SHARE_AT_MIDDAY`, so the track is read
 * in two runs that meet there.
 *
 * **A north-facing bed draws no disc at all.** `garden-plot.html` and
 * `garden-scale.html` published the whole set of positions on 30 August 2026,
 * and north's is none: the sun passes to the south of the bed, so it never
 * crosses the sky the scene shows and there is nothing there to draw. A low
 * figure would be the picture claiming the sun skims that horizon, and the
 * unasked reading is not it either, because that one means nobody was asked.
 * The app clamped north to the sunrise end until that day, which drew a bed the
 * sun passes behind exactly where it drew one looking at the morning sun.
 *
 * @param aspect - The compass bearing the space faces, or undefined.
 * @returns A share of the track, or undefined where the sun never crosses it.
 */
function sunAlongTrackOf(aspect: number | undefined): number | undefined {
  if (aspect === undefined) return SUN_ALONG_TRACK_UNASKED;
  if (aspect === AWAY_FROM_THE_SUN_BEARING) return undefined;
  const held = Math.min(SUNSET_BEARING, Math.max(SUNRISE_BEARING, aspect));
  return alongTheTrack(held, held <= MIDDAY_BEARING ? MORNING : AFTERNOON);
}

/**
 * The track the sun crosses the sky band on.
 *
 * Half an ellipse standing on the horizon: it leaves the ground at `startX`,
 * stands `radiusY` over it at its peak, and comes back down at `endX`.
 */
export interface SunPathArc {
  /** Where the arc leaves the horizon. */
  readonly startX: number;
  /** Where it meets the horizon again. */
  readonly endX: number;
  /** The horizon itself, which is the bottom of the sky band. */
  readonly y: number;
  /** Half the distance between the two ends. */
  readonly radiusX: number;
  /** How high the arc stands over the horizon at its peak. */
  readonly radiusY: number;
}

/**
 * Where the sun path runs, given the scene it is drawn in.
 *
 * The path is the sun's whole day rather than where the sun is in it, so it is
 * the same arc whichever way the space faces: the card draws one track and
 * moves the disc along it, which is what `sunAlongTrackOf` above already
 * decides. That is why this reads the sky band and nothing else.
 *
 * @param width - The scene's width, in its own coordinate space.
 * @param skyHeight - How tall the sky band is, which is where the horizon sits.
 * @returns The arc, as numbers.
 */
export function sunPathOf(width: number, skyHeight: number): SunPathArc {
  const endX = width - SUN_PATH_INSET;
  return {
    startX: SUN_PATH_INSET,
    endX,
    y: skyHeight,
    radiusX: (endX - SUN_PATH_INSET) / 2,
    radiusY: SUN_PATH_RISE,
  };
}

/**
 * The layer the containers stand on.
 *
 * Indoors is genuinely different rather than outdoors with the weather switched
 * off. There is no sky, because there is none; the light comes from one
 * rectangle the gardener can point at, which is also how they said which way the
 * space faces; and no weather is ever drawn, because an indoor space joins no
 * forecast rule at all. A greenhouse is the outdoor sky with a glass frame over
 * it and never a rain layer, which follows the build plan's own honesty about
 * what a greenhouse model can and cannot know.
 *
 * @param space - The space.
 * @returns The ground layer.
 */
function groundOf(space: GardenSpace): GroundLayer {
  const exposure = space.exposure;
  switch (exposure) {
    case 'indoor':
      return { kind: 'indoor', windowHeight: SKY_HEIGHT * 4 };
    case 'outdoor':
    case 'greenhouse':
      return {
        kind: 'outdoor',
        skyHeight: SKY_HEIGHT,
        sunAlongTrack: sunAlongTrackOf(space.aspect_degrees),
        glazed: exposure === 'greenhouse',
      };
    default:
      return assertNever(exposure, 'groundOf');
  }
}

/** One drawn container before it has been placed: which record it came from, and which of its units. */
interface ContainerUnit {
  readonly container: Container;
  readonly index: number;
  readonly plants: readonly GlyphPlant[];
}

/**
 * Deals a container's plants across the containers it stands for.
 *
 * A container record carries a quantity, so three grow bags by the fence are one
 * row in the data and three things in the garden. The plants are spread evenly
 * rather than piled into the first one, because that is what a gardener with
 * three bags and three tomatoes actually did.
 *
 * @param plants - Everything growing in that container record.
 * @param units - How many containers the record stands for.
 * @returns One list per container, in order.
 */
function dealPlants(
  plants: readonly GlyphPlant[],
  units: number,
): readonly (readonly GlyphPlant[])[] {
  const dealt: GlyphPlant[][] = Array.from({ length: units }, () => []);
  for (const [index, plant] of plants.entries()) {
    dealt[index % units]?.push(plant);
  }
  return dealt;
}

/**
 * How many plants a thumbnail draws in one container.
 *
 * One below the portrait threshold, so every container on a thumbnail takes the
 * portrait layout, which is the one that draws a plant at the container's own
 * size rather than as one cell of a grid. That is what the design system draws:
 * `garden-scale.html` authors six thumbnails and each holds two or three glyphs
 * at about a third of the box, never a dozen at a twentieth of it.
 *
 * A thumbnail is not a map of the bed. It is the claim that something is growing
 * there, which is the difference between a planted place and an empty one, and a
 * glyph five pixels across does not make that claim: the Back beds thumbnail
 * measured three greenish pixels out of 2784 on 2026-08-14.
 */
const THUMBNAIL_PLANTS_PER_CONTAINER = tokens.renderRule.plotPortraitThreshold - 1;

/**
 * The plants one container stands a drawing of, at the size it is drawn at.
 *
 * Which plants rather than how they are laid out, because the layout follows
 * from the count on its own: `densityOf` reads the same threshold this cap is
 * taken from, so a capped container is a portrait without anything having to say
 * so twice.
 *
 * @param plants - Everything in that container.
 * @param size - How big the scene will be drawn.
 * @returns The plants the drawing stands, in the order they were planted.
 */
function plantsDrawn(plants: readonly GlyphPlant[], size: SceneSize): readonly GlyphPlant[] {
  return size === 'thumbnail' ? plants.slice(0, THUMBNAIL_PLANTS_PER_CONTAINER) : plants;
}

/** How big this scene is drawn, which is the plot itself unless it says otherwise. */
function sceneSizeOf(input: PlotInput): SceneSize {
  return input.drawnAs ?? 'plot';
}

/** Every container the space has, one entry per actual container, with its plants. */
function unitsOf(input: PlotInput): readonly ContainerUnit[] {
  const size = sceneSizeOf(input);
  const units: ContainerUnit[] = [];
  for (const container of input.space.containers) {
    const dealt = dealPlants(input.plants.get(container.id) ?? [], container.quantity);
    for (let index = 0; index < container.quantity; index += 1) {
      units.push({ container, index, plants: plantsDrawn(dealt[index] ?? [], size) });
    }
  }
  return units;
}

/** One row of the packed scene. */
interface PackedRow {
  readonly units: readonly ContainerUnit[];
  readonly height: number;
}

/**
 * Packs the containers into rows, left to right, wrapping when a row is full.
 *
 * @param units - The containers, in the order the gardener added them.
 * @param columns - How many columns a row holds.
 * @returns The rows.
 */
function packRows(units: readonly ContainerUnit[], columns: number): readonly PackedRow[] {
  const rows: { units: ContainerUnit[]; height: number }[] = [];
  let used = columns;
  for (const unit of units) {
    const span = spanOf(unit.container.kind, columns);
    const { height } = boxOf(unit.container.kind, columns);
    const row = used + span > columns ? undefined : rows.at(-1);
    if (row === undefined) {
      rows.push({ units: [unit], height });
      used = span;
    } else {
      row.units.push(unit);
      row.height = Math.max(row.height, height);
      used += span;
    }
  }
  return rows;
}

/** How wide one column is, once the gutters have been taken out of the scene. */
function columnWidth(columns: number): number {
  return (SCENE_WIDTH - SCENE_GUTTER * (columns + 1)) / columns;
}

/**
 * How much shorter than full size a container is drawn, at a column count.
 *
 * One figure and not two: a container keeps its own proportions, so a row packed
 * into narrower columns is a shorter row as well as a narrower one. That is what
 * makes the column count the only lever the re-packing below needs.
 *
 * @param columns - How many columns a row holds.
 * @returns The scale, 1 at full size.
 */
function heightScaleOf(columns: number): number {
  return columnWidth(columns) / columnWidth(COLUMNS_AT_FULL_SIZE);
}

/**
 * How many columns of a row one kind of container takes up.
 *
 * Its own span, unless the row is narrower than that, in which case it takes
 * the whole row: open ground is four columns wide and a scene packed into
 * fewer than four columns still has to draw it.
 *
 * @param kind - What the container is.
 * @param columns - How many columns a row holds.
 * @returns The span, in columns.
 */
function spanOf(kind: ContainerKind, columns: number): number {
  return Math.min(SHAPE_BY_KIND[kind].columns, columns);
}

/**
 * How wide the columns one container spans come to, the gutters inside included.
 *
 * The cell it is placed in rather than the shape drawn inside it. The two are
 * the same for everything but a pot, which the card draws narrower than its own
 * cell.
 *
 * @param kind - What the container is.
 * @param columns - How many columns a row holds.
 * @returns The cell's width, in the scene's own units.
 */
function cellWidthOf(kind: ContainerKind, columns: number): number {
  const span = spanOf(kind, columns);
  return columnWidth(columns) * span + SCENE_GUTTER * (span - 1);
}

/**
 * How much of that cell a container is drawn across.
 *
 * One over everything the design system draws edge to edge, and the pot's own
 * share for the one thing it does not.
 *
 * @param kind - What the container is.
 * @returns The share, 1 where the shape fills its cell.
 */
function widthShareOf(kind: ContainerKind): number {
  return FORM_BY_KIND[kind] === 'pot' ? POT_WIDTH_SHARE : 1;
}

/**
 * The box one container is drawn in, at a column count.
 *
 * The one place a column count becomes a size. The packing, the placement and
 * the glyph floor all measure the same container through this, rather than each
 * keeping an arithmetic of its own that has to be kept in step with the others.
 *
 * @param kind - What the container is.
 * @param columns - How many columns a row holds.
 * @returns Its width and height, in the scene's own units.
 */
function boxOf(kind: ContainerKind, columns: number): { width: number; height: number } {
  return {
    width: cellWidthOf(kind, columns) * widthShareOf(kind),
    height: SHAPE_BY_KIND[kind].height * heightScaleOf(columns),
  };
}

/**
 * How tall a stack of packed rows stands, gutters included.
 *
 * @param rows - The rows, in order.
 * @returns The height they take under the ground layer.
 */
function stackHeight(rows: readonly PackedRow[]): number {
  return rows.reduce((total, row) => total + row.height + SCENE_GUTTER, 0);
}

/** The soil rectangle inside a container, which is where the plants stand. */
function soilOf(
  form: ContainerForm,
  x: number,
  y: number,
  width: number,
  height: number,
): { x: number; y: number; width: number; height: number } {
  if (form === 'pot') {
    return { x: x + BED_RIM, y: y + POT_RIM, width: width - BED_RIM * 2, height: POT_RIM };
  }
  return {
    x: x + BED_RIM,
    y: y + BED_RIM,
    width: width - BED_RIM * 2,
    height: height - BED_RIM * 2,
  };
}

/** The outline of a pot, in the scene's own units, as the card draws one. */
export interface PotOutline {
  /** How far under the container's own top the tapered body begins. */
  readonly mouth: number;
  /** How far in from each side the body's shoulder stands. */
  readonly shoulder: number;
  /** How far in from each side its foot stands. */
  readonly foot: number;
  /** The radius the foot's two corners are drawn at. */
  readonly radius: number;
}

/**
 * The silhouette of one placed pot.
 *
 * A pot is seen from the side rather than looked down into, so it is the one
 * container that is not a rectangle: `garden-plot.html` hangs a body off the rim
 * and narrows it to a foot, and that taper is the whole of what makes it read as
 * a pot. The figures are the card's, held as shares of the pot's own width so
 * that a re-packed scene keeps the shape.
 *
 * @param container - A placed container whose form is a pot.
 * @returns The outline, in the scene's own units.
 */
export function potOutline(container: PlacedContainer): PotOutline {
  return {
    mouth: container.soilHeight * POT_MOUTH_RIMS,
    shoulder: container.width * POT_SHOULDER_SHARE,
    foot: container.width * POT_FOOT_SHARE,
    radius: POT_FOOT_RADIUS,
  };
}

/** How a container's plants are laid out, which changes with how many there are. */
export type Density = 'portrait' | 'grid' | 'field';

/**
 * Which of the three layouts a container's plants take.
 *
 * One or two plants are the whole garden and should look like it, so they are
 * drawn as portraits at full height. Up to a dozen are still countable by eye,
 * which is what a gardener wants when they are thinning, so they shrink onto two
 * rows. Above that, twenty overlapping glyphs is a smear and a count is a fact,
 * so the container becomes a texture with what is in it written under the
 * plants.
 *
 * @param plants - How many plants are in the container.
 * @returns The layout.
 */
export function densityOf(plants: number): Density {
  if (plants < tokens.renderRule.plotPortraitThreshold) return 'portrait';
  return plants <= tokens.renderRule.plotMaxGlyphsPerContainer ? 'grid' : 'field';
}

/** How many columns and rows a container's plants are laid out in. */
function gridOf(density: Density, plants: number): { columns: number; rows: number } {
  if (density === 'portrait') return { columns: Math.max(plants, 1), rows: 1 };
  const drawn = Math.min(plants, tokens.renderRule.plotMaxGlyphsPerContainer);
  return { columns: Math.ceil(drawn / GRID_ROWS), rows: GRID_ROWS };
}

/**
 * How big the cell a plant sits in offers to draw it, before the floor.
 *
 * The cell it sits in is the ceiling, and above that the design system's own two
 * caps: a plant in a grid or a field is small enough that a dozen of them fit,
 * and a plant standing alone is drawn at the size the detail view uses. A plant
 * at full size then overflows its cell by the system's mature scale, centred, so
 * that a bed in July reads as a closed canopy rather than as plants sitting
 * politely apart with soil showing between them.
 *
 * This is what the cell offers rather than what is drawn, and the difference is
 * the floor below. The packing reads this one, because a floored size would tell
 * it every column count was fine and it would go on shrinking the picture behind
 * a figure that had stopped moving.
 *
 * @param density - Which of the three layouts the container's plants take.
 * @param cellWidth - How wide one plant's cell is, in the scene's own units.
 * @param cellHeight - How tall it is.
 * @returns The size the cell offers.
 */
function cellGlyphSize(density: Density, cellWidth: number, cellHeight: number): number {
  if (density === 'portrait') {
    return Math.min(cellWidth * PORTRAIT_WIDTH_SHARE, tokens.renderRule.plotDetailGlyphMaxSize);
  }
  return Math.min(cellWidth, cellHeight, tokens.renderRule.plotGlyphMaxSize);
}

/**
 * How big one plant is drawn: what its cell offers, never under the floor.
 *
 * `renderRule.plotGlyphMinSize` is the size below which a plant's growth stages
 * stop being distinguishable, so a drawing past it is decoration claiming to be
 * a garden. The packing above stops shrinking the scene when the next column
 * count would cross it, and this is the other half of the same rule: a cell that
 * is under the floor at the count the scene starts at draws the floor anyway.
 *
 * A pot is why that half is needed. Its soil is the rim its plants stand on
 * rather than a volume they stand in, so `soilOf` gives it `POT_RIM` of height
 * whatever size the pot is drawn at, and a pot holding three plants or more
 * therefore offered half a rim at every column count and every container count.
 * Nothing the packing can do reaches that, because it is not a crowding
 * failure: the plants overlap instead, which is what a pot of seedlings looks
 * like.
 *
 * @param density - Which of the three layouts the container's plants take.
 * @param cellWidth - How wide one plant's cell is, in the scene's own units.
 * @param cellHeight - How tall it is.
 * @returns The size it is drawn at.
 */
function glyphSize(density: Density, cellWidth: number, cellHeight: number): number {
  return Math.max(
    cellGlyphSize(density, cellWidth, cellHeight),
    tokens.renderRule.plotGlyphMinSize,
  );
}

/**
 * The scale a plant at the bottom of its own spine is drawn at.
 *
 * Derived from the mature scale rather than chosen, so the ladder is symmetric
 * about the size a plant is drawn at just before it matures: a seedling sits as
 * far below that size as a mature plant sits above it, in the same ratio. The
 * only figure the render rules publish about how big a plant is drawn relative
 * to its cell is `plotMatureScale`, and inventing a second one would put a
 * number in the app that nothing else could move.
 */
const SEEDLING_SCALE = 1 / tokens.renderRule.plotMatureScale;

/**
 * How big one plant is drawn relative to the size its cell offers.
 *
 * The drawing had two answers to this until 2026-08-21, a base one and a mature
 * one, so a bed carrying nine batches of radish sown three months apart drew all
 * nine at the same size and the succession card's own promise, "the bed is
 * carrying two batches at different sizes", was invisible on the screen that
 * draws the bed. Now a plant still climbing takes the rung its own spine has
 * moved it to.
 *
 * Three of the states are unchanged by design, which is what keeps a bed with
 * one planting per crop drawing exactly as it did: a full-grown plant takes the
 * mature overflow, a spent plant and a planting site take the cell as it is, and
 * so does the last climbing stage before a plant matures.
 *
 * @param plant - The plant.
 * @returns What to multiply the cell's offered size by.
 */
function growthScale(plant: GlyphPlant): number {
  if (plant.fullGrown) return tokens.renderRule.plotMatureScale;
  return SEEDLING_SCALE + plant.growth * (1 - SEEDLING_SCALE);
}

/** Where the plants in one container go. */
function placeGlyphs(
  container: PlacedContainerFrame,
  plants: readonly GlyphPlant[],
): readonly PlacedGlyph[] {
  const density = densityOf(plants.length);
  const { columns, rows } = gridOf(density, plants.length);
  const cellWidth = container.soilWidth / columns;
  const cellHeight = container.soilHeight / rows;
  const base = glyphSize(density, cellWidth, cellHeight);
  const drawn = plants.slice(0, columns * rows);

  return drawn.map((plant, index) => {
    const row = Math.floor(index / columns);
    const column = index % columns;
    // Floored the same way the cell's own size is, because a rung of the ladder
    // below `plotGlyphMinSize` is a plant whose growth stages have stopped being
    // distinguishable, which is the one thing that figure exists to prevent.
    const size = Math.max(base * growthScale(plant), tokens.renderRule.plotGlyphMinSize);
    const groundY = container.soil.y + cellHeight * (row + 1);
    return {
      key: `${container.key}:${String(index)}`,
      plantingId: plant.plantingId,
      plant,
      x: container.soil.x + cellWidth * column + (cellWidth - size) / 2,
      y: groundY - size * GLYPH_FOOT_SHARE,
      size,
    };
  });
}

/** A container that has been placed but whose plants have not been laid out yet. */
type PlacedContainerFrame = Omit<PlacedContainer, 'glyphs' | 'tally'>;

/**
 * What is in a container, once there are too many plants to count by eye.
 *
 * One entry per crop, in the order the gardener first planted it, because that
 * is a fact the picture can no longer carry. By crop and not by planting: two
 * successions of radish are one answer to "what is in this bed", and splitting
 * them would read as a fault rather than as a fact. Below the threshold it says
 * nothing, because the plants are all there and countable and a label would be
 * the drawing arguing with itself.
 *
 * **The entries are joined with a comma, which is what the card writes.**
 * `garden-plot.html` draws the caption as the container's name, a middot, then
 * what is in it: `Bed one · lettuce, radish`. So one middot separates the name
 * from the contents and a comma separates one crop from the next, and this line
 * writes the second of those. It wrote a middot padded with two spaces each side
 * until 2026-08-20, which is neither the card's punctuation nor its width:
 * walkthrough 5's finding 12 measured the caption at 392dp in a 372dp column, so
 * it wrapped mid-phrase and split "40 Radish to plant" across two lines. The
 * card's own separator brings the same line to 361dp.
 */
function tallyOf(plants: readonly GlyphPlant[]): string | null {
  if (densityOf(plants.length) !== 'field') return null;
  const counts = new Map<string, number>();
  for (const plant of plants) {
    // A crop that is chosen and not yet in is counted apart from the same crop
    // standing in the soil: one caption reading "12 radish" over six plants and
    // six outlines would be the drawing and its own caption disagreeing.
    //
    // A plant whose sowing window has shut is still counted here as one still to
    // plant, and deliberately: this line is a count by crop, which is the whole
    // of what `garden-density.html` gives it, and the count has not changed. The
    // chip beside it is where that state is stated, in the plant list's own
    // words. See `garden/sowing-closed.ts`.
    const name = isInTheGround(plant.state) ? plant.cropName : tallyPlanned(plant.cropName);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, count]) => `${String(count)} ${name}`).join(TALLY_JOINER);
}

/** Lays one packed row out across the scene, at a given top edge. */
function placeRow(
  row: PackedRow,
  top: number,
  columns: number,
  asking: ReadonlySet<string>,
): readonly PlacedContainer[] {
  const placed: PlacedContainer[] = [];
  let x = SCENE_GUTTER;
  for (const unit of row.units) {
    const cell = cellWidthOf(unit.container.kind, columns);
    const box = boxOf(unit.container.kind, columns);
    const frame = frameOf(unit, {
      // Centred in its cell, because a shape narrower than the columns it was
      // dealt has to stand somewhere and the middle is the only place that
      // treats a row of them evenly. Only a pot is narrower, so the offset is
      // zero for everything else and the row is unchanged.
      x: x + (cell - box.width) / 2,
      y: top + row.height - box.height,
      width: box.width,
      height: box.height,
      asking: asking.has(unit.container.id),
    });
    placed.push({ ...frame, glyphs: placeGlyphs(frame, unit.plants), tally: tallyOf(unit.plants) });
    x += cell + SCENE_GUTTER;
  }
  return placed;
}

/** Where one container sits, before its plants are laid out. */
function frameOf(
  unit: ContainerUnit,
  box: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly asking: boolean;
  },
): PlacedContainerFrame {
  const form = FORM_BY_KIND[unit.container.kind];
  const soil = soilOf(form, box.x, box.y, box.width, box.height);
  return {
    key: `${unit.container.id}:${String(unit.index)}`,
    containerId: unit.container.id,
    kind: unit.container.kind,
    form,
    label: unit.index === 0 ? unit.container.label : null,
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    soil: { x: soil.x, y: soil.y },
    soilWidth: soil.width,
    soilHeight: soil.height,
    asking: box.asking,
  };
}

/** How many columns a row starts at, at a rung. */
function columnsAt(rung: ContainerRung): number {
  return rung === 'scaled' ? COLUMNS_WHEN_SCALED : COLUMNS_AT_FULL_SIZE;
}

/** A packing of the containers into the fixed box: the rows, and what made them. */
interface Packing {
  readonly columns: number;
  readonly rows: readonly PackedRow[];
}

/**
 * What one container's cells would offer a plant, at a column count.
 *
 * The whole of `placeGlyphs` without placing anything, so the figure the packing
 * weighs is the figure the drawing would produce rather than an estimate of it.
 * The box is measured at the origin because only its size is being read.
 *
 * @param unit - The container and the plants standing in it.
 * @param columns - How many columns a row would hold.
 * @returns The size its cells would offer, before the floor.
 */
function offeredGlyphSize(unit: ContainerUnit, columns: number): number {
  const kind = unit.container.kind;
  const box = boxOf(kind, columns);
  const soil = soilOf(FORM_BY_KIND[kind], 0, 0, box.width, box.height);
  const density = densityOf(unit.plants.length);
  const grid = gridOf(density, unit.plants.length);
  return cellGlyphSize(density, soil.width / grid.columns, soil.height / grid.rows);
}

/**
 * The smallest plant the scene would draw, at a column count.
 *
 * Containers with nothing in them are skipped rather than counted as zero: an
 * empty bed has no plant to be illegible, and letting one hold the packing back
 * would make a bare garden pack as loosely as a planted one. A space with
 * nothing planted anywhere has no smallest plant at all, which is what the
 * infinity means, and the floor then never binds.
 *
 * @param units - The containers the scene would draw.
 * @param columns - How many columns a row would hold.
 * @returns The smallest offered size, or infinity where nothing is planted.
 */
function smallestOfferedGlyph(units: readonly ContainerUnit[], columns: number): number {
  return units.reduce(
    (smallest, unit) =>
      unit.plants.length === 0 ? smallest : Math.min(smallest, offeredGlyphSize(unit, columns)),
    Number.POSITIVE_INFINITY,
  );
}

/**
 * Whether the scene may pack into one more, narrower column.
 *
 * Two limits, and the plant is the one that bites in a planted garden. A column
 * narrower than two rims has no soil left in it, and a plant under
 * `renderRule.plotGlyphMinSize` has stopped showing which stage it is at, which
 * is what the picture is for. The design system's own rule is that the scene
 * stops shrinking there and draws as many containers as fit at that size.
 *
 * @param units - The containers the scene would draw.
 * @param columns - The column count it is packing at now.
 * @returns True where one more column is still a drawing of a place.
 */
function canPackDenser(units: readonly ContainerUnit[], columns: number): boolean {
  const next = columns + 1;
  if (columnWidth(next) < MIN_COLUMN_WIDTH) return false;
  return smallestOfferedGlyph(units, next) >= tokens.renderRule.plotGlyphMinSize;
}

/**
 * Packs the containers into rows that fit the box, adding columns until they do.
 *
 * The captain settled this on 14 August 2026: a garden too big for the box
 * re-packs into more, smaller columns rather than growing the box taller. It
 * does not crop, it does not letterbox and it does not shorten the list, because
 * everything the gardener owns has to stay on screen.
 *
 * The column count is the only lever, and it moves both dimensions at once
 * through `heightScaleOf`, so a denser row is a shorter one as well. The search
 * stops where the picture would stop being one, which `canPackDenser` decides:
 * a column with no soil left in it, or a plant under the design system's own
 * floor. A garden past that point is drawn as far as the box goes rather than
 * shrunk further, and `rowsThatFit` below counts what that leaves out.
 *
 * @param units - The containers to draw, in the order the gardener added them.
 * @param from - The column count the rung starts at.
 * @param available - How much height the containers have under the ground layer.
 * @returns The packing.
 */
function packToFit(units: readonly ContainerUnit[], from: number, available: number): Packing {
  let columns = from;
  let rows = packRows(units, columns);
  while (stackHeight(rows) > available && canPackDenser(units, columns)) {
    columns += 1;
    rows = packRows(units, columns);
  }
  return { columns, rows };
}

/**
 * The rows the box holds, which is all of them unless the re-packing ran out.
 *
 * `packToFit` stops shrinking at the plant-size floor, so a crowded garden
 * reaches this with rows still to place. Those rows are left out rather than
 * drawn over the edge of the viewBox, because cropping is what the decision
 * above rejects and a plant nobody can read is what the floor rejects. What is
 * left out is counted in `notDrawn` and said in words under the picture.
 *
 * @param rows - The packed rows, in order.
 * @param available - How much height they have.
 * @returns The rows that fit, from the top.
 */
function rowsThatFit(rows: readonly PackedRow[], available: number): readonly PackedRow[] {
  const held: PackedRow[] = [];
  let used = 0;
  for (const row of rows) {
    used += row.height + SCENE_GUTTER;
    if (used > available) break;
    held.push(row);
  }
  return held;
}

/**
 * The containers the scene draws.
 *
 * Every one of them until there are more than the frame can hold at a readable
 * size. Past that the drawing stops being a map and becomes a shortlist: only
 * the containers with something to say are drawn, and the rest are a list under
 * the picture, because a gardener with fourteen containers does not need to see
 * all fourteen, they need to know which three to walk to.
 *
 * That is the plot's answer and only the plot's: `rungDrawnAt` below never hands
 * a thumbnail this rung, so a thumbnail always reaches here with everything.
 */
function drawnUnits(
  units: readonly ContainerUnit[],
  rung: ContainerRung,
  asking: ReadonlySet<string>,
) {
  return rung === 'asking' ? units.filter((unit) => asking.has(unit.container.id)) : units;
}

/**
 * The rung this drawing packs against, which a thumbnail caps at `scaled`.
 *
 * `garden-scale.html` settled it on 18 August 2026: a thumbnail has no third
 * rung. The shortlist rung is derived from `renderRule.plotGlyphMinSize`, the
 * size below which a plant's growth stages stop being distinguishable, and that
 * floor is what selects thirteen. A thumbnail is a far smaller box, so the same
 * scene units are a far smaller size on glass: on the widest thumbnail the app
 * has ever drawn, `plotGlyphMaxSize` itself lands under that floor, so a
 * thumbnail of one container is already past it. A threshold derived from the
 * floor therefore picks out no count on this surface, and reading it here drew
 * every space of thirteen containers as a picture of soil.
 *
 * So a thumbnail goes on drawing the way the 7 to 12 rung draws, all of its
 * containers scaled to the same floor, and whatever the box will not hold at
 * that floor is left out and counted in `notDrawn` rather than said in words.
 * The row a thumbnail heads already carries the count.
 *
 * @param containers - How many containers the space holds.
 * @param size - How big the scene will be drawn.
 * @returns The rung the packing starts at.
 */
function rungDrawnAt(containers: number, size: SceneSize): ContainerRung {
  const rung = containerRung(containers);
  if (size === 'thumbnail' && rung === 'asking') return 'scaled';
  return rung;
}

/**
 * Works out the whole scene.
 *
 * @param input - The space, its plants and what is asking today.
 * @returns The scene, as geometry.
 */
export function plotScene(input: PlotInput): PlotScene {
  const all = unitsOf(input);
  const rung = rungDrawnAt(all.length, sceneSizeOf(input));
  const drawn = drawnUnits(all, rung, input.asking);
  const ground = groundOf(input.space);
  const top = ground.kind === 'outdoor' ? ground.skyHeight : ground.windowHeight;
  const available = SCENE_HEIGHT - top - SCENE_TOP_GAP;
  const packing = packToFit(drawn, columnsAt(rung), available);

  const containers: PlacedContainer[] = [];
  let y = top + SCENE_TOP_GAP;
  for (const row of rowsThatFit(packing.rows, available)) {
    containers.push(...placeRow(row, y, packing.columns, input.asking));
    y += row.height + SCENE_GUTTER;
  }

  return {
    width: SCENE_WIDTH,
    height: SCENE_HEIGHT,
    ground,
    containers,
    notDrawn: drawn.length - containers.length,
    undrawn: undrawnOf(drawn, containers),
  };
}

/**
 * Which containers the picture meant to draw and did not finish drawing.
 *
 * Counted per container rather than per unit, because the panel that names them
 * lists containers: a group of three grow bags is one row of that panel whether
 * the box fitted none of them or two.
 *
 * @param meant - The units the picture set out to draw, in the gardener's order.
 * @param placed - The units it fitted.
 * @returns The identifiers, in that same order.
 */
function undrawnOf(
  meant: readonly ContainerUnit[],
  placed: readonly PlacedContainer[],
): readonly string[] {
  const wanted = new Map<string, number>();
  for (const unit of meant) wanted.set(unit.container.id, (wanted.get(unit.container.id) ?? 0) + 1);
  const drawn = new Map<string, number>();
  for (const one of placed) drawn.set(one.containerId, (drawn.get(one.containerId) ?? 0) + 1);
  return [...wanted].filter(([id, units]) => (drawn.get(id) ?? 0) < units).map(([id]) => id);
}
