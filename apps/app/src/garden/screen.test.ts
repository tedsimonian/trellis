import type { CropRecord } from '@trellis/crop-schema/pure';
import { defaultUnitPreferences, withResting, type GardenSpace } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { dayScreen } from '../day/state';
import { REFERENCE_TRACK } from '../layout/widths.test-helper';
import type { AnswerLog } from '../record/answers';
import {
  FIND_A_SPACE,
  LETS_GO_TO_SETUP,
  NOTHING_BY_THAT_NAME,
  START_PLANNING_AGAIN,
  STILL_TO_SET_UP,
} from './copy';
import type { Garden } from './garden';
import { SEEDED_CROPS, SEEDED_SPACE, cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import { gardenScreen, type GardenInput } from './screen';

/**
 * The whole tab, as a value.
 *
 * The ladder is the behaviour worth testing here, and none of it is drawn: which
 * shape the tab takes is a count, and a count is what a rendering test proves
 * worst and a value test proves exactly.
 *
 * The drawn scene went on 3 September 2026 and every case that described one
 * went with it. What is left is what the captain's playtest of that day asked
 * the tab to be: a space that says what it is, lists the plants in it, and
 * carries the two ways on.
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
 * A space of a given size, with one crop growing in each of its containers.
 *
 * The container count is what moves the space up the ladder, and a planting in
 * each of them is what gives the list a row per container to state: what a row
 * says is a group, and how many containers there are is the separate question
 * the heading over them answers.
 *
 * @param containers - How many containers the space holds.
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
  open: Partial<Pick<GardenInput, 'openSpaceId' | 'atIndex' | 'log' | 'finding'>> = {},
) {
  const garden: Garden = { spaces, crops, climate: SEASON.climate };
  return gardenScreen({
    garden,
    season: SEASON,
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
  it('takes a garden of one straight to its space, and still lets it step up', () => {
    const screen = screenOf([planted('one')], CROPS);
    expect(screen.rung).toBe('single');
    expect(screen.index).toBeNull();
    expect(screen.space?.name).toBe('one');

    // The overview is the one way in to adding a space since the captain's
    // playtest of 11 September 2026, so a garden of one that could not reach it
    // would be a garden that can never grow. It is landed on rather than opened
    // on, which is what keeps nobody looking at a list of one.
    const up = screenOf([planted('one')], CROPS, { atIndex: true });
    expect(up.space).toBeNull();
    expect(up.index?.quiet).toHaveLength(1);
  });

  it('opens on the overview from two spaces, rather than on one of them', () => {
    // The captain's playtest of 11 September 2026. Two spaces used to open on
    // the first of them with a switcher row underneath; they open on a card per
    // space now, and the space behind draws no add row, because the overview
    // carries the card that adds one.
    const screen = screenOf([planted('one'), planted('two')], CROPS);
    expect(screen.rung).toBe('index');
    expect(screen.space).toBeNull();
    expect(screen.index?.quiet).toHaveLength(2);
  });

  it('states three facts on the line under a space name, and never what is in it', () => {
    // Four wrapped the app bar and pushed every row of the screen down with
    // them, so what is in the space came off this line on 20 August 2026 and
    // went into the body. `garden/copy.ts` is where the decision is written and
    // `ui/garden/space-view.test.tsx` is where the body is read.
    const screen = screenOf([planted('one')], CROPS);
    expect(screen.space?.meta).toBe('Outdoors · 6 h sun');
  });

  it('says nothing about what the bed holds, whatever is standing in it', () => {
    // What is in the bed left this surface on 11 September 2026 with the block
    // of answers at its foot: "Remove the 'This space', and put all of those
    // options into a settings view". It is the `Containers` row one press behind
    // the gear now, and each plant card names the container it stands in, so the
    // space says what is growing and the settings say what it is growing in.
    const space = gardenSpaceOf({
      id: 'one',
      containers: [
        { id: 'bed', kind: 'raised_bed' },
        { id: 'bags', kind: 'grow_bag', quantity: 3 },
      ],
    });
    const screen = screenOf([space], CROPS);
    expect(screen.space?.meta).not.toContain('grow bag');
    expect(screen.space?.meta).not.toContain('4');
  });

  it('names the bed itself once, and never one thing standing in it', () => {
    // The pencil beside the title is the one door onto a name here. The space
    // carried a block of naming rows at its foot, one per container as well as
    // the bed's own, until 3 September 2026; the bed's row outlived them and
    // went on 11 September 2026, when the captain asked for the title itself to
    // carry the control.
    const space = gardenSpaceOf({
      id: 'one',
      containers: [
        { id: 'bed', kind: 'raised_bed' },
        { id: 'bags', kind: 'grow_bag', quantity: 3 },
      ],
    });
    const screen = screenOf([space], CROPS);
    expect(screen.space?.nameRow.target).toStrictEqual({ thing: 'space', spaceId: 'one' });
  });

  it('opens on the overview at four spaces too, which is the same rung', () => {
    const spaces = ['a', 'b', 'c', 'd'].map(planted);
    const screen = screenOf(spaces, CROPS);
    expect(screen.rung).toBe('index');
    expect(screen.space).toBeNull();
    expect(screen.index?.quiet).toHaveLength(4);
  });

  it.each([0, 1, 2, 3, 4, 5, 11, 12, 13, 40])(
    'always reaches the shape that carries the way in to adding a space, at %i spaces',
    (count) => {
      // The defect this guards is what a garden of four spaces did until 22
      // August 2026: the switcher row was replaced by the index at four, the add
      // card lived in that row and nowhere else, and the garden froze at
      // whatever size it had reached. The overview is the one way in since the
      // captain's playtest of 11 September 2026, so what has to hold at every
      // count is that it can be reached: the tab either opens on it, or opens on
      // a space whose bar steps up to it. The card itself is proved where it is
      // drawn, in `ui/garden/space-index.test.tsx`.
      const spaces = Array.from({ length: count }, (_, at) => planted(`space-${String(at)}`));
      const opened = screenOf(spaces, CROPS);
      const steppedUp = screenOf(spaces, CROPS, { atIndex: true });
      expect(opened.index !== null || steppedUp.index !== null).toBe(true);
    },
  );

  it('opens one space from the overview, and steps back up to it again', () => {
    const spaces = ['a', 'b', 'c', 'd'].map(planted);
    const opened = screenOf(spaces, CROPS, { openSpaceId: 'c' });
    expect(opened.space?.name).toBe('c');
    expect(opened.index).toBeNull();

    const back = screenOf(spaces, CROPS, { openSpaceId: 'c', atIndex: true });
    expect(back.space).toBeNull();
    expect(back.index).not.toBeNull();
  });

  it('says a space the gardener has chosen nothing for is empty', () => {
    const bare = gardenSpaceOf({ id: 'bare', containers: [{ id: 'bed' }] });
    const screen = screenOf([bare], CROPS);
    expect(screen.space?.empty).toBe(true);
  });

  it('says a plant is asking only in the space being looked at', () => {
    const spaces = [SEEDED_SPACE, planted('other')];
    // Both spaces are named, because a garden of two opens on the overview from
    // 11 September 2026 and a space is only drawn once one of its cards is
    // opened.
    const seeded = screenOf(spaces, SEEDED_CROPS, { openSpaceId: SEEDED_SPACE.id });
    const other = screenOf(spaces, SEEDED_CROPS, { openSpaceId: 'other' });

    // Stated as a requirement rather than assumed: a seed that released nothing
    // into this space would make the assertion beside it true of nothing at all.
    expect(seeded.space?.plants.some((row) => row.need !== null)).toBe(true);
    expect(other.space?.plants.every((row) => row.need === null)).toBe(true);
  });

  it('carries one control to set the space up, saying under it that it is unfinished', () => {
    // The captain settled it on 3 September 2026: one simple control that says
    // let us go to setup, rather than a list of everything outstanding. So the
    // space says setting up is unfinished and the screen behind the control says
    // what each thing is. `setup.ts` is the one reading behind both, so the two
    // can never disagree. Nothing has been said about owning any of it, and
    // unknown is not fine.
    const screen = screenOf([SEEDED_SPACE], SEEDED_CROPS);

    expect(screen.space?.setup?.label).toBe(LETS_GO_TO_SETUP);
    expect(screen.space?.setup?.caption).toBe(STILL_TO_SET_UP);
  });

  it('carries no such control on a bed with nothing planted in it', () => {
    // A control that opens a screen with nothing on it is a control that does
    // not behave, which is the rule a mark promising a destination already
    // keeps.
    const bare = gardenSpaceOf({ id: 'bare', containers: [{ id: 'bed' }] });
    expect(screenOf([bare], CROPS).space?.setup).toBeNull();
  });

  it('lists every plant in a bed of forty containers, and shortens nothing', () => {
    // The acceptance the ruling of 25 August 2026 is held to, said about a list
    // rather than about a picture: every plant in a bed of forty is on the
    // screen, because a plant is what a tap acts on and a capped list would
    // leave one unreachable while its neighbour kept a way in. The fold the chip
    // row needed went with the chips, because a row is one line.
    const FORTY_CONTAINERS = 40;
    const PLANTS_EACH = 12;
    const space = screenOf([packed(FORTY_CONTAINERS, PLANTS_EACH)], CROPS).space;
    if (space === null) throw new Error('The tab drew no space.');

    expect(space.plants).toHaveLength(FORTY_CONTAINERS);
    // Every row says which of the forty its plant stands in, because the bed
    // holds more than one thing to plant in.
    expect(space.plants.every((row) => row.where !== null)).toBe(true);
  });

  it('leaves that off a row in a bed with one thing to plant in', () => {
    // The bed is the container there, so naming it under every row would repeat
    // the screen's own heading once per plant. `containerNameUnder` is the one
    // place that is decided.
    const screen = screenOf([planted('one')], CROPS);
    expect(screen.space?.plants.map((row) => row.where)).toStrictEqual([null]);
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

  it('states a row per crop, saying each one is still to plant', () => {
    const screen = screenOf([chosen(['radish', 'basil'])], TWO_CROPS);

    expect(screen.space?.plants.map((row) => row.label)).toStrictEqual([
      'Radish to plant',
      'Basil to plant',
    ]);
  });

  it('offers one control to set the bed up, rather than a card for every crop', () => {
    // The half that was already right was the cards; what was wrong was where
    // they were. They are a screen now, and this is what says so.
    const screen = screenOf([chosen(['radish', 'basil'])], TWO_CROPS);

    expect(screen.space?.setup).toStrictEqual({
      label: LETS_GO_TO_SETUP,
      caption: STILL_TO_SET_UP,
    });
  });

  it('states both plants once one of them is sown', () => {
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
    const screen = screenOf([space, planted('other')], TWO_CROPS, { openSpaceId: space.id });

    expect(screen.space?.empty).toBe(false);
    expect(screen.space?.plants.map((row) => row.plantingId)).toStrictEqual(['sown', 'waiting']);
  });
});

/**
 * The whole day, worked through, and then the tab beside it.
 *
 * The one behaviour the two tabs have to agree about: a job the day has finished
 * with must not still be marking a plant as asking on the Garden tab. It is
 * driven through the real `dayScreen` rather than by answering the garden's own
 * list, because the gardener answers cards on the day and the fault was that the
 * two screens read the same log differently.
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

  it('leaves no plant on the Garden tab still asking', () => {
    const before = screenOf([SEEDED_SPACE], SEEDED_CROPS);
    // Stated as a requirement rather than assumed: a seed that released nothing
    // into this space would make the assertion below true of nothing at all.
    expect(before.space?.plants.some((row) => row.need !== null)).toBe(true);

    const { log, answered } = workThroughTheDay();
    expect(answered).toBeGreaterThan(0);
    expect(day(log).stage.kind).toBe('finished');

    const after = screenOf([SEEDED_SPACE], SEEDED_CROPS, { log });
    expect(after.space?.plants.every((row) => row.need === null)).toBe(true);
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

  it('gives it a group of its own on the overview, and leaves the bed beside it', () => {
    // `garden-paused-space.html` is emphatic that a resting bed is never greyed,
    // emptied or drawn faintly, so the card is marked and nothing is dimmed. It
    // was a card in the switcher row until 11 September 2026 and is a card in
    // the overview's own resting group now, which is where that group has put a
    // rested bed since the overview existed.
    const screen = screenOf([rested('one'), planted('two')], CROPS);

    expect(screen.index?.resting.map((row) => row.name)).toStrictEqual(['one']);
    expect(screen.index?.quiet.map((row) => row.name)).toStrictEqual(['two']);
    expect(screen.index?.resting[0]?.resting).toBe(true);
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
