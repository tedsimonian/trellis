import { render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { cropOf, cropsOf, gardenSpaceOf } from '../../garden/garden.test-helper';
import { plantsByContainer } from '../../garden/planting';
import { plotScene, type PlotScene } from '../../garden/plot';
import { ThemeProvider } from '../../theme';
import { styleOf } from '../drawn.test-helper';
import { PlotSceneView, SceneDrawing } from './plot-scene';

/**
 * The plot scene, proved to draw the shapes the geometry worked out.
 *
 * `garden/plot.test.ts` proves the numbers: a pot 62 wide where the card draws
 * one, a body tapering from a shoulder of 58 to a foot of 43, and the sun at
 * each place the cards publish. It cannot prove the drawing reads them, and one
 * of them it cannot state at all: a north-facing bed's sun is an absence, and
 * only the drawing can say nothing was drawn. Until 20 August 2026 it did not
 * read them at all: the geometry described a pot and the component drew a rounded
 * rectangle the full width of its cell. A silhouette can be right in a table and
 * wrong on the glass, which is why this file mounts the scene and reads the
 * shapes back out.
 *
 * Both palettes, because a garden is dimmed rather than repainted: the dark
 * palette has to produce the same drawing as the light one, and a shape that
 * moved with the theme would be a picture of a different place.
 */

/** The palette the scene is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is the platform half, meaning device storage and the ambient light
 * sensor, and neither has anything to say about the outline of a pot. Replacing
 * that one module is what lets this file name the palette it draws in.
 */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** The scene `garden-plot.html` draws: two raised beds, and a porch step of two pots. */
const CARD_SCENE: PlotScene = plotScene({
  space: gardenSpaceOf({
    id: 'back-beds',
    aspect: 180,
    containers: [
      { id: 'bed-one', kind: 'raised_bed' },
      { id: 'bed-two', kind: 'raised_bed' },
      { id: 'porch-step', kind: 'pot', quantity: 2 },
    ],
  }),
  plants: new Map(),
  asking: new Set<string>(),
});

/** The card's own `circle cx` for a space facing the midday sun, in a scene 348 wide. */
const CARD_SUN_X = 215.76;

/** The bearings the published set states a position for, and the two ends it states. */
const NORTH = 0;
const EAST = 90;
const WEST = 270;
const MORNING_END = 18;
const EVENING_END = 330;

/** The card's pot, at the two widths its silhouette is read by. */
const CARD_POT_SHOULDER = 58;
const CARD_POT_FOOT = 43;

/** As much of the renderer's own JSON as this file reads. */
interface DrawnNode {
  readonly props: Readonly<Record<string, unknown>>;
  readonly children: readonly (DrawnNode | string)[];
}

/**
 * Draws the card's scene in one palette.
 *
 * @param scheme - The palette to draw it in.
 * @returns The rendered tree.
 */
async function drawTheScene(
  scheme: ColorScheme,
  scene: PlotScene = CARD_SCENE,
): Promise<DrawnNode | null> {
  palette.scheme = scheme;
  const drawn = await render(
    <ThemeProvider>
      <SceneDrawing needs={new Map()} scene={scene} />
    </ThemeProvider>,
  );
  const tree: DrawnNode | null = drawn.toJSON();
  await drawn.unmount();
  return tree;
}

/**
 * The card's own bed, turned to face one way.
 *
 * @param aspect - The compass bearing the space faces.
 * @returns The scene, ready to draw.
 */
function sceneFacing(aspect: number): PlotScene {
  return plotScene({
    space: gardenSpaceOf({ id: 'bearing', aspect, containers: [{ id: 'bed' }] }),
    plants: new Map(),
    asking: new Set<string>(),
  });
}

/**
 * Where the scene really drew its sun disc.
 *
 * @param tree - The rendered tree.
 * @returns Each disc's centre, in the scene's own units.
 */
function discCentresIn(tree: DrawnNode | null): readonly number[] {
  const centres: unknown[] = [];
  collect(tree, 'cx', centres);
  return centres.map(Number);
}

/**
 * Every value one prop took across a drawn tree, in draw order.
 *
 * @param node - A node of the rendered tree, or nothing.
 * @param key - The prop to read.
 * @param into - The list being collected into.
 */
function collect(node: DrawnNode | null, key: string, into: unknown[]): void {
  if (node === null) return;
  const value: unknown = node.props[key];
  if (value !== undefined) into.push(value);
  for (const child of node.children) {
    if (typeof child !== 'string') collect(child, key, into);
  }
}

/**
 * Every path the scene drew.
 *
 * @param tree - The rendered tree.
 * @returns The `d` of each one, in draw order.
 */
function pathsOf(tree: DrawnNode | null): readonly string[] {
  const drawn: unknown[] = [];
  collect(tree, 'd', drawn);
  return drawn.filter((value): value is string => typeof value === 'string');
}

/**
 * The figures in one path, in the order it wrote them.
 *
 * @param path - An SVG path.
 * @returns Every number in it.
 */
function figuresIn(path: string): readonly number[] {
  return [...path.matchAll(/-?\d+(?:\.\d+)?/g)].map((match) => Number(match[0]));
}

describe.each(SCHEMES)('the scene as the renderer draws it, in %s', (scheme) => {
  it('draws each pot as a taper and never as a box', async () => {
    // Two closed paths and one open one: the two pots, and the sun's own track
    // across the sky, which the card leaves unclosed because it is a line.
    const pots = pathsOf(await drawTheScene(scheme)).filter((path) => path.endsWith('Z'));
    expect(pots).toHaveLength(2);

    for (const pot of pots) {
      // `M x y H x L x y A r r 0 0 1 x y H x A r r 0 0 1 x y Z`: the shoulder,
      // the two sloping sides, and a rounded corner at each end of the foot.
      // A box would be a `Rect` and would draw no path at all, so finding one
      // at all is half the claim and its two widths are the other half.
      const figures = figuresIn(pot);
      const shoulderLeft = figures[0] ?? 0;
      const shoulderRight = figures[2] ?? 0;
      const footRight = figures[3] ?? 0;
      const footLeft = figures.at(-2) ?? 0;
      expect(shoulderRight - shoulderLeft).toBeCloseTo(CARD_POT_SHOULDER);
      expect(footRight - footLeft).toBeCloseTo(CARD_POT_FOOT);
    }
  });

  it('puts the sun disc where the card puts it over a space facing the midday sun', async () => {
    const centres = discCentresIn(await drawTheScene(scheme));
    expect(centres).toHaveLength(1);
    expect(centres[0]).toBeCloseTo(CARD_SUN_X);
  });

  it('stands each end of the day where the arc meets the horizon, not off the scene', async () => {
    // The two published ends, which are where the card's own arc comes down to
    // the horizon. They were the scene's two edges until 30 August 2026, which
    // put each disc a whole inset outside its own path with half of it off the
    // picture, so a bed facing the morning sun is where the geometry can drift
    // furthest from the drawing and this reads it off the rendered tree.
    expect(discCentresIn(await drawTheScene(scheme, sceneFacing(EAST)))).toStrictEqual([
      MORNING_END,
    ]);
    expect(discCentresIn(await drawTheScene(scheme, sceneFacing(WEST)))).toStrictEqual([
      EVENING_END,
    ]);
  });

  it('draws no sun at all over a bed the sun passes behind', async () => {
    // The one claim no pure module can make: `garden/plot.ts` can say the
    // position is absent and only the drawing can say nothing was drawn.
    expect(discCentresIn(await drawTheScene(scheme, sceneFacing(NORTH)))).toStrictEqual([]);
  });
});

describe('the same scene in both palettes', () => {
  it('draws the identical shapes, because a garden is dimmed and not repainted', async () => {
    expect(pathsOf(await drawTheScene('light'))).toStrictEqual(pathsOf(await drawTheScene('dark')));
  });
});

describe.each(SCHEMES)('the caption under a crowded bed, in %s', (scheme) => {
  /**
   * Walkthrough 5's finding 12, drawn.
   *
   * The line under the picture read "back raised bed · 4 Basil · 40 Radish · 40
   * Radish to / plant", wrapping mid-phrase, because the entries were joined
   * with a middot padded two spaces each side rather than with the comma
   * `garden-plot.html` writes. `garden/plot.test.ts` proves the line; this
   * proves the component draws it whole, in the step and the ink the card gives
   * a caption, in both palettes.
   */
  const CROPS = cropsOf([
    cropOf('radish', 'Radish', 'root'),
    cropOf('tomato', 'Tomato', 'fruiting'),
  ]);

  /** One bed holding more plants than a gardener can count off the picture. */
  const CROWDED = gardenSpaceOf({
    id: 'space',
    containers: [{ id: 'bed', label: 'back raised bed' }],
    plantings: [
      { id: 'toms', container: 'bed', crop: 'tomato', quantity: 4 },
      { id: 'sown', container: 'bed', crop: 'radish', quantity: 40 },
    ],
  });

  /** That bed as a scene, which is what the component is handed. */
  const CROWDED_SCENE: PlotScene = plotScene({
    space: CROWDED,
    plants: plantsByContainer(CROWDED, CROPS),
    asking: new Set<string>(),
  });

  /**
   * Draws the scene and its captions in one palette.
   *
   * @param drawnIn - The palette to draw it in.
   */
  async function drawTheCaption(drawnIn: ColorScheme): Promise<void> {
    palette.scheme = drawnIn;
    await render(
      <ThemeProvider>
        <PlotSceneView label="South facing" needs={new Map()} scene={CROWDED_SCENE} />
      </ThemeProvider>,
    );
  }

  it('states the container and everything in it on one line', async () => {
    await drawTheCaption(scheme);

    const caption = screen.getByText('back raised bed · 4 Tomato, 40 Radish');

    // Nothing caps it, because the design system refuses to truncate a line a
    // gardener reads; what keeps it to one line is its length, not a clip.
    expect(caption.props['numberOfLines']).toBeUndefined();
  });

  it('draws it in the step and the ink the card gives a caption', async () => {
    await drawTheCaption(scheme);

    expect(styleOf(screen.getByText('back raised bed · 4 Tomato, 40 Radish'))).toMatchObject({
      color: color('text.muted', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
      lineHeight: tokens.type.scale.bodyMedium.lineHeight,
    });
  });
});
