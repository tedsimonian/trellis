import { describe, expect, it } from 'vitest';

import type { Container, Planting } from '@trellis/domain';

import { SEEDED_SEASON } from '../generated/seeded-season';
import { withContainerAdded, withContainerLabel, withSpaceName, withSpacePurpose } from './season';

/**
 * Changing one answer about a bed changes that answer and nothing else.
 *
 * `garden-plot.html` is where that promise is made, and the words it makes it in
 * are not the words the screen draws now: the card says "it changes what I put in
 * front of you next", and the screen says it changes which plants are suggested
 * when a plant is added to this bed. The rule the card spells out under the
 * promise is untouched by that rewording. "A bed that was for food and is now for
 * flowers keeps its radishes, its tasks and its diary", because a gardener
 * changing this answer "has every reason to fear the product will tidy the bed
 * for them".
 *
 * So these are the cases that would break that promise: a planting dropped, a
 * day rewritten, a forecast replaced. Each one is a thing the season carries
 * that no purpose has any business touching.
 *
 * What the gardener calls a bed carries the same promise for the same reason. A
 * name is a word over a garden, so a bed that was called one thing and is now
 * called another keeps every plant, every job and every entry behind it, and a
 * mistyped name is corrected without the garden noticing.
 */

/** The seeded garden's own space, which the artefact says is for food. */
const SEEDED_SPACE = SEEDED_SEASON.spaces[0];
const SEEDED_SPACE_ID = SEEDED_SPACE?.id ?? '';

/** The one space of the season a call left behind, for a test that reads it back. */
function spaceAfter(wire: typeof SEEDED_SEASON): (typeof SEEDED_SEASON)['spaces'][number] {
  const [space] = wire.spaces;
  if (space === undefined) throw new Error('The seeded season names no space.');
  return space;
}

describe('changing what a space is for', () => {
  it('records the new answer on the space', () => {
    expect(spaceAfter(withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'flowers')).purpose).toBe(
      'flowers',
    );
  });

  it('keeps every planting the bed already has', () => {
    const after = withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'flowers');
    expect(spaceAfter(after).plantings).toEqual(SEEDED_SPACE?.plantings);
  });

  it('keeps the containers, the place and everything else about the space', () => {
    const after = withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'both');
    expect({ ...spaceAfter(after), purpose: SEEDED_SPACE?.purpose }).toEqual(SEEDED_SPACE);
  });

  it('rewrites no day of the season and no figure it was planned against', () => {
    const after = withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'trying_it');
    expect(after.days).toBe(SEEDED_SEASON.days);
    expect(after.forecast).toBe(SEEDED_SEASON.forecast);
    expect(after.climate).toBe(SEEDED_SEASON.climate);
    expect(after.crops).toBe(SEEDED_SEASON.crops);
  });

  it('leaves the season it was given untouched', () => {
    const before = SEEDED_SPACE?.purpose;
    withSpacePurpose(SEEDED_SEASON, SEEDED_SPACE_ID, 'flowers');
    expect(SEEDED_SPACE?.purpose).toBe(before);
  });

  it('hands back the very same season for a space it does not hold', () => {
    // The same object and not an equal one, so the write that follows a change
    // never fires on a change that did not happen.
    expect(withSpacePurpose(SEEDED_SEASON, 'space-that-is-not-here', 'flowers')).toBe(
      SEEDED_SEASON,
    );
  });
});

/** The one thing the seeded space's plants grow in. */
const SEEDED_CONTAINER = SEEDED_SPACE?.containers[0];
const SEEDED_CONTAINER_ID = SEEDED_CONTAINER?.id ?? '';

describe('changing what the gardener calls a space', () => {
  it('records the new name on the space', () => {
    expect(spaceAfter(withSpaceName(SEEDED_SEASON, SEEDED_SPACE_ID, 'Back beds')).name).toBe(
      'Back beds',
    );
  });

  it('keeps everything else about the space, down to what is in it', () => {
    const after = withSpaceName(SEEDED_SEASON, SEEDED_SPACE_ID, 'Back beds');
    expect({ ...spaceAfter(after), name: SEEDED_SPACE?.name }).toEqual(SEEDED_SPACE);
  });

  it('rewrites no day of the season and no figure it was planned against', () => {
    const after = withSpaceName(SEEDED_SEASON, SEEDED_SPACE_ID, 'Back beds');
    expect(after.days).toBe(SEEDED_SEASON.days);
    expect(after.forecast).toBe(SEEDED_SEASON.forecast);
    expect(after.climate).toBe(SEEDED_SEASON.climate);
    expect(after.crops).toBe(SEEDED_SEASON.crops);
  });

  it('hands back the very same season for a space it does not hold', () => {
    expect(withSpaceName(SEEDED_SEASON, 'space-that-is-not-here', 'Back beds')).toBe(SEEDED_SEASON);
  });
});

