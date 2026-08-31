import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import { FROST_WORD } from '../day/copy';
import { FROST_LOW_C, taskOf, type CandidateSpec } from '../day/season.test-helper';
import { containerWidth } from '../layout/width';
import { FLOOR, REFERENCE_TRACK, UNFOLDED_PORTRAIT } from '../layout/widths.test-helper';
import { cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import { drawnTextWidth } from '../layout/text-advance';
import { gardenIndex, INDEX_PILL_PADDING_X, INDEX_THUMBNAIL_WIDTH } from './rows';

/** Enough curated crops to give a big space more names than a row will spell out. */
const MANY_CROPS = cropsOf([
  cropOf('radish', 'Radish', 'root'),
  cropOf('basil', 'Basil', 'herb'),
  cropOf('kale', 'Kale', 'brassica'),
  cropOf('lettuce', 'Lettuce', 'rosette'),
  cropOf('cabbage', 'Cabbage', 'brassica'),
  cropOf('cherry-tomato', 'Cherry tomato', 'vine'),
]);

/**
 * The garden index, which is sorted by what needs you and never alphabetically.
 *
 * A garden is not a filing system, and the order a gardener wants is the order
 * they should walk it in.
 */

/** The instant every assertion below is made at. */
const AT = new Date('2027-04-15T09:00:00.000Z');

const CROPS = cropsOf([cropOf('radish', 'Radish', 'root')]);

/** A season with nothing scheduled beyond today, which most tests here want. */
const NOTHING_AHEAD = new Map<string, string>();

/** One space and the single job open in it, which is what puts it in the asking group. */
function askingSpace(id: string, name: string, job: Omit<CandidateSpec, 'id' | 'planting'>) {
  return {
    space: spaceWith(id, name),
    tasks: [taskOf({ ...job, id: `${id}-job`, planting: `${id}-planting` })],
  };
}

/**
 * A space past the rung where its own screen stops drawing every container.
 *
 * Beds with one pot among them, so it is the mixture the card's own allotment is
 * and takes the category word rather than a kind.
 */
function bigSpace(containers: number) {
  return gardenSpaceOf({
    id: 'allotment',
    name: 'Allotment',
    containers: Array.from({ length: containers }, (_unused, index) => ({
      id: `bed-${String(index)}`,
      kind: index === 0 ? ('pot' as const) : ('raised_bed' as const),
    })),
    plantings: Array.from({ length: containers }, (_unused, index) => ({
      id: `planting-${String(index)}`,
      container: `bed-${String(index)}`,
      crop: 'radish',
    })),
  });
}

/** One space, with one planting in it so a job has somewhere to belong. */
function spaceWith(id: string, name: string) {
  return gardenSpaceOf({
    id,
    name,
    containers: [{ id: `${id}-bed` }],
    plantings: [{ id: `${id}-planting`, container: `${id}-bed`, crop: 'radish' }],
  });
}

describe('gardenIndex', () => {
  it('groups spaces into what wants something and what is growing quietly', () => {
    const asking = spaceWith('asking', 'The greenhouse');
    const quiet = spaceWith('quiet', 'Back yard');
    const index = gardenIndex(
      [
        { space: quiet, tasks: [] },
        {
          space: asking,
          tasks: [
            taskOf({
              id: 'job',
              from: '2027-04-15',
              to: '2027-04-18',
              planting: 'asking-planting',
            }),
          ],
        },
      ],
      CROPS,
      AT,
      NOTHING_AHEAD,
      REFERENCE_TRACK,
    );
    expect(index.asking.map((row) => row.name)).toStrictEqual(['The greenhouse']);
    expect(index.quiet.map((row) => row.name)).toStrictEqual(['Back yard']);
  });

  it('walks the asking group by pressure rather than by name', () => {
    const first = spaceWith('a-late', 'Aardvark bed');
    const second = spaceWith('z-soon', 'Zebra bed');
    const index = gardenIndex(
      [
        {
          space: first,
          tasks: [
            taskOf({ id: '1', from: '2027-04-15', to: '2027-04-25', planting: 'a-late-planting' }),
          ],
        },
        {
          space: second,
          tasks: [
            taskOf({ id: '2', from: '2027-04-01', to: '2027-04-10', planting: 'z-soon-planting' }),
          ],
        },
      ],
      CROPS,
      AT,
      NOTHING_AHEAD,
      REFERENCE_TRACK,
    );
    // The overdue one walks first, whatever it is called.
    expect(index.asking[0]?.name).toBe('Zebra bed');
  });

  it('walks the asking group down the whole ladder, frost first', () => {
    // One space under each pressure a generator can write, handed over least
    // pressing first, so the order that comes back is the ladder's and never the
    // order the garden was built in. Frost stands above late by the captain's
    // decision of 18 August 2026: the frost night passes whether the row is read
    // or not, and yesterday's window is still there to be worked this evening.
    const index = gardenIndex(
      [
        askingSpace('rest', 'Nothing written down', {
          from: '2027-04-15',
          to: '2027-04-18',
          asksAbout: 'growth-job',
        }),
        askingSpace('growth', 'Growing quietly enough', { from: '2027-04-15', to: '2027-04-25' }),
        askingSpace('due', 'Window closing', { from: '2027-04-11', to: '2027-04-16' }),
        askingSpace('late', 'Still open', { from: '2027-04-10', to: '2027-04-14' }),
        askingSpace('cold', 'Frost tonight', {
          from: '2027-04-15',
          to: '2027-04-18',
          frostLowC: FROST_LOW_C,
        }),
      ],
      CROPS,
      AT,
      NOTHING_AHEAD,
      REFERENCE_TRACK,
    );
    expect(index.asking.map((row) => row.need?.role)).toStrictEqual([
      'cold',
      'late',
      'due',
      'growth',
      'rest',
    ]);
    expect(index.asking[0]?.need?.word).toBe(FROST_WORD);
  });

  it('walks the quiet group by when it will next want something, undated last', () => {
    const dated = spaceWith('dated', 'Dated');
    const undated = spaceWith('undated', 'Undated');
    // Read from the season ahead, not from today: a space with nothing open
    // today is exactly the one with no task to take a date off.
    const ahead = new Map([['dated', '2027-05-01']]);
    const index = gardenIndex(
      [
        { space: undated, tasks: [] },
        { space: dated, tasks: [] },
      ],
      CROPS,
      AT,
      ahead,
      REFERENCE_TRACK,
    );
    expect(index.quiet.map((row) => row.name)).toStrictEqual(['Dated', 'Undated']);
    // The day and its short month, never the window bar's weekday: a quiet row
    // reaches as far ahead as the season does.
    expect(index.quiet[0]?.next).toMatch(/^Next \d{1,2} [A-Z][a-z]{2}$/u);
  });

  it('names a space by the kind of container it holds, not by the category word', () => {
    const index = gardenIndex(
      [{ space: spaceWith('one', 'One'), tasks: [] }],
      CROPS,
      AT,
      NOTHING_AHEAD,
      REFERENCE_TRACK,
    );
    expect(index.quiet[0]?.meta).toBe('1 bed · radish');
  });

  it('falls back to the category word where the kinds are mixed', () => {
    const space = gardenSpaceOf({
      id: 'allotment',
      containers: [
        { id: 'bed', kind: 'raised_bed' },
        { id: 'pot', kind: 'pot' },
      ],
      plantings: [{ id: 'planting', container: 'bed', crop: 'radish' }],
    });
    const index = gardenIndex([{ space, tasks: [] }], CROPS, AT, NOTHING_AHEAD, REFERENCE_TRACK);
    expect(index.quiet[0]?.meta).toBe('2 containers · radish');
  });

  it('never counts open ground, which has no units to count', () => {
    const space = gardenSpaceOf({
      id: 'border',
      containers: [{ id: 'border-ground', kind: 'ground' }],
      plantings: [{ id: 'planting', container: 'border-ground', crop: 'radish' }],
    });
    const index = gardenIndex([{ space, tasks: [] }], CROPS, AT, NOTHING_AHEAD, REFERENCE_TRACK);
    expect(index.quiet[0]?.meta).toBe('Open ground · radish');
  });

  it('draws every row, because a space is a place and a place has a shape', () => {
    const space = gardenSpaceOf({
      id: 'two-beds',
      containers: [{ id: 'bed-one' }, { id: 'bed-two' }],
      plantings: [{ id: 'planting', container: 'bed-one', crop: 'radish' }],
    });
    const row = gardenIndex([{ space, tasks: [] }], CROPS, AT, NOTHING_AHEAD, REFERENCE_TRACK)
      .quiet[0];
    expect(row?.scene.containers.map((container) => container.containerId)).toStrictEqual([
      'bed-one',
      'bed-two',
    ]);
    // What is growing in it is drawn with it, which is what every row thumbnail
    // on `garden-scale.html` carries: a place drawn empty says the place is
    // empty. No ring, though, because the word on the right of the row already
    // says what the space wants.
    expect(row?.scene.containers.flatMap((container) => container.glyphs).length).toBeGreaterThan(
      0,
    );
    expect(row?.scene.containers.some((container) => container.asking)).toBe(false);
  });

  it('counts the plantings once there are more of them than the row will name', () => {
    // `garden-scale.html` names up to three and counts beyond that: its longest
    // named tail is `2 beds · lettuce, radish, carrots`, and the one row holding
    // more reads `Open ground · 9 plantings`.
    const space = gardenSpaceOf({
      id: 'border',
      containers: [{ id: 'border-ground', kind: 'ground' }],
      plantings: Array.from({ length: 4 }, (_unused, index) => ({
        id: `stretch-${String(index)}`,
        container: 'border-ground',
        crop: 'radish',
      })),
    });
    const index = gardenIndex([{ space, tasks: [] }], CROPS, AT, NOTHING_AHEAD, REFERENCE_TRACK);
    expect(index.quiet[0]?.meta).toBe('Open ground · 4 plantings');
  });

  it('still names them at the cap itself', () => {
    // Three short names, so the cap is the only thing under test here. What
    // happens when three names are too wide for the row is the block below.
    const space = gardenSpaceOf({
      id: 'beds',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'one', container: 'bed', crop: 'radish' },
        { id: 'two', container: 'bed', crop: 'basil' },
        { id: 'three', container: 'bed', crop: 'kale' },
      ],
    });
    const index = gardenIndex(
      [{ space, tasks: [] }],
      MANY_CROPS,
      AT,
      NOTHING_AHEAD,
      REFERENCE_TRACK,
    );
    expect(index.quiet[0]?.meta).toBe('1 bed · radish, basil, kale');
  });

  it('says how much of a space is asking once its own screen has stopped drawing all of it', () => {
    // Fourteen containers is past the rung where a space draws only what is
    // asking, and the card writes the same `14 containers · 3 asking` on this
    // row and on that space's own app bar.
    const space = bigSpace(14);
    const index = gardenIndex(
      [
        {
          space,
          tasks: [
            taskOf({ id: 'a', from: '2027-04-14', to: '2027-04-18', planting: 'planting-0' }),
            taskOf({ id: 'b', from: '2027-04-14', to: '2027-04-18', planting: 'planting-1' }),
            taskOf({ id: 'c', from: '2027-04-14', to: '2027-04-18', planting: 'planting-2' }),
          ],
        },
      ],
      CROPS,
      AT,
      NOTHING_AHEAD,
      REFERENCE_TRACK,
    );
    expect(index.asking[0]?.meta).toBe('14 containers · 3 asking');
  });

  it('counts the plantings instead where such a space is asking for nothing', () => {
    // A count on a space that is perfectly fine is the crowding this screen
    // exists to prevent, so `0 asking` is never written.
    const index = gardenIndex(
      [{ space: bigSpace(14), tasks: [] }],
      CROPS,
      AT,
      NOTHING_AHEAD,
      REFERENCE_TRACK,
    );
    expect(index.quiet[0]?.meta).toBe('14 containers · 14 plantings');
  });

  it('says nothing under the rows when nothing is asking', () => {
    const index = gardenIndex(
      [{ space: spaceWith('one', 'One'), tasks: [] }],
      CROPS,
      AT,
      NOTHING_AHEAD,
      REFERENCE_TRACK,
    );
    expect(index.summary).toBeNull();
  });
});

