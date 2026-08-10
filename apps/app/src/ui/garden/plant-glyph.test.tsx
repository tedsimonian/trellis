import { render } from '@testing-library/react-native';
import { tokens } from '@trellis/design-tokens';
import {
  LEAF_TONE_VALUES,
  PLANT_ARCHETYPE_VALUES,
  type LeafTone,
  type PlantArchetype,
} from '@trellis/domain';
import Svg from 'react-native-svg';
import { describe, expect, it } from 'vitest';

import { colourOf } from '../../garden/garden.test-helper';
import type { GrowthStage } from '../../garden/stage';
import { PlantGlyph } from './plant-glyph';

/**
 * The plant glyph, proved to draw two crops as two drawings.
 *
 * `garden/glyph-palette.test.ts` proves the tones: a step of the leaf ramp and a
 * harvest colour become a set of greens no other crop produces. It cannot prove
 * the glyph reads them, and that is exactly the failure this change exists to
 * fix, because until now every crop was drawn in one fixed set of greens however
 * the record was curated. A palette can be right while the component ignores it,
 * so this file mounts the glyph and reads the colours back out.
 *
 * Every colour here is read off a curated record or off the palette. None is
 * typed in, for the reason the design lint rules refuse a hex in a drawn file: a
 * colour written here would be a second claim about a plant that already has
 * one.
 */

/** The three tones the three cucurbits carry, which is all that separates them. */
const CUCURBIT_LEAVES: readonly { readonly crop: string; readonly leaf: LeafTone }[] = [
  { crop: 'cucumber', leaf: 'leaf2' },
  { crop: 'courgette', leaf: 'leaf3' },
  { crop: 'squash', leaf: 'leaf4' },
];

/** The radish, which is the one seeded crop whose harvest its silhouette draws. */
const RADISH = colourOf('radish');

/**
 * The basil's colour, borrowed as a harvest a root crop would never carry.
 *
 * A deliberate mismatch, because the claim under test is that the record wins
 * over the palette's own tone for that archetype, and proving it needs a colour
 * that is curated, real, and not the one the palette would have chosen.
 */
const NOT_A_RADISH = colourOf('basil').cropPart;

/**
 * A harvest colour for a crop the seeded season does not plant.
 *
 * The three cucurbits are curated but unseeded, so their own hexes are not on
 * the device and cannot be read here the way the radish's is. The bloom tone
 * stands in: it is the design system's own, so nothing is invented, and it is on
 * neither the leaf ramp nor the archetype's fallback, so finding it in a drawing
 * can only mean the record was read.
 */
const A_HARVEST_THAT_IS_NOT_A_LEAF = tokens.color.earth.bloom;

/**
 * A tuber and a tree, as a record that named colours would give them.
 *
 * Neither family has a curated record yet, and inventing a potato colour here
 * would be this file deciding what a potato looks like. The bloom tone stands in
 * for both for the reason it stands in for the cucurbits: it is the design
 * system's own, and it is on neither the leaf ramp nor either family's fallback,
 * so finding it in a drawing can only mean the record was read.
 */
const A_TUBER: Colours = { leaf: 'leaf3', cropPart: A_HARVEST_THAT_IS_NOT_A_LEAF };
const A_TREE: Colours = { leaf: 'leaf4', cropPart: A_HARVEST_THAT_IS_NOT_A_LEAF };

/** The trunk's tone, which the palette shares with the sawn sides of a raised bed. */
const BARK = tokens.color.earth.timber;

/** The box the scene places a glyph in, which is only a scale here. */
const GLYPH_BOX = 40;

/**
 * As much of the renderer's own JSON as this file reads.
 *
 * Declared rather than imported: the shape belongs to a package the app does not
 * depend on directly, and two fields of it are the whole of what reading a
 * colour back needs.
 */
interface DrawnNode {
  readonly props: Readonly<Record<string, unknown>>;
  readonly children: readonly (DrawnNode | string)[];
}

/** What one crop record says about how it is coloured, either half of which may be absent. */
interface Colours {
  readonly leaf?: LeafTone | undefined;
  readonly cropPart?: string | undefined;
}

/**
 * Mounts one glyph inside a canvas, because an SVG shape needs one.
 *
 * @param archetype - Which of the eleven shapes to draw.
 * @param stage - How far along the plant is.
 * @param colours - What the crop record says.
 * @returns The drawn tree.
 */
async function draw(
  archetype: PlantArchetype,
  stage: GrowthStage,
  colours: Colours,
): Promise<DrawnNode | null> {
  const drawn = await render(
    <Svg height={GLYPH_BOX} width={GLYPH_BOX}>
      <PlantGlyph
        archetype={archetype}
        cropPart={colours.cropPart}
        leaf={colours.leaf}
        size={GLYPH_BOX}
        stage={stage}
        x={0}
        y={0}
      />
    </Svg>,
  );
  const tree: DrawnNode | null = drawn.toJSON();
  await drawn.unmount();
  return tree;
}

