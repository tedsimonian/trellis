import { render } from '@testing-library/react-native';
import { color, type ColorScheme } from '@trellis/design-tokens';
import Svg from 'react-native-svg';
import { describe, expect, it, vi } from 'vitest';

import { colourOf, cropOf, cropsOf, gardenSpaceOf } from '../../garden/garden.test-helper';
import { plantsByContainer } from '../../garden/planting';
import { plotScene } from '../../garden/plot';
import { ThemeProvider } from '../../theme';
import type { Drawn } from '../drawn.test-helper';
import { PlantGlyph } from './plant-glyph';
import { PlotSceneView } from './plot-scene';

/**
 * A bed a gardener has chosen crops for, proved to draw differently from a bed
 * they have sown.
 *
 * This is the shape of test `mark-appearance.test.ts` is, and it is here for the
 * same reason: the claim is that two states must not look alike, and a gardener
 * standing over a raised bed has to be able to tell at a glance which of their
 * crops are in the ground and which are not. No pure module can prove that.
 * `garden/plot.ts` can say a site was placed and `garden/stage.ts` can say it is
 * not a growth stage, and the scene can still draw both as one shape, which is
 * what happened to the have-or-need mark on 2026-08-10.
 *
 * Both palettes, because the outline is the weaker of the two marks in the dark
 * one.
 */

/** The palette the scene is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** The radish, drawn in its own curated colours rather than in typed-in ones. */
const RADISH = colourOf('radish');
const CROPS = cropsOf([cropOf('radish', 'Radish', 'root')]);

/** What the drawing is described as, for a gardener who cannot see it. */
const LABEL = 'Outdoors · one bed · south · 7 hours of sun';

/** How big the sown glyph is drawn on its own, which only has to be readable. */
const GLYPH_SIZE = 40;

/** One bed holding one radish, at whatever state the case under test wants. */
function bedWith(status: 'planned' | 'active') {
  const space = gardenSpaceOf({
    id: 'bed',
    containers: [{ id: 'bed-one' }],
    plantings: [
      { id: 'p', container: 'bed-one', crop: 'radish', quantity: 1, status, stage: 'sown' },
    ],
  });
  return plotScene({ space, plants: plantsByContainer(space, CROPS), asking: new Set() });
}

/**
 * The geometry of one shape, or nothing where the element draws none.
 *
 * A path states itself as its data and a rectangle as its box, its dash and its
 * stroke. That is enough to tell one drawing from another and nothing like
 * enough to pin a drawing in place.
 */
function shapeOf(element: Drawn): readonly string[] {
  const props: Record<string, unknown> = element.props;
  if (typeof props['d'] === 'string') return [`path ${props['d']}`];
  if (typeof props['width'] !== 'number') return [];
  const box = `${String(props['width'])} ${String(props['height'])}`;
  return [`rect ${box} ${String(props['strokeDasharray'])} ${String(props['stroke'])}`];
}

/**
 * Every shape in a drawing, in the order it was drawn.
 *
 * @param element - The element to read, and everything under it.
 * @returns The geometry.
 */
function shapesUnder(element: Drawn): readonly string[] {
  const below = element.children.flatMap((child) =>
    typeof child === 'string' ? [] : shapesUnder(child),
  );
  return [...shapeOf(element), ...below];
}

/**
 * Draws one bed and reads back every shape in it.
 *
 * Off this render's own queries rather than off the global `screen`, because one
 * test draws two beds and compares them.
 *
 * @param scheme - The palette to draw it in.
 * @param status - Whether the radish is chosen or in the ground.
 * @returns The geometry of the whole scene.
 */
async function shapesOf(
  scheme: ColorScheme,
  status: 'planned' | 'active',
): Promise<readonly string[]> {
  palette.scheme = scheme;
  const drawing = await render(
    <ThemeProvider>
      <PlotSceneView label={LABEL} needs={new Map()} scene={bedWith(status)} />
    </ThemeProvider>,
  );
  return shapesUnder(drawing.getByLabelText(LABEL));
}

/**
 * The sown glyph on its own, which is what a bed with seed in it carries.
 *
 * Drawn here rather than lifted out of the scene above, so that "the chosen bed
 * carries none of it" is a claim about two drawings rather than a restatement of
 * how the first was built.
 *
 * @returns Its shapes.
 */
async function sownGlyphShapes(): Promise<readonly string[]> {
  const drawing = await render(
    <Svg accessibilityLabel="glyph" accessibilityRole="image">
      <PlantGlyph
        archetype="root"
        cropPart={RADISH.cropPart}
        leaf={RADISH.leaf}
        size={GLYPH_SIZE}
        stage="sown"
        x={0}
        y={0}
      />
    </Svg>,
  );
  return shapesUnder(drawing.getByLabelText('glyph'));
}

describe.each(SCHEMES)('a bed drawn in %s', (scheme) => {
  it('draws a chosen planting and a sown one as two different beds', async () => {
    const chosen = await shapesOf(scheme, 'planned');
    const sown = await shapesOf(scheme, 'active');

    expect(chosen).not.toStrictEqual(sown);
  });

  it('carries no part of the sown glyph where the gardener has only chosen the crop', async () => {
    // The sown glyph is three seeds and a dashed row mark, and it is a claim
    // that there is seed in that soil. A bed nobody has sown must carry none of
    // it, which is the whole reason the site is a mark of its own.
    const glyph = await sownGlyphShapes();
    const chosen = await shapesOf(scheme, 'planned');

    expect(glyph.length).toBeGreaterThan(0);
    for (const shape of glyph) expect(chosen).not.toContain(shape);
  });

  it('draws the site as the dashed outline the system spends on a thing not yet here', async () => {
    const chosen = await shapesOf(scheme, 'planned');

    const dashed = chosen.filter(
      (shape) =>
        shape.startsWith('rect') &&
        shape.includes(color('border.strong', scheme)) &&
        !shape.includes('undefined'),
    );

    expect(dashed).toHaveLength(1);
  });

  it('stands the site on the same soil the plant that replaces it will stand on', () => {
    // So the picture does not jump when the gardener sows. Both are placed by
    // `garden/plot.ts` at one cell, and the site is the low band of it.
    const chosen = bedWith('planned').containers[0]?.glyphs[0];
    const sown = bedWith('active').containers[0]?.glyphs[0];

    expect(chosen?.plant.state).toBe('planned');
    expect(sown?.plant.state).toBe('sown');
    expect(chosen?.x).toBe(sown?.x);
    expect(chosen?.size).toBe(sown?.size);
  });
});
