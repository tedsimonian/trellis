import { describe, expect, it } from 'vitest';

import { taskOf } from '../day/season.test-helper';
import { cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import { gardenIndex } from './rows';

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
    );
    // The overdue one walks first, whatever it is called.
    expect(index.asking[0]?.name).toBe('Zebra bed');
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
    const index = gardenIndex([{ space, tasks: [] }], CROPS, AT, NOTHING_AHEAD);
    expect(index.quiet[0]?.meta).toBe('2 containers · radish');
  });

  it('never counts open ground, which has no units to count', () => {
    const space = gardenSpaceOf({
      id: 'border',
      containers: [{ id: 'border-ground', kind: 'ground' }],
      plantings: [{ id: 'planting', container: 'border-ground', crop: 'radish' }],
    });
    const index = gardenIndex([{ space, tasks: [] }], CROPS, AT, NOTHING_AHEAD);
    expect(index.quiet[0]?.meta).toBe('Open ground · radish');
  });

  it('draws every row, because a space is a place and a place has a shape', () => {
    const space = gardenSpaceOf({
      id: 'two-beds',
      containers: [{ id: 'bed-one' }, { id: 'bed-two' }],
      plantings: [{ id: 'planting', container: 'bed-one', crop: 'radish' }],
    });
    const row = gardenIndex([{ space, tasks: [] }], CROPS, AT, NOTHING_AHEAD).quiet[0];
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

  it('says nothing under the rows when nothing is asking', () => {
    const index = gardenIndex(
      [{ space: spaceWith('one', 'One'), tasks: [] }],
      CROPS,
      AT,
      NOTHING_AHEAD,
    );
    expect(index.summary).toBeNull();
  });
});
