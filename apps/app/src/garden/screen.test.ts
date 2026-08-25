import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  containerCount,
  containersNamed,
  defaultUnitPreferences,
  uniformContainerKind,
  withResting,
  type GardenSpace,
  type HeldNote,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason, type Season } from '../day/season';
import { dayScreen } from '../day/state';
import { REFERENCE_TRACK } from '../layout/widths.test-helper';
import type { AnswerLog } from '../record/answers';
import { FIND_A_SPACE, NOTHING_BY_THAT_NAME, RESTING, START_PLANNING_AGAIN } from './copy';
import type { Garden } from './garden';
import { SEEDED_CROPS, SEEDED_SPACE, cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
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

/**
 * The seeded season with the shown day holding these reasons back.
 *
 * The one thing this tab reads off a held reason is the day the gardener is
 * looking at, so the fixture puts them there and leaves the rest of the season
 * exactly as the generator wrote it.
 *
 * @param held - What the day declined to ask for.
 * @returns The season.
 */
function seasonHolding(held: readonly HeldNote[]): Season {
  const [today, ...rest] = SEASON.days;
  if (today === undefined) throw new Error('The seeded season has no day to hold anything on.');
  return { ...SEASON, days: [{ ...today, held }, ...rest] };
}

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

/**
 * A space whose containers the drawing cannot fit at a readable plant size.
 *
 * The same garden `plot.test.ts` measures the plant-size floor against: enough
 * beds to fill the box and enough plants in each that packing them denser puts
 * a plant under `renderRule.plotGlyphMinSize`. Each bed holds a planting of its
 * own, because it is the plants that crowd the picture.
 *
 * @param containers - How many beds the space holds.
 * @param plants - How many plants stand in each of them.
 * @returns The space.
 */
function packed(containers: number, plants: number): GardenSpace {
  return gardenSpaceOf({
    id: 'allotment',
    containers: Array.from({ length: containers }, (_unused, index) => ({
      id: `allotment-bed-${String(index)}`,
    })),
    plantings: Array.from({ length: containers }, (_unused, index) => ({
      id: `allotment-planting-${String(index)}`,
      container: `allotment-bed-${String(index)}`,
      crop: 'radish',
      quantity: plants,
    })),
  });
}

/** The screen, for a given garden and whatever the gardener has open. */
function screenOf(
  spaces: readonly GardenSpace[],
  crops: ReadonlyMap<string, CropRecord>,
  open: Partial<Pick<GardenInput, 'openSpaceId' | 'atIndex' | 'log' | 'season' | 'finding'>> = {},
) {
  const garden: Garden = { spaces, crops, climate: SEASON.climate };
  return gardenScreen({
    garden,
    season: open.season ?? SEASON,
    today: TODAY,
    clock: CLOCK,
    units: METRIC,
    openSpaceId: open.openSpaceId ?? null,
    atIndex: open.atIndex ?? false,
    // Nothing answered by default, so every job the season released is still
    // asking. What an answer takes off the list is held in `day/day.test.ts`,
    // which is where the stack itself is decided, and the block at the foot of
    // this file walks a whole day of it through this tab.
    log: open.log ?? [],
    finding: open.finding ?? '',
    trackWidth: REFERENCE_TRACK,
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

  it('states three facts on the line under a space name, and never what is in it', () => {
    // Four wrapped the app bar and pushed every row of the screen down with
    // them, so what is in the space came off this line on 20 August 2026 and
    // went into the body. `garden/copy.ts` is where the decision is written and
    // `ui/garden/space-view.test.tsx` is where the body is read.
    const screen = screenOf([planted('one')], CROPS);
    expect(screen.space?.meta).toBe('Outdoors · 7 h sun');
  });

  it('names a space by the kind it holds, where the body has room for it', () => {
    const space = planted('one');
    const screen = screenOf([space], CROPS);
    expect(screen.space?.containers).toBe(
      containersNamed(uniformContainerKind(space.containers), containerCount(space)),
    );
    expect(screen.space?.meta).not.toContain(screen.space?.containers);
  });

  it('counts what is in the space, and never the rows the block names it in', () => {
    // A container is one thing the gardener named and any number of pots, so a
    // lot of three grow bags is one naming row and three of this count. The
    // heading it is drawn in sits over those rows, which is what makes the
    // difference worth stating: it is the same string the index row and the
    // carousel card write, so all three agree about how much is in the bed.
    const space = gardenSpaceOf({
      id: 'one',
      containers: [
        { id: 'bed', kind: 'raised_bed' },
        { id: 'bags', kind: 'grow_bag', quantity: 3 },
      ],
    });
    const screen = screenOf([space], CROPS);
    expect(screen.space?.containers).toBe(containersNamed(null, 4));
    expect(screen.space?.names).toHaveLength(space.containers.length + 1);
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

  it.each([0, 1, 2, 3, 4, 5, 11, 12, 13, 40])(
    'always opens on a shape that carries the way in to adding a space, at %i spaces',
    (count) => {
      // The defect this guards is what a garden of four spaces did until 22
      // August 2026: the carousel row is replaced by the index at four, the add
      // card lived in that row and nowhere else, and the garden froze at
      // whatever size it had reached. The two shapes each carry their own way
      // in, so what has to hold here is that the tab always draws one of them.
      // Which control each shape carries is proved where it is drawn, in
      // `ui/garden/space-carousel.test.tsx` and `ui/garden/space-index.test.tsx`.
      const spaces = Array.from({ length: count }, (_, at) => planted(`space-${String(at)}`));
      const screen = screenOf(spaces, CROPS);
      expect(screen.carousel !== null || screen.index !== null).toBe(true);
    },
  );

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

  it('folds the roll call where the picture has become a shortlist, and keeps it', () => {
    // The captain's decision of 18 August 2026 dropped the chip row on this rung
    // and the ruling of 25 August 2026 folds it instead. The first decision is
    // about how much of the screen the open row spends; dropping it spent the
    // gardener's reach to buy that, because the counted field is opened from a
    // chip and from nowhere else.
    const FIRST_COUNT_SHORTLISTED = 13;
    const screen = screenOf([crowded(FIRST_COUNT_SHORTLISTED)], CROPS);

    expect(screen.space?.shortlist).not.toBeNull();
    expect(screen.space?.folded).toBe(true);
    expect(screen.space?.groups.map((group) => group.plantingId)).toStrictEqual([
      'allotment-planting',
    ]);
    expect(screen.space?.foldedHeading).not.toBeNull();
    expect(screen.space?.foldedSentence).not.toBeNull();
  });

  it('leaves the roll call open on every rung whose picture is the whole space', () => {
    const LAST_COUNT_DRAWN_WHOLE = 12;
    const screen = screenOf([crowded(LAST_COUNT_DRAWN_WHOLE)], CROPS);

    expect(screen.space?.folded).toBe(false);
    expect(screen.space?.foldedHeading).toBeNull();
  });

  it('reaches every group in a space of forty containers', () => {
    // The acceptance the ruling of 25 August 2026 is held to: changing a plant
    // count is reachable in a space of forty. Reachable means the chip is on the
    // screen, because the chip is the one way to the counted field.
    const FORTY_CONTAINERS = 40;
    const screen = screenOf([crowded(FORTY_CONTAINERS)], CROPS);

    expect(screen.space?.groups.map((group) => group.plantingId)).toStrictEqual([
      'allotment-planting',
    ]);
  });

  it('names every container the picture ran out of room for', () => {
    // Twelve beds of a dozen plants each is the last count the scaled rung
    // covers and it no longer fits at a size a gardener can read, which
    // `plot.test.ts` measures from both sides. `notDrawn` counted what the box
    // dropped and nothing named them, so those beds were on no surface at all.
    const BEDS_THE_BOX_CANNOT_HOLD = 12;
    const PLANTS_EACH = 12;
    const screen = screenOf([packed(BEDS_THE_BOX_CANNOT_HOLD, PLANTS_EACH)], CROPS);
    const space = screen.space;
    if (space === null) throw new Error('The tab drew no space.');

    expect(space.scene.notDrawn).toBeGreaterThan(0);
    expect(space.crowded.length).toBeGreaterThan(0);
    expect(space.crowdedHeading).not.toBeNull();
    // Nothing is named twice: the quiet panel and this one are two reasons a
    // container is not in the picture and one container has one of them.
    const quiet = new Set(space.quiet.map((container) => container.containerId));
    expect(space.crowded.every((container) => !quiet.has(container.containerId))).toBe(true);
  });

  it('accounts for every container in a space of forty, drawn or named', () => {
    // The acceptance the ruling of 25 August 2026 states in full: a garden of
    // forty containers draws every container it holds, or draws a stated,
    // openable summary of what it set aside. Between the picture, the panel of
    // quiet containers and the panel of the ones it could not fit, every
    // container the gardener has is on the screen exactly once.
    const FORTY_CONTAINERS = 40;
    const PLANTS_EACH = 12;
    const space = screenOf([packed(FORTY_CONTAINERS, PLANTS_EACH)], CROPS).space;
    if (space === null) throw new Error('The tab drew no space.');

    const drawn = new Set(space.scene.containers.map((one) => one.containerId));
    const named = [
      ...drawn,
      ...space.quiet.map((one) => one.containerId),
      ...space.crowded.map((one) => one.containerId),
    ];

    expect(new Set(named).size).toBe(FORTY_CONTAINERS);
    expect(named).toHaveLength(FORTY_CONTAINERS);
  });

  it('says nothing about a crowded picture where the box held everything', () => {
    const screen = screenOf([SEEDED_SPACE], SEEDED_CROPS);
    expect(screen.space?.scene.notDrawn).toBe(0);
    expect(screen.space?.crowded).toStrictEqual([]);
    expect(screen.space?.crowdedHeading).toBeNull();
  });

  it('says when a chosen crop will be sown, from what the day held back', () => {
    // The chip over it reads `Radish to plant`, which is a promise with no date
    // in it. The two dates come off the wire rather than off a second reading of
    // the sowing rule here. See `sowing-opens.ts`.
    const screen = screenOf([planted('one')], CROPS, {
      season: seasonHolding([
        {
          planting_id: 'one-planting',
          reason: { kind: 'sowing_opens', opens_on: '2027-04-20', last_sowing_on: '2027-08-15' },
        },
      ]),
    });

    expect(screen.space?.waiting).toStrictEqual([
      {
        cropSlug: 'radish',
        cropName: 'Radish',
        sentence: 'I will not sow it until 20 April, and I will take no sowing after 15 August.',
      },
    ]);
  });

  it('folds the waiting line with the chips where the picture is a shortlist', () => {
    // The same rung that folds the roll call folds this with it: every sentence
    // in it is about a chip in the row above, so the two are one block.
    const FIRST_COUNT_SHORTLISTED = 13;
    const screen = screenOf([crowded(FIRST_COUNT_SHORTLISTED)], CROPS, {
      season: seasonHolding([
        {
          planting_id: 'allotment-planting',
          reason: { kind: 'sowing_opens', opens_on: '2027-04-20', last_sowing_on: '2027-08-15' },
        },
      ]),
    });

    expect(screen.space?.folded).toBe(true);
    expect(screen.space?.waiting).toHaveLength(1);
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

/**
 * The whole day, worked through, and then the tab beside it.
 *
 * The one behaviour the two tabs have to agree about: a job the day has finished
 * with must not still be lighting a bed up on the Garden tab. It is driven
 * through the real `dayScreen` rather than by answering the garden's own list,
 * because the gardener answers cards on the day and the fault was that the two
 * screens read the same log differently.
 */
describe('a day the gardener has worked through', () => {
  /** The rest of what the day's screen needs, none of which is under test here. */
  const QUIET_EDGES = {
    reachability: 'reachable',
    saveFailed: false,
    refusedJob: null,
    away: null,
  } as const;

  /** The day, as the Tasks screen states it. */
  function day(log: AnswerLog) {
    return dayScreen({
      season: SEASON,
      today: TODAY,
      clock: CLOCK,
      units: METRIC,
      log,
      ...QUIET_EDGES,
    });
  }

  /**
   * Pressing Done on every card the day hands over, one at a time.
   *
   * @returns The log, and how many cards were answered.
   */
  function workThroughTheDay(): { readonly log: AnswerLog; readonly answered: number } {
    let log: AnswerLog = [];
    let answered = 0;
    for (let stage = day(log).stage; stage.kind === 'working'; stage = day(log).stage) {
      log = [
        ...log,
        {
          answer: 'done',
          taskId: stage.task.id,
          effectiveOn: TODAY,
          answeredOn: TODAY,
          occurredAt: `${TODAY}T12:00:00.000Z`,
          source: 'just-now',
        },
      ];
      answered += 1;
    }
    return { log, answered };
  }

  it('leaves no bed on the Garden tab ringed as asking', () => {
    const before = screenOf([SEEDED_SPACE], SEEDED_CROPS);
    // Stated as a requirement rather than assumed: a seed that released nothing
    // into this space would make the assertion below true of nothing at all.
    expect(before.space?.tasks.length).toBeGreaterThan(0);
    expect(before.space?.scene.containers.some((container) => container.asking)).toBe(true);

    const { log, answered } = workThroughTheDay();
    expect(answered).toBe(before.space?.tasks.length);
    expect(day(log).stage.kind).toBe('finished');

    const after = screenOf([SEEDED_SPACE], SEEDED_CROPS, { log });
    expect(after.space?.tasks).toStrictEqual([]);
    expect(after.space?.needs.size).toBe(0);
    expect(after.space?.scene.containers.some((container) => container.asking)).toBe(false);
  });

  it('leaves the day itself counting every one of them as done', () => {
    const { log } = workThroughTheDay();
    const stage = day(log).stage;

    // The Tasks screen is unchanged: the day still holds the cards it was
    // answered on, and its own count is built from them.
    expect(stage).toStrictEqual({
      kind: 'finished',
      done: day(log).progress.length,
      heldBack: day(log).heldBack,
    });
    expect(day(log).progress.length).toBeGreaterThan(0);
  });
});

describe('a bed the gardener has rested', () => {
  /** The same planted bed, resting since the second of the month. */
  function rested(id: string): GardenSpace {
    return withResting(planted(id), '2027-04-02');
  }

  it('says so on its carousel card where the count would have been', () => {
    // `garden-paused-space.html`: a card has room for one line under the name,
    // and the count is the thing that gives way, because *Resting* is the more
    // useful of the two at that size.
    const screen = screenOf([rested('one'), planted('two')], CROPS);

    expect(screen.carousel?.[0]?.meta).toBe(RESTING);
    expect(screen.carousel?.[0]?.resting).toBe(true);
    expect(screen.carousel?.[1]?.resting).toBe(false);
  });

  it('opens on a band naming the day it went to rest, and the way back', () => {
    const screen = screenOf([rested('one'), planted('two')], CROPS, { openSpaceId: 'one' });

    expect(screen.space?.resting?.line).toContain('2 Apr');
    expect(screen.space?.resting?.control).toBe(START_PLANNING_AGAIN);
  });

  it('draws no band and no control on a bed still being tended', () => {
    const screen = screenOf([planted('one'), planted('two')], CROPS, { openSpaceId: 'one' });

    expect(screen.space?.resting).toBeNull();
  });
});

describe('finding one bed in a garden too big to read', () => {
  /** How many spaces the ruling of 25 August 2026 asks the tab to carry. */
  const FORTY_SPACES = 40;

  /** A garden of that many beds, each named for where it is. */
  function allotment(count: number): readonly GardenSpace[] {
    return Array.from({ length: count }, (_unused, at) => planted(`Bed ${String(at + 1)}`));
  }

  it('carries a field on the largest rung and none below it', () => {
    // The field is what `garden-scale.html` asks for at this count. Below it
    // every row is a screenful or two, and a field there would cost a press to
    // answer a question the gardener can already see.
    expect(screenOf(allotment(FORTY_SPACES), CROPS).search?.label).toBe(FIND_A_SPACE);
    expect(screenOf(allotment(4), CROPS).search).toBeNull();
  });

  it('finds one bed among forty, and still says the garden has forty', () => {
    const screen = screenOf(allotment(FORTY_SPACES), CROPS, { finding: 'bed 7' });
    const rows = [...screen.index!.asking, ...screen.index!.quiet, ...screen.index!.resting];

    expect(rows.map((row) => row.name)).toStrictEqual(['Bed 7']);
    // The bar over the rows states what the gardener has, and typing four
    // letters has not taken thirty-nine beds out of their garden.
    expect(screen.index?.spaces).toBe(FORTY_SPACES);
  });

  it('matches part of a name, in any case, and leaves the row order alone', () => {
    const screen = screenOf(allotment(FORTY_SPACES), CROPS, { finding: 'BED 1' });
    const rows = [...screen.index!.asking, ...screen.index!.quiet, ...screen.index!.resting];

    // Bed 1 and the teens, because it is the name that is matched and not a
    // number. Nothing is re-sorted: the groups are what the index publishes.
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.every((row) => row.name.toLowerCase().includes('bed 1'))).toBe(true);
  });

  it('draws every row while nothing is typed, and the published sentence with them', () => {
    const whole = screenOf(allotment(FORTY_SPACES), CROPS);
    const rows = [...whole.index!.asking, ...whole.index!.quiet, ...whole.index!.resting];

    expect(rows).toHaveLength(FORTY_SPACES);
    expect(whole.search?.typed).toBe('');
    expect(whole.search?.missingHeading).toBeNull();
  });

  it('says so where nothing answers, and takes nothing out of the garden', () => {
    const screen = screenOf(allotment(FORTY_SPACES), CROPS, { finding: 'greenhouse' });

    expect(screen.index?.asking).toHaveLength(0);
    expect(screen.index?.quiet).toHaveLength(0);
    expect(screen.search?.missingHeading).toBe(NOTHING_BY_THAT_NAME);
    // No count of none under no rows: the two lines above already say it.
    expect(screen.index?.summary).toBeNull();
    expect(screen.index?.spaces).toBe(FORTY_SPACES);
  });

  it('opens the bed it found, which is the whole point of finding it', () => {
    const screen = screenOf(allotment(FORTY_SPACES), CROPS, {
      finding: 'bed 33',
      openSpaceId: 'Bed 33',
    });

    expect(screen.space?.name).toBe('Bed 33');
    // The field belongs to the index, so an open space carries none of it.
    expect(screen.search).toBeNull();
  });
});