/**
 * A row that names three crops of which one is two words, which is the shape
 * that overran.
 *
 * The seeded garden's own Back beds: two raised beds and a pair of pots, with
 * lettuce, radish and a cherry tomato in them. It read `4 containers · lettuce,
 * radish, ch…` on the reference phone until 21 August 2026, because the row's
 * ladder had a rule about how many crops it would name and none about how wide
 * the row is.
 */
function backBeds() {
  return gardenSpaceOf({
    id: 'back-beds',
    name: 'Back beds',
    containers: [
      { id: 'bed-one' },
      { id: 'bed-two' },
      { id: 'porch-pots', kind: 'pot', quantity: 2 },
    ],
    plantings: [
      { id: 'bed-one-lettuce', container: 'bed-one', crop: 'lettuce' },
      { id: 'bed-two-radish', container: 'bed-two', crop: 'radish' },
      { id: 'porch-tomato', container: 'porch-pots', crop: 'cherry-tomato' },
    ],
  });
}

/** That space with one job on it that is already behind the gardener, so the row says `Late`. */
function backBedsLate() {
  return {
    space: backBeds(),
    tasks: [
      taskOf({
        id: 'back-beds-job',
        from: '2027-04-08',
        to: '2027-04-11',
        planting: 'bed-one-lettuce',
      }),
    ],
  };
}

