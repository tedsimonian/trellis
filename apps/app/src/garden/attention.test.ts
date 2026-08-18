import { describe, expect, it } from 'vitest';

import { lastUsableDate } from '@trellis/domain';

import { shortWeekdayName } from '../day/calendar';
import { taskOf } from '../day/season.test-helper';
import { whenByWeekday } from '../season/copy';
import { needOf, needsByContainer, quietContainers } from './attention';
import { gardenSpaceOf } from './garden.test-helper';
import type { GlyphPlant } from './planting';

/**
 * What is asking for something, and in what words.
 *
 * There is no count on any row anywhere in this product. A number on the six
 * containers that are perfectly fine is precisely the crowding the ladder exists
 * to prevent, and kind and urgency are the same axis: the word already says
 * which kind of pressure the work is under.
 */

/** The instant every assertion below is made at. */
const AT = new Date('2027-04-15T09:00:00.000Z');

describe('needOf', () => {
  it('says late when a window has already closed, and never blames anybody', () => {
    const need = needOf(taskOf({ id: 'a', from: '2027-04-10', to: '2027-04-14' }), AT);
    expect(need.word).toBe('Late');
    expect(need.role).toBe('late');
  });

  it('lets the weather speak for itself where the weather is what is forcing it', () => {
    const need = needOf(
      taskOf({ id: 'b', from: '2027-04-15', to: '2027-04-18', weather: true }),
      AT,
    );
    expect(need.word).not.toBe('Late');
    expect(need.word.length).toBeGreaterThan(0);
  });

  it('names the day a window closes on, rather than counting the days left', () => {
    const need = needOf(taskOf({ id: 'c', from: '2027-04-15', to: '2027-04-18' }), AT);
    expect(need.word).toMatch(/^By /u);
  });

  it('names that day in the three-letter form the season sheet uses', () => {
    const task = taskOf({ id: 'd', from: '2027-04-15', to: '2027-04-18' });
    const need = needOf(task, AT);
    expect(need.word).toBe(whenByWeekday(shortWeekdayName(lastUsableDate(task))));
  });

  it('names the last day the job can be done on, not the day the window expires into', () => {
    // The window runs to midnight on Sunday the 18th, which leaves the whole of
    // Saturday the 17th and none of Sunday. The row said `By Sun` until
    // 2026-08-18, a day later than the card, the bar and the picker.
    const need = needOf(taskOf({ id: 'e', from: '2027-04-15', to: '2027-04-18' }), AT);
    expect(need.word).toBe('By Sat');
  });
});

describe('needsByContainer', () => {
  const space = gardenSpaceOf({
    id: 'space',
    containers: [{ id: 'bed' }, { id: 'pot', kind: 'pot' }],
    plantings: [
      { id: 'in-bed', container: 'bed', crop: 'radish' },
      { id: 'in-pot', container: 'pot', crop: 'radish' },
    ],
  });

  it('shows the one job under the most pressure, because a ring is one statement', () => {
    const needs = needsByContainer(
      space,
      [
        taskOf({ id: 'soon', from: '2027-04-15', to: '2027-04-20', planting: 'in-bed' }),
        taskOf({ id: 'late', from: '2027-04-10', to: '2027-04-14', planting: 'in-bed' }),
      ],
      AT,
    );
    expect(needs.get('bed')?.word).toBe('Late');
  });

  it('rings nothing for a job about the whole space rather than about a plant', () => {
    const task = {
      ...taskOf({ id: 'a', from: '2027-04-15', to: '2027-04-20' }),
      planting_id: null,
    };
    expect(needsByContainer(space, [task], AT).size).toBe(0);
  });
});

/** A garden with nothing growing in it, for the rows this block is about. */
const NO_PLANTS: ReadonlyMap<string, readonly GlyphPlant[]> = new Map();

describe('quietContainers', () => {
  it('lists what the drawing left out, soonest first and undated last', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'one' }, { id: 'two' }, { id: 'three' }],
      plantings: [
        { id: 'p-one', container: 'one', crop: 'radish' },
        { id: 'p-two', container: 'two', crop: 'radish' },
        { id: 'p-three', container: 'three', crop: 'radish' },
      ],
    });
    // What the season has ahead of today, which is where a quiet row's date
    // comes from: a container with nothing open today has no task to read one off.
    const ahead = new Map([
      ['p-one', '2027-05-01'],
      ['p-two', '2027-04-20'],
    ]);
    const quiet = quietContainers(space, new Set<string>(), ahead, NO_PLANTS);
    expect(quiet.map((container) => container.containerId)).toStrictEqual(['two', 'one', 'three']);
    expect(quiet.at(-1)?.next).toBeNull();
    // The day and its month, and not the word Next: the panel's own sentence
    // above the list has already said these are the next things each wants.
    expect(quiet[0]?.next).toBe('20 Apr');
  });

  it('leaves out the containers the drawing is already showing', () => {
    const space = gardenSpaceOf({ id: 'space', containers: [{ id: 'one' }, { id: 'two' }] });
    const quiet = quietContainers(space, new Set(['one']), new Map(), NO_PLANTS);
    expect(quiet.map((container) => container.containerId)).toStrictEqual(['two']);
  });
});