/**
 * Walks a drawn tree and keeps every colour it paints with, in draw order.
 *
 * Both `fill` and `stroke`, because several shapes are a stroked path rather
 * than a filled one and a difference confined to a stem is still a difference.
 *
 * @param node - A node of the rendered tree, or nothing.
 * @param into - The list being collected into.
 */
function collectColours(node: DrawnNode | null, into: string[]): void {
  if (node === null) return;
  for (const key of ['fill', 'stroke']) {
    const value: unknown = node.props[key];
    if (typeof value === 'string' && value.startsWith('#')) into.push(value);
  }
  for (const child of node.children) {
    if (typeof child !== 'string') collectColours(child, into);
  }
}

/**
 * Draws one crop and reads back every colour it was painted with.
 *
 * @param archetype - Which of the eleven shapes to draw.
 * @param stage - How far along the plant is.
 * @param colours - What the crop record says.
 * @returns The colours, in draw order, with the shapes that carry none dropped.
 */
async function coloursOf(
  archetype: PlantArchetype,
  stage: GrowthStage,
  colours: Colours,
): Promise<readonly string[]> {
  const painted: string[] = [];
  collectColours(await draw(archetype, stage, colours), painted);
  return painted;
}

/** One drawn shape: the colour it is painted in and the box it occupies. */
interface Shape {
  readonly fill: string;
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
}

/**
 * One prop of a drawn node, where it is a number.
 *
 * @param props - The node's props.
 * @param name - Which prop to read.
 * @returns The number, or nothing where the prop is absent or another type.
 */
function numberProp(props: Readonly<Record<string, unknown>>, name: string): number | null {
  const value: unknown = props[name];
  return typeof value === 'number' ? value : null;
}

/**
 * One node as a placed shape, or nothing where it is not one.
 *
 * A group carries no fill and a path carries no centre, so both fall out here
 * and what survives is the circles and ellipses a glyph is built from. That is
 * the whole set of shapes the claims below are about.
 *
 * @param props - The node's props.
 * @returns The shape, or nothing.
 */
function shapeOf(props: Readonly<Record<string, unknown>>): Shape | null {
  const fill: unknown = props['fill'];
  if (typeof fill !== 'string' || !fill.startsWith('#')) return null;

  const cx = numberProp(props, 'cx');
  const cy = numberProp(props, 'cy');
  // A circle states one radius where an ellipse states two, and the circle's
  // stands in for both so that no caller has to know which it is reading.
  const rx = numberProp(props, 'rx') ?? numberProp(props, 'r');
  const ry = numberProp(props, 'ry') ?? numberProp(props, 'r');
  if (cx === null || cy === null || rx === null || ry === null) return null;

  return { fill, cx, cy, rx, ry };
}

/**
 * Walks a drawn tree and keeps every placed shape in it, in draw order.
 *
 * @param node - A node of the rendered tree, or nothing.
 * @param into - The list being collected into.
 */
function collectShapes(node: DrawnNode | null, into: Shape[]): void {
  if (node === null) return;

  const shape = shapeOf(node.props);
  if (shape !== null) into.push(shape);

  for (const child of node.children) {
    if (typeof child !== 'string') collectShapes(child, into);
  }
}

/**
 * Draws one crop and reads back every placed shape in it.
 *
 * @param archetype - Which of the eleven shapes to draw.
 * @param stage - How far along the plant is.
 * @param colours - What the crop record says.
 * @returns Every filled shape that carries a position, in draw order.
 */
async function shapesOf(
  archetype: PlantArchetype,
  stage: GrowthStage,
  colours: Colours,
): Promise<readonly Shape[]> {
  const found: Shape[] = [];
  collectShapes(await draw(archetype, stage, colours), found);
  return found;
}

/**
 * How far down the box a set of shapes reaches.
 *
 * Rotation is ignored, which understates a tilted ellipse rather than
 * overstating it, so a claim that something stops short of something else only
 * gets safer.
 *
 * @param shapes - The shapes to measure.
 * @returns The largest y any of them touches, where larger is lower.
 */
function lowestPoint(shapes: readonly Shape[]): number {
  return Math.max(...shapes.map((shape) => shape.cy + shape.ry));
}

/**
 * Whether a run of shapes stands clear of every other one, left to right.
 *
 * The claim the tuber cluster rests on. Two swellings that touch merge into one
 * lump at the size the garden really draws a glyph, and a lump on a stem is a
 * root, so a cluster that cannot be counted is the wrong drawing rather than an
 * untidy one.
 *
 * @param shapes - The shapes to check, in any order.
 * @returns True when no two of them overlap.
 */
