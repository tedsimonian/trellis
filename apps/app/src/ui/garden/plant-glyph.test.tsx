import { render } from '@testing-library/react-native';
import { tokens } from '@trellis/design-tokens';
import { LEAF_TONE_VALUES, type LeafTone, type PlantArchetype } from '@trellis/domain';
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
 * @param archetype - Which of the nine shapes to draw.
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
 * @param archetype - Which of the nine shapes to draw.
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
