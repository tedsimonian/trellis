import { tokens } from '@trellis/design-tokens';
import type { ContainerKind } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import { plantsByContainer } from './planting';
import { densityOf, plotScene, sunPathOf, type PlotScene, type SceneSize } from './plot';

/**
 * The drawing, as geometry.
 *
 * The two things the design system is most emphatic about are here: the density
 * rule, which keeps a container readable from two plants to twenty-two by
 * changing what it draws rather than how much, and the fixed frame, which is
 * what stops a July garden from turning into a scrolling map.
 */

/** Nothing in this garden is asking for anything, which is most days. */
const QUIET = new Set<string>();

/**
 * The picture's own box, which `garden-plot.html` states as `viewBox="0 0 348 230"`.
 *
 * The card's figures rather than the module's, so that a change to the constant
 * in `plot.ts` has to be a decision about the design rather than a rename that
 * carried the test along with it.
 */
const CARD_WIDTH = 348;
const CARD_HEIGHT = 230;

/** One crop per archetype the tests below plant. */
const CROPS = cropsOf([cropOf('radish', 'Radish', 'root'), cropOf('tomato', 'Tomato', 'fruiting')]);

/** A bed with a given number of one crop standing in it, at a given stage. */
function bedOf(plants: number, stage: 'seedling' | 'harvest' = 'seedling'): PlotScene {
  const space = gardenSpaceOf({
    id: 'space',
    containers: [{ id: 'bed' }],
    plantings: [{ id: 'planting', container: 'bed', crop: 'radish', quantity: plants, stage }],
  });
  return plotScene({ space, plants: plantsByContainer(space, CROPS), asking: QUIET });
}

/** A garden of one kind of container, every one of them asking for something. */
function gardenOf(containers: number, kind: 'raised_bed' | 'ground' | 'pot'): PlotScene {
  const held = Array.from({ length: containers }, (_unused, index) => ({
    id: `container-${String(index)}`,
    kind,
  }));
  const space = gardenSpaceOf({ id: 'space', containers: held });
  return plotScene({
    space,
    plants: new Map(),
    asking: new Set(held.map((container) => container.id)),
  });
}

/**
 * Every combination the design system's own finding was enumerated over.
 *
 * `data/trellis-ds-responsive/report.md` finding 3 ran the real `plotScene`
 * across every container kind, every exposure, every container count and every
 * plant count, and found glyphs at 3.667 units, at 3.500 and at -1.222. The
 * counts below are that sweep: one either side of each rung of the container
 * ladder, then the crowded gardens the negative sizes came out of.
 */
const EVERY_KIND: readonly ContainerKind[] = [
  'ground',
  'raised_bed',
  'grow_bag',
  'windowsill_tray',
  'pot',
  'plastic_container',
];
const EVERY_EXPOSURE = ['outdoor', 'greenhouse', 'indoor'] as const;
const EVERY_CONTAINER_COUNT = [1, 2, 3, 6, 7, 12, 13, 14, 20, 30, 40];
const EVERY_PLANT_COUNT = [1, 2, 3, 6, 12, 20];

/**
 * A garden of one kind of container, each holding the same number of plants.
 *
 * Everything is asking, because the shortlist rung draws only what is asking and
 * a quiet garden of thirty would draw nothing at all to measure.
 *
 * @param containers - How many containers the space holds.
 * @param kind - What kind they all are.
 * @param plants - How many plants stand in each of them.
 * @param exposure - Where the space is, which sets how much room the ground layer leaves.
 * @returns The scene.
 */
function plantedGardenOf(
  containers: number,
  kind: ContainerKind,
  plants: number,
  exposure: 'outdoor' | 'greenhouse' | 'indoor' = 'outdoor',
): PlotScene {
  const held = Array.from({ length: containers }, (_unused, index) => ({
    id: `container-${String(index)}`,
    kind,
  }));
  const space = gardenSpaceOf({
    id: 'space',
    exposure,
    containers: held,
    plantings: held.map((container) => ({
      id: `planting-${container.id}`,
      container: container.id,
      crop: 'radish',
      quantity: plants,
    })),
  });
  return plotScene({
    space,
    plants: plantsByContainer(space, CROPS),
    asking: new Set(held.map((container) => container.id)),
  });
}