describe('a row too narrow for every crop in it', () => {
  it('names what fits whole and counts the rest, rather than cutting a name in half', () => {
    const index = gardenIndex([backBedsLate()], MANY_CROPS, AT, NOTHING_AHEAD, REFERENCE_TRACK);
    expect(index.asking[0]?.meta).toBe('4 containers · lettuce and 2 more');
  });

  it('names every one of them once the window is wide enough to hold them', () => {
    const wide = containerWidth(UNFOLDED_PORTRAIT);
    const index = gardenIndex([backBedsLate()], MANY_CROPS, AT, NOTHING_AHEAD, wide);
    expect(index.asking[0]?.meta).toBe('4 containers · lettuce, radish, cherry tomato');
  });

  it('drops to the count the ladder already had where not even one name fits', () => {
    // The same space on the same phone, asking for nothing. A quiet row says
    // when it will next want something instead of carrying a status pill, and
    // `Nothing dated` is the widest thing that end of a row ever carries, so
    // this row has 18dp less to say itself in than the one above.
    const index = gardenIndex(
      [{ space: backBeds(), tasks: [] }],
      MANY_CROPS,
      AT,
      NOTHING_AHEAD,
      REFERENCE_TRACK,
    );
    expect(index.quiet[0]?.meta).toBe('4 containers · 3 plantings');
  });

  it('says what the containers are and stops, where even the count will not fit', () => {
    // The narrowest window the app supports. It is still a row rather than a
    // truncation, which is the whole of the rule.
    const index = gardenIndex(
      [{ space: backBeds(), tasks: [] }],
      MANY_CROPS,
      AT,
      NOTHING_AHEAD,
      containerWidth(FLOOR),
    );
    expect(index.quiet[0]?.meta).toBe('4 containers');
  });

  it('never truncates, so what it says is never wider than the row it says it on', () => {
    const index = gardenIndex([backBedsLate()], MANY_CROPS, AT, NOTHING_AHEAD, REFERENCE_TRACK);
    const line = index.asking[0]?.meta ?? '';
    // The row less the drawing, its two gaps and the status pill, which is what
    // `metaTrack` works out. Restated here rather than exported, because a test
    // that called the same function would prove only that it agrees with itself.
    const pill = drawnTextWidth('Late', 'label') + INDEX_PILL_PADDING_X * 2;
    const track = REFERENCE_TRACK - INDEX_THUMBNAIL_WIDTH - tokens.space.sm * 2 - pill;
    expect(drawnTextWidth(line, 'bodyMedium')).toBeLessThanOrEqual(track);
  });
});