function standClear(shapes: readonly Shape[]): boolean {
  let reach = Number.NEGATIVE_INFINITY;
  for (const shape of [...shapes].sort((one, other) => one.cx - other.cx)) {
    if (shape.cx - shape.rx <= reach) return false;
    reach = shape.cx + shape.rx;
  }
  return true;
}

/**
 * The shapes that draw the part being harvested.
 *
 * Identified by colour rather than by position, because the harvest colour is
 * the record's own and no other slot in the palette can hold it.
 *
 * @param shapes - Every shape in one drawing.
 * @returns The ones painted in the harvest colour these tests pass in.
 */
function harvest(shapes: readonly Shape[]): readonly Shape[] {
  return shapes.filter((shape) => shape.fill === A_HARVEST_THAT_IS_NOT_A_LEAF);
}

/**
 * Everything else, which is the plant.
 *
 * @param shapes - Every shape in one drawing.
 * @returns The ones that are not the harvest.
 */
function leaves(shapes: readonly Shape[]): readonly Shape[] {
  return shapes.filter((shape) => shape.fill !== A_HARVEST_THAT_IS_NOT_A_LEAF);
}

describe('two crops on the vine silhouette', () => {
  it('are painted differently at every stage that shows the plant', async () => {
    for (const stage of ['seedling', 'growing', 'ready'] as const) {
      const painted = new Map<string, string>();
      for (const crop of CUCURBIT_LEAVES) {
        painted.set(crop.crop, (await coloursOf('vine', stage, crop)).join());
      }
      expect(new Set(painted.values()).size).toBe(CUCURBIT_LEAVES.length);
    }
  });

  it('are painted the same once they are spent, because what is left is the plant', async () => {
    const painted: string[] = [];
    for (const crop of CUCURBIT_LEAVES) {
      painted.push((await coloursOf('vine', 'spent', crop)).join());
    }

    expect(new Set(painted).size).toBe(1);
    expect(new Set(painted.join().split(','))).toStrictEqual(new Set([tokens.color.earth.spent]));
  });
});

describe("the vine's harvest", () => {
  it('is drawn once the plant is ready, in the colour the crop record carries', async () => {
    const painted = await coloursOf('vine', 'ready', {
      leaf: 'leaf3',
      cropPart: A_HARVEST_THAT_IS_NOT_A_LEAF,
    });

    expect(painted).toContain(A_HARVEST_THAT_IS_NOT_A_LEAF);
  });

  it('follows the record rather than the palette when the two disagree', async () => {
    const painted = await coloursOf('vine', 'ready', {
      leaf: 'leaf3',
      cropPart: A_HARVEST_THAT_IS_NOT_A_LEAF,
    });

    expect(painted).not.toContain(tokens.color.earth.fruit);
  });

  it('is not drawn while the plant is still growing, because nothing is ready to pick', async () => {
    const painted = await coloursOf('vine', 'growing', {
      leaf: 'leaf3',
      cropPart: A_HARVEST_THAT_IS_NOT_A_LEAF,
    });

    expect(painted).not.toContain(A_HARVEST_THAT_IS_NOT_A_LEAF);
  });

  it('is not drawn once the plant is spent, because what is left is the plant', async () => {
    const painted = await coloursOf('vine', 'spent', {
      leaf: 'leaf3',
      cropPart: A_HARVEST_THAT_IS_NOT_A_LEAF,
    });

    expect(painted).not.toContain(A_HARVEST_THAT_IS_NOT_A_LEAF);
  });

  it('separates two crops that share a leaf tone, which the silhouette could not do before', async () => {
    // The point of drawing a harvest at all. Until it existed the vine read only
    // its leaf tone, so two crops curated onto the same step of the ramp were one
    // drawing and their curated `crop_part` was stored and never shown.
    const one = await coloursOf('vine', 'ready', {
      leaf: 'leaf3',
      cropPart: A_HARVEST_THAT_IS_NOT_A_LEAF,
    });
    const other = await coloursOf('vine', 'ready', {
      leaf: 'leaf3',
      cropPart: tokens.color.earth.fruit,
    });

    expect(other).toHaveLength(one.length);
    expect(other).not.toStrictEqual(one);
  });
});

describe('the part that is eaten', () => {
  it('is painted in the colour the crop record carries', async () => {
    expect(await coloursOf('root', 'ready', RADISH)).toContain(RADISH.cropPart);
  });

  it('follows the record rather than the palette when the two disagree', async () => {
    const painted = await coloursOf('root', 'ready', { ...RADISH, cropPart: NOT_A_RADISH });

    expect(painted).toContain(NOT_A_RADISH);
    expect(painted).not.toContain(tokens.color.earth.root);
  });

  it('draws two crops on the root silhouette as one shape in two colours', async () => {
    const radish = await coloursOf('root', 'ready', RADISH);
    const other = await coloursOf('root', 'ready', { leaf: 'leaf3', cropPart: NOT_A_RADISH });

    expect(other).toHaveLength(radish.length);
    expect(other).not.toStrictEqual(radish);
  });
});