/** Every plant the scene drew, at whatever size it drew them. */
function glyphSizesOf(scene: PlotScene): readonly number[] {
  return scene.containers.flatMap((container) => container.glyphs.map((glyph) => glyph.size));
}

describe('densityOf', () => {
  it('draws one or two plants as portraits, because they are the whole garden', () => {
    expect(densityOf(1)).toBe('portrait');
    expect(densityOf(2)).toBe('portrait');
  });

  it('shrinks three to twelve onto a grid, which is what thinning needs', () => {
    expect(densityOf(3)).toBe('grid');
    expect(densityOf(tokens.renderRule.plotMaxGlyphsPerContainer)).toBe('grid');
  });

  it('turns thirteen and up into a texture, because twenty overlapping glyphs is a smear', () => {
    expect(densityOf(tokens.renderRule.plotMaxGlyphsPerContainer + 1)).toBe('field');
    expect(densityOf(22)).toBe('field');
  });
});

describe('plotScene', () => {
  it('draws two plants larger than a dozen, in the same box', () => {
    const two = bedOf(2);
    const twelve = bedOf(12);
    const twentyTwo = bedOf(22);

    // The frame does not grow. A July scene is drawn in the same box as an April
    // one and the plants get smaller inside it.
    expect(two.width).toBe(twentyTwo.width);
    expect(two.height).toBe(twentyTwo.height);

    const size = (scene: PlotScene): number => scene.containers[0]?.glyphs[0]?.size ?? 0;
    expect(size(two)).toBeGreaterThan(size(twelve));
    expect(size(twelve)).toBeGreaterThanOrEqual(size(twentyTwo));
  });

  it('never draws more glyphs than the design system caps a container at', () => {
    for (const plants of [2, 5, 12, 22, 80]) {
      const drawn = bedOf(plants).containers[0]?.glyphs.length ?? 0;
      expect(drawn).toBeLessThanOrEqual(tokens.renderRule.plotMaxGlyphsPerContainer);
    }
  });

  it('states what is in the container only once it has stopped drawing all of it', () => {
    expect(bedOf(12).containers[0]?.tally).toBeNull();
    expect(bedOf(22).containers[0]?.tally).toBe('22 Radish');
  });

  it('states a mixed bed by crop rather than by planting', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'march', container: 'bed', crop: 'radish', quantity: 10 },
        { id: 'april', container: 'bed', crop: 'radish', quantity: 10 },
        { id: 'toms', container: 'bed', crop: 'tomato', quantity: 2 },
      ],
    });
    const scene = plotScene({ space, plants: plantsByContainer(space, CROPS), asking: QUIET });
    expect(scene.containers[0]?.tally).toBe('20 Radish  ·  2 Tomato');
  });

  it('overflows a full-grown glyph past its cell, which is what closes a canopy', () => {
    const growing = bedOf(6, 'seedling').containers[0]?.glyphs[0]?.size ?? 0;
    const ready = bedOf(6, 'harvest').containers[0]?.glyphs[0]?.size ?? 0;
    expect(ready).toBeCloseTo(growing * tokens.renderRule.plotMatureScale);
  });

  it('emits rows back to front, so an overlap reads as depth', () => {
    const glyphs = bedOf(8).containers[0]?.glyphs ?? [];
    const tops = glyphs.map((glyph) => glyph.y);
    expect(tops).toStrictEqual([...tops].sort((left, right) => left - right));
  });

  it('deals one container record with a quantity out into that many containers', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bags', kind: 'grow_bag', quantity: 3 }],
      plantings: [{ id: 'planting', container: 'bags', crop: 'tomato', quantity: 3 }],
    });
    const scene = plotScene({ space, plants: plantsByContainer(space, CROPS), asking: QUIET });
    expect(scene.containers).toHaveLength(3);
    expect(scene.containers.map((container) => container.glyphs.length)).toStrictEqual([1, 1, 1]);
    // The container's name goes on the first of its units and nowhere else, so
    // three bags by the fence are labelled once.
    expect(scene.containers.map((container) => container.label)).toStrictEqual([
      'bags',
      null,
      null,
    ]);
  });

  it("draws the same box whatever the garden, which is the card's own", () => {
    // The captain fixed the shape on 14 August 2026: 348 by 230, always. Before
    // that the height was the sum of the rows, so one bed drew a shorter picture
    // than six and the app drew 167dp where the design drew 256dp.
    for (const scene of [bedOf(2), bedOf(22), gardenOf(12, 'raised_bed'), gardenOf(14, 'pot')]) {
      expect(scene.width).toBe(CARD_WIDTH);
      expect(scene.height).toBe(CARD_HEIGHT);
    }
  });

  it('re-packs a garden too big for the box into more, smaller columns', () => {
    const two = gardenOf(2, 'raised_bed');
    const six = gardenOf(6, 'raised_bed');
    const twelve = gardenOf(12, 'raised_bed');
    const width = (scene: PlotScene): number => scene.containers[0]?.width ?? 0;

    // More containers means narrower ones, and a container keeps its own
    // proportions, so a denser row is a shorter row as well as a narrower one.
    expect(width(six)).toBeLessThan(width(two));
    expect(width(twelve)).toBeLessThan(width(six));
    expect(twelve.containers[0]?.height ?? 0).toBeLessThan(six.containers[0]?.height ?? 0);
  });

  it('keeps every container it drew inside the box rather than cropping one', () => {
    for (const count of [1, 2, 6, 7, 12]) {
      for (const kind of ['raised_bed', 'ground', 'pot'] as const) {
        const scene = gardenOf(count, kind);
        expect(scene.notDrawn).toBe(0);
        for (const container of scene.containers) {
          expect(container.y + container.height).toBeLessThanOrEqual(CARD_HEIGHT);
        }
      }
    }
  });

  it('never draws a plant under the floor, in any garden the enumeration reached', () => {
    // The whole of `data/trellis-ds-responsive/report.md` finding 3, re-run. It
    // found 3.667 units at thirty raised beds and went past zero at forty, to
    // -0.111 for grow bags and -1.222 for windowsill trays. A negative size is
    // not a small drawing, it is an invalid one.
    for (const kind of EVERY_KIND) {
      for (const exposure of EVERY_EXPOSURE) {
        for (const containers of EVERY_CONTAINER_COUNT) {
          for (const plants of EVERY_PLANT_COUNT) {
            const scene = plantedGardenOf(containers, kind, plants, exposure);
            const where = `${kind} in a ${exposure} space, ${String(containers)} of them holding ${String(plants)}`;
            // A picture of a place has to hold something, whatever the count.
            expect(scene.containers.length, where).toBeGreaterThan(0);
            for (const size of glyphSizesOf(scene)) {
              expect(size, where).toBeGreaterThanOrEqual(tokens.renderRule.plotGlyphMinSize);
            }
          }
        }
      }
    }
  });

  it('draws a crowded pot at the floor, which no amount of re-packing reaches', () => {
    // The one case that failed at every count rather than only in a crowded
    // space: `soilOf` gives a pot the rim its plants stand on rather than a
    // volume they stand in, so a pot holding three plants or more offered half
    // a rim, which is 3.500 units, at every container count in the sweep.
    for (const containers of EVERY_CONTAINER_COUNT) {
      for (const plants of [3, 6, 12, 20]) {
        const scene = plantedGardenOf(containers, 'pot', plants);
        const sizes = glyphSizesOf(scene);
        expect(sizes.length).toBeGreaterThan(0);
        for (const size of sizes) {
          expect(size).toBeGreaterThanOrEqual(tokens.renderRule.plotGlyphMinSize);
        }
      }
    }
  });

  it('stops shrinking at the floor and counts what that leaves out', () => {
    // Twelve beds of a dozen plants each is the last count the scaled rung
    // covers, and it no longer fits at a size a gardener can read. The picture
    // draws as many as fit and the rest are counted rather than shrunk into
    // decoration.
    const crowded = plantedGardenOf(12, 'raised_bed', 12);
    expect(crowded.containers.length).toBeLessThan(12);
    expect(crowded.notDrawn).toBe(12 - crowded.containers.length);

    // The same twelve beds holding one plant each stay legible at a denser
    // packing, so nothing is left out of that picture at all.
    const roomy = plantedGardenOf(12, 'raised_bed', 1);
    expect(roomy.containers).toHaveLength(12);
    expect(roomy.notDrawn).toBe(0);
  });

  it('shortlists to what is asking once the scene can no longer hold them all', () => {
    const containers = Array.from({ length: 14 }, (_unused, index) => ({
      id: `pot-${String(index)}`,
      kind: 'pot' as const,
    }));
    const space = gardenSpaceOf({ id: 'space', containers });
    const scene = plotScene({ space, plants: new Map(), asking: new Set(['pot-0', 'pot-1']) });
    expect(scene.containers).toHaveLength(2);
    // Nothing was crowded out: the twelve quiet pots were never going to be
    // drawn, and the surface around the picture says so in words. `notDrawn`
    // counts what the picture meant to draw and could not fit, which is none of
    // them.
    expect(scene.notDrawn).toBe(0);
  });

  it('draws a place rather than a diagram of one', () => {
    const outdoor = plotScene({
      space: gardenSpaceOf({ id: 'outdoor', aspect: 270, containers: [{ id: 'bed' }] }),
      plants: new Map(),
      asking: QUIET,
    });
    expect(outdoor.ground).toStrictEqual({
      kind: 'outdoor',
      skyHeight: expect.any(Number) as number,
      sunShare: 1,
      glazed: false,
    });

    const greenhouse = plotScene({
      space: gardenSpaceOf({ id: 'glass', exposure: 'greenhouse', containers: [{ id: 'bed' }] }),
      plants: new Map(),
      asking: QUIET,
    });
    expect(greenhouse.ground.kind === 'outdoor' && greenhouse.ground.glazed).toBe(true);

    // Indoors is genuinely different rather than outdoors with the weather
    // switched off: there is no sky, because there is none.
    const indoor = plotScene({
      space: gardenSpaceOf({
        id: 'sill',
        exposure: 'indoor',
        containers: [{ id: 'tray', kind: 'windowsill_tray' }],
      }),
      plants: new Map(),
      asking: QUIET,
    });
    expect(indoor.ground.kind).toBe('indoor');
  });

  it('puts an unasked aspect at the top of the arc, which claims nothing', () => {
    const scene = plotScene({
      space: gardenSpaceOf({ id: 'space', containers: [{ id: 'bed' }] }),
      plants: new Map(),
      asking: QUIET,
    });
    expect(scene.ground.kind === 'outdoor' && scene.ground.sunShare).toBe(0.5);
  });

  it('rings only the containers that are asking', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }, { id: 'other' }],
    });
    const scene = plotScene({ space, plants: new Map(), asking: new Set(['other']) });
    expect(scene.containers.map((container) => container.asking)).toStrictEqual([false, true]);
  });
});