/**
 * A bed the gardener has rested, on the index.
 *
 * `garden-paused-space.html` draws a third group, last, under a heading of its
 * own: "The index is sorted by what needs the gardener, and a resting bed needs
 * nothing, so it sits under everything that does. Its own group heading is what
 * stops it reading as the quietest of the quiet beds, which is a different thing
 * and is the group above it."
 */
describe('a bed at rest on the index', () => {
  /** The same bed, resting since the second of the month. */
  function restingSpace(id: string, name: string) {
    return { ...spaceWith(id, name), resting_since: '2027-04-02' };
  }

  it('is a group of its own rather than one of the quiet beds', () => {
    const index = gardenIndex(
      [
        { space: restingSpace('rested', 'Back beds'), tasks: [] },
        { space: spaceWith('quiet', 'Greenhouse'), tasks: [] },
      ],
      CROPS,
      AT,
      NOTHING_AHEAD,
      REFERENCE_TRACK,
    );
    expect(index.resting.map((row) => row.name)).toStrictEqual(['Back beds']);
    expect(index.quiet.map((row) => row.name)).toStrictEqual(['Greenhouse']);
  });

  it('says so where a quiet bed says when it will next want something', () => {
    const index = gardenIndex(
      [{ space: restingSpace('rested', 'Back beds'), tasks: [] }],
      CROPS,
      AT,
      new Map([['rested', '2027-04-20']]),
      REFERENCE_TRACK,
    );
    expect(index.resting[0]?.next).toBe('Resting');
    // And nothing else on the row claims a date, because the plan is not
    // running for this bed and a date would be a promise it has not made.
    expect(index.resting[0]?.nextDate).toBeNull();
  });

  /**
   * The rule the card states as "Nothing from a resting bed reaches" the day.
   *
   * A bed carrying an open job and then rested must not go on wearing a status
   * word, because the pill is the pressure ladder and a resting bed is off it.
   */
  it('wears no status word, even where a job was still open when it was rested', () => {
    const index = gardenIndex(
      [
        {
          space: restingSpace('rested', 'Back beds'),
          tasks: [
            taskOf({
              id: 'job',
              from: '2027-04-01',
              to: '2027-04-10',
              planting: 'rested-planting',
            }),
          ],
        },
      ],
      CROPS,
      AT,
      NOTHING_AHEAD,
      REFERENCE_TRACK,
    );
    expect(index.asking).toStrictEqual([]);
    expect(index.resting[0]?.need).toBeNull();
  });

  /**
   * The sentence under the rows counts what is asking and what is fine, and a
   * resting bed is neither: it is not asking for anything, and calling it fine
   * would be the product speaking for a bed it has stopped planning for.
   */
  it('is counted in neither half of the sentence under the rows', () => {
    const index = gardenIndex(
      [
        { space: restingSpace('rested', 'Back beds'), tasks: [] },
        { space: spaceWith('quiet', 'Greenhouse'), tasks: [] },
        {
          space: spaceWith('asking', 'Porch step'),
          tasks: [
            taskOf({
              id: 'job',
              from: '2027-04-15',
              to: '2027-04-18',
              planting: 'asking-planting',
            }),
          ],
        },
      ],
      CROPS,
      AT,
      NOTHING_AHEAD,
      REFERENCE_TRACK,
    );
    expect(index.summary).toContain('other one is fine');
  });
});
