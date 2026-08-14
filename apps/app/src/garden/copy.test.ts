import { describe, expect, it } from 'vitest';

import { containerCaption, spaceAspect, spaceMeta } from './copy';
import { cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import { plantsByContainer } from './planting';
import { plotScene, type PlacedContainer } from './plot';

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
 * The line under a space's name.
 *
 * `garden-plot.html` takes the aspect out of the drawing and says the app bar
 * carries it instead, so this line is the only place in the product a gardener
 * can read which way their own bed faces.
 */
describe('spaceMeta', () => {
  it('states all four facts, in the order the card draws them', () => {
    expect(spaceMeta('Outdoors', '2 beds', 'south', 6)).toBe(
      'Outdoors · 2 beds · south · 6 hours of sun',
    );
  });

  it('says nothing about an aspect the gardener was never sure of', () => {
    expect(spaceMeta('Outdoors', '2 beds', null, 6)).toBe('Outdoors · 2 beds · 6 hours of sun');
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