/**
 * A thumbnail is the same place, drawn small.
 *
 * It says something is growing there, which is the difference between a planted
 * place and an empty one, and the whole of a bed shrunk to 57dp does not say it:
 * before 2026-08-14 the app's own index drew plants five pixels across.
 */
describe('a thumbnail scene', () => {
  /**
   * The last count before the ladder's third rung, which `garden-scale.html`
   * writes as `7 to 12` and then `13+`.
   */
  const CONTAINERS_BEFORE_THE_SHORTLIST_RUNG = 12;

  /** The sweep's own counts past that rung, up to the crowded gardens. */
  const PAST_THE_SHORTLIST_RUNG = EVERY_CONTAINER_COUNT.filter(
    (count) => count > CONTAINERS_BEFORE_THE_SHORTLIST_RUNG,
  );

  /**
   * A garden of plain raised beds with nothing asking, at a given size.
   *
   * Quiet is the case, not a simplification: every surface that draws a
   * thumbnail hands `plotScene` an empty asking set, because a thumbnail carries
   * no asking ring and the row it heads already carries the count.
   *
   * @param containers - How many beds the space holds.
   * @param drawnAs - How big the scene will be drawn.
   * @returns The scene, as geometry.
   */
  function quietGardenOf(containers: number, drawnAs: SceneSize): PlotScene {
    const held = Array.from({ length: containers }, (_unused, index) => ({
      id: `container-${String(index)}`,
      kind: 'raised_bed' as const,
    }));
    const space = gardenSpaceOf({ id: 'space', containers: held });
    return plotScene({ space, plants: new Map(), asking: QUIET, drawnAs });
  }

  /** The same bed, at both sizes. */
  function bedDrawnAs(drawnAs: 'plot' | 'thumbnail'): PlotScene {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'planting', container: 'bed', crop: 'radish', quantity: 8 }],
    });
    return plotScene({ space, plants: plantsByContainer(space, CROPS), asking: QUIET, drawnAs });
  }

  it('stands a couple of plants rather than the whole bed', () => {
    expect(bedDrawnAs('plot').containers[0]?.glyphs).toHaveLength(8);
    expect(bedDrawnAs('thumbnail').containers[0]?.glyphs).toHaveLength(
      tokens.renderRule.plotPortraitThreshold - 1,
    );
  });

  it('draws each of them at the size a plant standing alone is drawn at', () => {
    const plot = bedDrawnAs('plot').containers[0]?.glyphs[0]?.size ?? 0;
    const thumbnail = bedDrawnAs('thumbnail').containers[0]?.glyphs[0]?.size ?? 0;
    expect(thumbnail).toBeGreaterThan(plot);
  });

  it('is the plot itself when nothing says otherwise', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'planting', container: 'bed', crop: 'radish', quantity: 8 }],
    });
    const scene = plotScene({ space, plants: plantsByContainer(space, CROPS), asking: QUIET });
    expect(scene.containers[0]?.glyphs).toHaveLength(8);
  });

  it('leaves the place itself alone: the same ground and the same containers', () => {
    expect(bedDrawnAs('thumbnail').ground).toStrictEqual(bedDrawnAs('plot').ground);
    expect(bedDrawnAs('thumbnail').containers).toHaveLength(bedDrawnAs('plot').containers.length);
  });

  it('goes on drawing past the rung the plot turns into a shortlist', () => {
    const past = PAST_THE_SHORTLIST_RUNG[0] ?? 0;
    expect(quietGardenOf(past, 'thumbnail').containers).toHaveLength(past);
    expect(quietGardenOf(past, 'plot').containers).toHaveLength(0);
  });

  it('loses none of them: every container it owns is drawn or counted', () => {
    for (const containers of PAST_THE_SHORTLIST_RUNG) {
      const scene = quietGardenOf(containers, 'thumbnail');
      expect(scene.containers.length).toBeGreaterThan(0);
      expect(scene.containers.length + scene.notDrawn).toBe(containers);
    }
  });
});

