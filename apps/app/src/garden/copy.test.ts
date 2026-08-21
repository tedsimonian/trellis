import { tokens } from '@trellis/design-tokens';
import { containersNamed } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { GROUP_STATES } from './group';
import {
  PAST_ITS_SOWING_WINDOW,
  SPENT,
  containerCaption,
  indexSummary,
  notInThePicture,
  plantChip,
  sceneCaptions,
  spaceAspect,
  spaceMeta,
} from './copy';
import { cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import { plantsByContainer } from './planting';
import { plotScene, type PlacedContainer, type PlotScene } from './plot';

/**
 * What the drawing states underneath itself.
 *
 * Built over real scenes rather than over hand-typed pairs, because the rule the
 * captain settled on 2026-08-12 is a rule about the two halves together: the
 * name is unconditional and the count waits for the counting threshold, and only
 * a scene decides which side of that threshold a container is on.
 */

/** One crop, which is all these beds plant. */
const CROPS = cropsOf([cropOf('radish', 'Radish', 'root')]);

/** Nothing in these gardens is asking for anything, which is most days. */
const QUIET = new Set<string>();

/**
 * A named bed holding a given number of radish, placed.
 *
 * @param label - What the gardener called it.
 * @param plants - How many are standing in it. Zero plants an empty bed.
 * @param quantity - How many real beds the one container record stands for.
 * @returns Every container of that record, in the order they are drawn.
 */
function bedOf(label: string, plants: number, quantity = 1): readonly PlacedContainer[] {
  const space = gardenSpaceOf({
    id: 'space',
    containers: [{ id: 'bed', kind: 'raised_bed', label, quantity }],
    plantings:
      plants === 0 ? [] : [{ id: 'planting', container: 'bed', crop: 'radish', quantity: plants }],
  });
  return plotScene({ space, plants: plantsByContainer(space, CROPS), asking: QUIET }).containers;
}

/** The caption one placed container gets, which is what the drawing states under it. */
function captionOf(container: PlacedContainer | undefined): string | null {
  return containerCaption(container?.label ?? null, container?.tally ?? null);
}

describe('containerCaption', () => {
  it('names a container whose plants can still be counted by eye, and says nothing else', () => {
    expect(captionOf(bedOf('Bed one', 2)[0])).toBe('Bed one');
    expect(captionOf(bedOf('Bed one', 12)[0])).toBe('Bed one');
  });

  it('adds what is in it once the picture can no longer be counted', () => {
    expect(captionOf(bedOf('Bed one', 22)[0])).toBe('Bed one · 22 Radish');
  });

  it('names an empty container, because the name is not a fact about the plants', () => {
    expect(captionOf(bedOf('Bed one', 0)[0])).toBe('Bed one');
  });

  it('says nothing under the second of the beds one record stands for', () => {
    expect(bedOf('Bed one', 2, 3).map(captionOf)).toStrictEqual(['Bed one', null, null]);
  });

  it('states what is in an unnamed container on its own', () => {
    expect(containerCaption(null, '22 Radish')).toBe('22 Radish');
  });
});

/**
 * A garden of raised beds, each holding the same number of radish.
 *
 * Everything is asking, so the shortlist rung still has something to draw. The
 * point of the fixture is crowding: past the plant-size floor the picture stops
 * shrinking and leaves containers out, which is the one thing this caption says.
 *
 * @param beds - How many beds the space holds.
 * @param plants - How many radish stand in each of them.
 * @returns The scene.
 */
function gardenOf(beds: number, plants: number): PlotScene {
  const held = Array.from({ length: beds }, (_unused, index) => ({
    id: `bed-${String(index)}`,
    kind: 'raised_bed' as const,
    label: `Bed ${String(index)}`,
  }));
  const space = gardenSpaceOf({
    id: 'space',
    containers: held,
    plantings: held.map((bed) => ({
      id: `planting-${bed.id}`,
      container: bed.id,
      crop: 'radish',
      quantity: plants,
    })),
  });
  return plotScene({
    space,
    plants: plantsByContainer(space, CROPS),
    asking: new Set(held.map((bed) => bed.id)),
  });
}

describe('notInThePicture', () => {
  it('says nothing where the picture holds everything it meant to draw', () => {
    expect(notInThePicture(0)).toBeNull();
  });

  it('counts one container in the singular and the rest in words', () => {
    expect(notInThePicture(1)).toBe('One more container is not in the picture.');
    expect(notInThePicture(6)).toBe('Six more containers are not in the picture.');
  });
});

describe('sceneCaptions', () => {
  it('names each drawn container and says nothing more where they all fit', () => {
    const captions = sceneCaptions(gardenOf(2, 2));
    expect(captions.map((caption) => caption.line)).toStrictEqual(['Bed 0', 'Bed 1']);
  });

  it('states what a crowded picture left out, after the containers it drew', () => {
    // Twelve beds of a dozen plants no longer fit at a size a gardener can read,
    // so the picture stops shrinking and says how many it left out.
    const scene = gardenOf(12, 12);
    const captions = sceneCaptions(scene);
    expect(scene.notDrawn).toBeGreaterThan(0);
    expect(captions).toHaveLength(scene.containers.length + 1);
    expect(captions.at(-1)?.line).toBe(notInThePicture(scene.notDrawn));
  });

  it('keys every line apart, so no two lines of one picture collide', () => {
    const captions = sceneCaptions(gardenOf(12, 12));
    expect(new Set(captions.map((caption) => caption.key)).size).toBe(captions.length);
  });
});

/**
 * The line under a space's name.
 *
 * `garden-plot.html` takes the aspect out of the drawing and says the app bar
 * carries it instead, so this line is the only place in the product a gardener
 * can read which way their own bed faces.
 */
describe('spaceMeta', () => {
  it('states the three facts the drawing carries, in the order it draws them', () => {
    expect(spaceMeta('Outdoors', 'south', 6)).toBe('Outdoors · south · 6 h sun');
  });

  it('says nothing about an aspect the gardener was never sure of', () => {
    expect(spaceMeta('Outdoors', null, 6)).toBe('Outdoors · 6 h sun');
  });

  it('leaves what is in the space to the screen body, however it is named', () => {
    // The fourth fact, dropped on 20 August 2026 because four beside a 98dp back
    // control wrapped the bar. It is `SpaceView.containers` now, and no shape of
    // it may come back here: a bed, a pot and a mixture are all named by the
    // same function and all of them are the fact this line no longer states.
    for (const kind of ['raised_bed', 'pot', null] as const) {
      expect(spaceMeta('Outdoors', 'south', 6)).not.toContain(containersNamed(kind, 2));
    }
  });
});

describe('spaceAspect', () => {
  it('reads back each of the three bearings the compass offers', () => {
    expect(spaceAspect(90)).toBe('east');
    expect(spaceAspect(180)).toBe('south');
    expect(spaceAspect(270)).toBe('west');
  });

  it('names nothing for a space that was never asked', () => {
    expect(spaceAspect(undefined)).toBeNull();
  });

  it('names nothing for a bearing the compass could not have produced', () => {
    expect(spaceAspect(45)).toBeNull();
  });
});

/**
 * The sentence under the index rows.
 *
 * `garden-scale.html` writes `Three spaces want something this week.`, so the
 * count opens the sentence and is capitalised for it. Until 2026-08-18 it was
 * spelled by `countWord` and the line began `four spaces`.
 */
describe('indexSummary', () => {
  it('opens the sentence on a capitalised count', () => {
    expect(indexSummary(4, 4)).toBe(
      'Four spaces want something this week. The other four are fine and I will move them up when they are not.',
    );
  });

  it('capitalises the digits form the same way, from ten up', () => {
    expect(indexSummary(12, 1)?.startsWith('12 spaces want')).toBe(true);
  });

  it('speaks of one space in the singular, at both ends', () => {
    expect(indexSummary(1, 1)).toBe(
      'One space wants something this week. The other one is fine and I will move them up when they are not.',
    );
  });

  it('says nothing at all where nothing is asking', () => {
    expect(indexSummary(0, 5)).toBeNull();
  });
});

describe('the chip for a plant every way of sowing has run out for', () => {
  it('says the words the design system published, and not a phrase coined here', () => {
    // `scenario-plant-list.html` draws this label alone beside a crop name,
    // which is the shape a chip is, and refuses "Too late to sow this year" by
    // name for standing one row from "Too late to start this year".
    expect(PAST_ITS_SOWING_WINDOW).toBe('Past its sowing window');
  });

  it('fits the cap the card holds all four of its refusal labels to', () => {
    // Read off the token rather than restated, so moving the cap moves the gate.
    expect(PAST_ITS_SOWING_WINDOW.length).toBeLessThanOrEqual(tokens.renderRule.kickerMaxChars);
  });

  it('carries it as the clause after the comma, like every other ending', () => {
    expect(plantChip('Cantaloupe', 2, 'shut')).toBe('Cantaloupe, past its sowing window');
  });

  it('gives every state its own words, with none falling through to a count', () => {
    // The one table that decides this is keyed on `GroupState`, so an eighth
    // state cannot compile without an answer here. This is the other half of the
    // guard: a table widened past its own annotation would answer a count of
    // plants that are not there, and two states would come out identical.
    const said = GROUP_STATES.map((state) => plantChip('Radish', 40, state));
    expect(new Set(said).size).toBe(GROUP_STATES.length);
    expect(said).toStrictEqual([
      'Radish to plant',
      'Radish sown',
      'Radish 40',
      'Radish, finished',
      'Radish, no harvest',
      'Radish, past its sowing window',
      'Radish, spent',
    ]);
  });
});

describe('the chip for a plant the drawing has drained', () => {
  it('says the word the design system published, and not one coined here', () => {
    // `garden-plant-glyphs.html` heads the fifth column of its glyph library
    // `Spent` and glosses it "Finished or lost. Same shape, drained of colour",
    // then gives the state a section of its own under the same word.
    expect(SPENT).toBe('Spent');
  });

  it('fits the cap the card holds its labels to', () => {
    // Read off the token rather than restated, so moving the cap moves the gate.
    expect(SPENT.length).toBeLessThanOrEqual(tokens.renderRule.kickerMaxChars);
  });

  it('carries it as the clause after the comma, like every other ending', () => {
    expect(plantChip('Radish', 40, 'spent')).toBe('Radish, spent');
  });

  it('never claims a harvest was taken, because the drawing withholds which', () => {
    // The whole reason this is not `finished`. Drained means finished or lost,
    // and the two are drawn identically on purpose; where the status names which,
    // the chip names it and this state is never reached.
    expect(plantChip('Radish', 40, 'spent')).not.toContain('finished');
    expect(plantChip('Radish', 40, 'spent')).not.toContain('no harvest');
  });
});
