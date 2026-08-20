import type { CropRecord } from '@trellis/crop-schema/pure';
import { defaultUnitPreferences, type GardenSpace } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import type { Garden } from './garden';
import { SEEDED_CROPS, SEEDED_SPACE, cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import type { SupplyMarks } from './marks';
import { gardenScreen, type GardenInput } from './screen';

/**
 * The whole tab, as a value.
 *
 * The ladder is the behaviour worth testing here, and none of it is drawn: which
 * shape the tab takes is a count, and a count is what a rendering test proves
 * worst and a value test proves exactly.
 */

const SEASON = loadSeason();

/** A day the seeded season can actually speak about. */
const TODAY = SEASON.days[0]?.date ?? '2027-04-15';

/** The instant every assertion below is made at. */
const CLOCK = new Date(`${TODAY}T09:00:00.000Z`);

const METRIC = defaultUnitPreferences('DE');

const CROPS = cropsOf([cropOf('radish', 'Radish', 'root')]);

/** The two curated records the all-chosen garden at the foot of this file plants. */
const TWO_CROPS = cropsOf([cropOf('radish', 'Radish', 'root'), cropOf('basil', 'Basil', 'herb')]);

const NOTHING_SAID: SupplyMarks = {};

/** A space with one bed and one thing growing in it. */
function planted(id: string): GardenSpace {
  return gardenSpaceOf({
    id,
    name: id,
    containers: [{ id: `${id}-bed` }],
    plantings: [{ id: `${id}-planting`, container: `${id}-bed`, crop: 'radish', quantity: 4 }],
  });
}

/**
 * A space of a given size, with one crop growing in the first container.
 *
 * The container count is what moves the space up the ladder, and one planting is
 * enough to give it a roll call to lose: what a chip says is a group, and how
 * many containers there are is the separate question the drawing answers.
 *
 * @param containers - How many containers the space holds.
 * @returns The space.
 */
function crowded(containers: number): GardenSpace {
  return gardenSpaceOf({
    id: 'allotment',
    containers: Array.from({ length: containers }, (_unused, index) => ({
      id: `allotment-bed-${String(index)}`,
    })),
    plantings: [
      { id: 'allotment-planting', container: 'allotment-bed-0', crop: 'radish', quantity: 4 },
    ],
  });
}

/** The screen, for a given garden and whatever the gardener has open. */
function screenOf(
  spaces: readonly GardenSpace[],
  crops: ReadonlyMap<string, CropRecord>,
  open: Partial<Pick<GardenInput, 'openSpaceId' | 'atIndex'>> = {},
) {
  const garden: Garden = { spaces, crops };
  return gardenScreen({
    garden,
    season: SEASON,
    today: TODAY,
    clock: CLOCK,
    units: METRIC,
    openSpaceId: open.openSpaceId ?? null,
    atIndex: open.atIndex ?? false,
    marks: NOTHING_SAID,
    // Nothing answered, so every job the season released is still asking. What
    // an answer takes off the list is held in `day/day.test.ts`, which is where
    // the stack itself is decided.
    log: [],
  });
}

describe('gardenScreen', () => {
  it('gives one space no switcher, and the row under it holds the add card alone', () => {
    const screen = screenOf([planted('one')], CROPS);
    expect(screen.rung).toBe('single');
    // An empty list is the row with nothing on it but the card that adds a
    // space, which is what a garden of one space draws. Null would be no row at
    // all, and a way in that begins at two spaces is no way in at all.
    expect(screen.carousel).toStrictEqual([]);
    expect(screen.index).toBeNull();
    expect(screen.space?.name).toBe('one');
  });

  it('puts two or three spaces in a carousel under the plot', () => {
    const screen = screenOf([planted('one'), planted('two'), planted('three')], CROPS);
    expect(screen.rung).toBe('carousel');
    expect(screen.carousel).toHaveLength(3);
    expect(screen.carousel?.map((card) => card.current)).toStrictEqual([true, false, false]);
  });

  it('names a space by the kind it holds, on the line under its own name', () => {
    const screen = screenOf([planted('one')], CROPS);
    expect(screen.space?.meta).toBe('Outdoors · 1 bed · 7 h sun');
  });

  it('draws what is growing on a carousel card, but never a ring', () => {
    const screen = screenOf([planted('one'), planted('two')], CROPS);
    const containers = screen.carousel?.flatMap((card) => card.scene.containers) ?? [];
    expect(containers.flatMap((container) => container.glyphs).length).toBeGreaterThan(0);
    expect(containers.some((container) => container.asking)).toBe(false);
  });

  it('opens on the index from four spaces, where the carousel row would scroll', () => {
    const spaces = ['a', 'b', 'c', 'd'].map(planted);
    const screen = screenOf(spaces, CROPS);
    expect(screen.rung).toBe('index');
    expect(screen.space).toBeNull();
    expect(screen.index?.quiet).toHaveLength(4);
  });

  it('opens one space from the index, and steps back up to it again', () => {
    const spaces = ['a', 'b', 'c', 'd'].map(planted);
    const opened = screenOf(spaces, CROPS, { openSpaceId: 'c' });
    expect(opened.space?.name).toBe('c');
    expect(opened.carousel).toBeNull();

    const back = screenOf(spaces, CROPS, { openSpaceId: 'c', atIndex: true });
    expect(back.space).toBeNull();
    expect(back.index).not.toBeNull();
  });

  it('says a space the gardener has chosen nothing for is empty', () => {
    const bare = gardenSpaceOf({ id: 'bare', containers: [{ id: 'bed' }] });
    const screen = screenOf([bare], CROPS);
    expect(screen.space?.empty).toBe(true);
  });

  it('lists only the jobs open in the space being looked at', () => {
    const screen = screenOf([SEEDED_SPACE, planted('other')], SEEDED_CROPS);
    const opened = screenOf([SEEDED_SPACE, planted('other')], SEEDED_CROPS, {
      openSpaceId: 'other',
    });
    for (const task of screen.space?.tasks ?? []) {
      expect(task.garden_space_id).toBe(SEEDED_SPACE.id);
    }
    expect(opened.space?.tasks).toStrictEqual([]);
  });

  it('reads a spec card per planting off the curated records', () => {
    const screen = screenOf([SEEDED_SPACE], SEEDED_CROPS);
    expect(screen.space?.specs).toHaveLength(SEEDED_SPACE.plantings.length);
    // Nothing has been said about owning any of it, and unknown is not fine.
    expect(screen.space?.outstanding).toBe(SEEDED_SPACE.plantings.length);
  });

  it('says nothing about a shortlist while the drawing is showing everything', () => {
    const screen = screenOf([SEEDED_SPACE], SEEDED_CROPS);
    expect(screen.space?.shortlist).toBeNull();
    expect(screen.space?.quiet).toStrictEqual([]);
  });

  it('says what is growing under a picture that still holds the whole space', () => {
    // The last count before the drawing gives up, which `scale.test.ts` holds
    // from both sides. The roll call belongs on every rung whose picture is
    // still the whole space, and every group on it, because a group is what a
    // tap acts on.
    const LAST_COUNT_DRAWN_WHOLE = 12;
    const screen = screenOf([crowded(LAST_COUNT_DRAWN_WHOLE)], CROPS);

    expect(screen.space?.shortlist).toBeNull();
    expect(screen.space?.groups.map((group) => group.plantingId)).toStrictEqual([
      'allotment-planting',
    ]);
  });

  it('drops the roll call where the picture has become a shortlist', () => {
    // The captain's decision of 18 August 2026. Above this count the picture is
    // already only what is asking, and `garden-scale.html` draws that rung with
    // no chip row under it: the drawing, its captions, the jobs, then the panel
    // naming the containers the drawing left out.
    const FIRST_COUNT_SHORTLISTED = 13;
    const screen = screenOf([crowded(FIRST_COUNT_SHORTLISTED)], CROPS);

    expect(screen.space?.shortlist).not.toBeNull();
    expect(screen.space?.groups).toStrictEqual([]);
  });
});

/**
 * The garden a gardener has the moment they finish setting up.
 *
 * Finding 3 of the fourth walkthrough, measured on three live gardens on
 * 2026-08-19: a bed described, crops chosen, nothing sown. The screen captioned
 * the bed "Nothing is in it yet", drew no plant at all and no chip at all, and
 * listed a container spec card for every crop underneath, so it said the bed was
 * empty and listed what was in it on one screen.
 *
 * Every assertion here is one half of that contradiction. `onboarding/space.ts`
 * is what writes these plantings, and it writes exactly one plant of each crop
 * the gardener ticked.
 */
describe('a space whose crops are all chosen and none of them in the ground', () => {
  /** A bed described and crops ticked, which is what onboarding leaves behind. */
  function chosen(crops: readonly string[]): GardenSpace {
    return gardenSpaceOf({
      id: 'new-bed',
      name: 'Back bed',
      containers: [{ id: 'bed' }],
      plantings: crops.map((crop) => ({
        id: `new-bed-${crop}`,
        container: 'bed',
        crop,
        quantity: 1,
        status: 'planned' as const,
        stage: 'sown' as const,
      })),
    });
  }

  it('is not empty, because the gardener has told the app what is in it', () => {
    expect(screenOf([chosen(['radish', 'basil'])], TWO_CROPS).space?.empty).toBe(false);
  });

  it('draws a planting site for each crop, and no plant', () => {
    const screen = screenOf([chosen(['radish', 'basil'])], TWO_CROPS);
    const glyphs = (screen.space?.scene.containers ?? []).flatMap((container) => container.glyphs);

    expect(glyphs).toHaveLength(2);
    expect(glyphs.every((glyph) => glyph.plant.state === 'planned')).toBe(true);
  });

  it('states a chip per crop, saying each one is still to plant', () => {
    const screen = screenOf([chosen(['radish', 'basil'])], TWO_CROPS);

    expect(screen.space?.groups.map((group) => group.label)).toStrictEqual([
      'Radish to plant',
      'Basil to plant',
    ]);
  });

  it('lists a spec card per crop, which is the half that was already right', () => {
    expect(screenOf([chosen(['radish', 'basil'])], TWO_CROPS).space?.specs).toHaveLength(2);
  });

  it('never tells a card in the switcher that a chosen garden holds nothing', () => {
    const screen = screenOf([chosen(['radish', 'basil']), planted('other')], TWO_CROPS);

    expect(screen.carousel?.[0]?.meta).toBe('Two plants to plant.');
    expect(screen.carousel?.[1]?.meta).toBe('Four plants in one container.');
  });

  it('states both counts on that card once one of them is sown', () => {
    const space = gardenSpaceOf({
      id: 'new-bed',
      name: 'Back bed',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'sown', container: 'bed', crop: 'radish', quantity: 1, stage: 'sown' },
        {
          id: 'waiting',
          container: 'bed',
          crop: 'basil',
          quantity: 1,
          status: 'planned' as const,
          stage: 'sown' as const,
        },
      ],
    });
    const screen = screenOf([space, planted('other')], TWO_CROPS);

    expect(screen.space?.empty).toBe(false);
    expect(screen.carousel?.[0]?.meta).toBe('One plant in one container, and one more to plant.');
  });
});