/**
 * The sun path, which is a track rather than a position.
 *
 * The card draws one arc and moves the disc along the band under it, so these
 * assertions are against the card's own path data rather than against the
 * module's constants. `garden-plot.html` writes it as `M18 30a156 22 0 01312 0`
 * in the same viewBox the app draws in, and every scene on that card writes the
 * same figures whichever way the space faces and however tall the picture is.
 */
describe('sunPathOf', () => {
  /** The sky band of a real outdoor scene, which is where the arc stands. */
  function skyHeightOfAPlainGarden(): number {
    const scene = plotScene({
      space: gardenSpaceOf({ id: 'space', containers: [{ id: 'bed' }] }),
      plants: new Map(),
      asking: QUIET,
    });
    return scene.ground.kind === 'outdoor' ? scene.ground.skyHeight : 0;
  }

  it("is the card's own arc, over the app's own sky band", () => {
    expect(sunPathOf(CARD_WIDTH, skyHeightOfAPlainGarden())).toStrictEqual({
      startX: 18,
      endX: 330,
      y: 30,
      radiusX: 156,
      radiusY: 22,
    });
  });

  it('stands on the horizon rather than crossing it', () => {
    const skyHeight = skyHeightOfAPlainGarden();
    const arc = sunPathOf(CARD_WIDTH, skyHeight);
    expect(arc.y).toBe(skyHeight);
    expect(arc.radiusY).toBeLessThan(skyHeight);
  });

  it('holds the same inset at both ends whatever the scene is wide', () => {
    const half = CARD_WIDTH / 2;
    const narrow = sunPathOf(half, skyHeightOfAPlainGarden());
    expect(narrow.startX).toBe(sunPathOf(CARD_WIDTH, skyHeightOfAPlainGarden()).startX);
    expect(half - narrow.endX).toBe(narrow.startX);
    expect(narrow.radiusX * 2).toBe(narrow.endX - narrow.startX);
  });
});