describe('changing what the gardener calls one thing in a space', () => {
  it('records the new name on that container and on no other', () => {
    const after = withContainerLabel(
      SEEDED_SEASON,
      SEEDED_SPACE_ID,
      SEEDED_CONTAINER_ID,
      'Bed one',
    );
    expect(spaceAfter(after).containers.map((held) => held.label)).toStrictEqual(
      SEEDED_SPACE?.containers.map((held) =>
        held.id === SEEDED_CONTAINER_ID ? 'Bed one' : held.label,
      ),
    );
  });

  it('keeps every plant standing in it', () => {
    const after = withContainerLabel(
      SEEDED_SEASON,
      SEEDED_SPACE_ID,
      SEEDED_CONTAINER_ID,
      'Bed one',
    );
    expect(spaceAfter(after).plantings).toEqual(SEEDED_SPACE?.plantings);
  });

  it('hands back the very same season for a container the space does not hold', () => {
    expect(
      withContainerLabel(SEEDED_SEASON, SEEDED_SPACE_ID, 'a-bed-that-is-not-here', 'Bed one'),
    ).toBe(SEEDED_SEASON);
  });
});

describe('a container arriving with something already growing in it', () => {
  const SPACE_ID = SEEDED_SEASON.spaces[0]?.id ?? '';

  /** A container of the shape `add-container.ts` mints, with nothing derived here. */
  const BED: Container = {
    id: 'joined-bed',
    kind: 'raised_bed',
    label: 'one raised bed',
    quantity: 1,
    already_filled: true,
    depth_cm: 30.5,
    length_cm: 120,
    width_cm: 60,
    volume_l: 219.6,
  };

  /** One plant standing in it, in the shape `growingPlanting` writes. */
  const STANDING: Planting = {
    id: 'joined-bed-growing-1',
    container_id: BED.id,
    crop_slug: 'radish',
    quantity: 4,
    source: 'seedling',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-04-15',
    started_on: '2027-04-15',
    raised_under_cover: false,
    hardening_off_days_done: 0,
    planting_year_index: 1,
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
  };

  it('puts the container and its plants in the space in one fold', () => {
    // One fold rather than two, because a container the gardener says already
    // has something growing in it is one fact: two writes would rebuild the plan
    // twice and the first of those would plan a bed just declared empty.
    const added = withContainerAdded(SEEDED_SEASON, SPACE_ID, BED, [STANDING]);
    const space = added.spaces.find((one) => one.id === SPACE_ID);

    expect(space?.containers.at(-1)?.id).toBe(BED.id);
    expect(space?.plantings.filter((one) => one.container_id === BED.id)).toHaveLength(1);
  });

  it('carries the curated record of a crop no other bed holds', () => {
    // The rebuild reads the season's own catalogue, so a crop entering the
    // garden here has to arrive with the record behind it.
    const record = SEEDED_SEASON.crops[STANDING.crop_slug];
    const stripped = { ...SEEDED_SEASON, crops: {} };
    const added = withContainerAdded(
      stripped,
      SPACE_ID,
      BED,
      [STANDING],
      new Map(record === undefined ? [] : [[STANDING.crop_slug, record]]),
    );

    expect(Object.keys(added.crops)).toContain(STANDING.crop_slug);
  });

  it('leaves a record the season already holds exactly as it stands', () => {
    const held = SEEDED_SEASON.crops[STANDING.crop_slug];
    const added = withContainerAdded(
      SEEDED_SEASON,
      SPACE_ID,
      BED,
      [STANDING],
      new Map(held === undefined ? [] : [[STANDING.crop_slug, { ...held, version: 999 }]]),
    );

    expect(added.crops[STANDING.crop_slug]).toStrictEqual(held);
  });

  it('adds nothing at all where the container is empty', () => {
    const added = withContainerAdded(SEEDED_SEASON, SPACE_ID, BED);
    const space = added.spaces.find((one) => one.id === SPACE_ID);
    const before = SEEDED_SEASON.spaces.find((one) => one.id === SPACE_ID);

    expect(space?.plantings).toStrictEqual(before?.plantings);
    expect(added.crops).toStrictEqual(SEEDED_SEASON.crops);
  });
});