describe('the tuber cluster', () => {
  /** What a tuber is drawn to say: the crop comes up as a handful, not as one lump. */
  const SWELLINGS_WHEN_READY = 3;

  it('draws a countable cluster once it is ready, which is the whole reason it is not a root', async () => {
    const shapes = await shapesOf('tuber', 'ready', { ...A_TUBER });

    expect(harvest(shapes)).toHaveLength(SWELLINGS_WHEN_READY);
  });

  it('leaves clear ground between them, so three do not merge into one root', async () => {
    const swellings = harvest(await shapesOf('tuber', 'ready', { ...A_TUBER }));

    expect(standClear(swellings)).toBe(true);
  });

  it('shows fewer of them while it is still swelling, because there is less down there', async () => {
    const growing = harvest(await shapesOf('tuber', 'growing', { ...A_TUBER }));

    expect(growing.length).toBeGreaterThan(0);
    expect(growing.length).toBeLessThan(SWELLINGS_WHEN_READY);
  });

  it('paints them in the colour the crop record carries, not the palette tone', async () => {
    const painted = await coloursOf('tuber', 'ready', { ...A_TUBER });

    expect(painted).toContain(A_TUBER.cropPart);
    expect(painted).not.toContain(tokens.color.earth.root);
  });

  it('draws none of them once the plant is spent, because what is left is the plant', async () => {
    const painted = await coloursOf('tuber', 'spent', { ...A_TUBER });

    expect(painted).not.toContain(A_TUBER.cropPart);
  });

  it('is a different drawing from the root it was split out of', async () => {
    const asTuber = await coloursOf('tuber', 'ready', { ...A_TUBER });
    const asRoot = await coloursOf('root', 'ready', { ...A_TUBER });

    expect(asTuber).not.toStrictEqual(asRoot);
  });
});

describe('the tree', () => {
  it('is the only silhouette drawn with any bark on it', async () => {
    for (const archetype of PLANT_ARCHETYPE_VALUES) {
      const painted = await coloursOf(archetype, 'ready', { ...A_TREE });
      expect(painted.includes(BARK)).toBe(archetype === 'tree');
    }
  });

  it('keeps its foliage clear of the ground where a bush carries it down, at every drawn stage', async () => {
    for (const stage of ['growing', 'ready'] as const) {
      const foliage = leaves(await shapesOf('tree', stage, { ...A_TREE }));
      const bush = leaves(await shapesOf('brassica', stage, { ...A_TREE }));

      expect(lowestPoint(foliage)).toBeLessThan(lowestPoint(bush));
    }
  });

  it('hangs its harvest below the canopy rather than over it', async () => {
    const shapes = await shapesOf('tree', 'ready', { ...A_TREE });
    const hanging = harvest(shapes);

    expect(hanging.length).toBeGreaterThan(0);
    expect(Math.min(...hanging.map((crop) => crop.cy))).toBeGreaterThan(
      lowestPoint(leaves(shapes)) - Math.min(...hanging.map((crop) => crop.ry)),
    );
  });

  it('carries no harvest while it is still growing, because a young tree does not fruit', async () => {
    const painted = await coloursOf('tree', 'growing', { ...A_TREE });

    expect(painted).not.toContain(A_TREE.cropPart);
  });

  it('draws a fruit and a nut as one shape in two colours, which is what makes them one family', async () => {
    const fruit = await coloursOf('tree', 'ready', { ...A_TREE });
    const nut = await coloursOf('tree', 'ready', { ...A_TREE, cropPart: tokens.color.earth.fruit });

    expect(nut).toHaveLength(fruit.length);
    expect(nut).not.toStrictEqual(fruit);
  });

  it('is a different drawing from the fruiting stem it is not', async () => {
    const asTree = await coloursOf('tree', 'ready', { ...A_TREE });
    const asStem = await coloursOf('fruiting', 'ready', { ...A_TREE });

    expect(asTree).not.toStrictEqual(asStem);
  });
});

describe('a crop that names no colours', () => {
  it('still draws, in the ramp the design system publishes', async () => {
    const painted = await coloursOf('vine', 'ready', {});

    expect(painted.length).toBeGreaterThan(0);
    for (const tone of LEAF_TONE_VALUES) expect(painted).toContain(tokens.color.earth[tone]);
  });

  it('draws its harvest in the palette tone the archetype was drawn from', async () => {
    expect(await coloursOf('root', 'ready', {})).toContain(tokens.color.earth.root);
  });
});
