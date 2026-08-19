import { describe, expect, it } from 'vitest';

import { lastUsableDate, type Task } from '@trellis/domain';

import { shortWeekdayName } from '../day/calendar';
import { FROST_WORD } from '../day/copy';
import { FROST_LOW_C, taskOf } from '../day/season.test-helper';
import { whenByWeekday } from '../season/copy';
import { PRESSURE_ORDER, needOf, needsByContainer, quietContainers, type Need } from './attention';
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

/**
 * One job of each pressure a generator can write, all at `AT`.
 *
 * Five, which is every rung of the ladder. `rest` became reachable when the six
 * statuses landed: a question about a missed job is a gap in the record rather
 * than work, so it takes the quietest hue in the set.
 */
const JOB: Readonly<Record<'cold' | 'late' | 'due' | 'growth' | 'rest', Task>> = {
  // Tonight's frost, which is the weather nobody can undo.
  cold: taskOf({ id: 'cold', from: '2027-04-15', to: '2027-04-18', frostLowC: FROST_LOW_C }),
  // A window that closed yesterday and is still open.
  late: taskOf({ id: 'late', from: '2027-04-10', to: '2027-04-14' }),
  // Seven eighths of its window spent, which is past the three quarters that closes it.
  due: taskOf({ id: 'due', from: '2027-04-11', to: '2027-04-16' }),
  // Growing work, in a comfortable window.
  growth: taskOf({ id: 'growth', from: '2027-04-15', to: '2027-04-25' }),
  // A question about a job nobody heard about, which asks and does not chase.
  rest: taskOf({ id: 'rest', from: '2027-04-15', to: '2027-04-18', asksAbout: 'growth' }),
};

describe('the pressure ladder', () => {
  const space = gardenSpaceOf({
    id: 'space',
    containers: [{ id: 'bed' }],
    plantings: [{ id: 'in-bed', container: 'bed', crop: 'radish' }],
  });

  /** Those jobs, all in the one container the space holds. */
  function inTheBed(jobs: readonly Task[]): readonly Task[] {
    return jobs.map((job) => ({ ...job, planting_id: 'in-bed' }));
  }

  /** What the ring on that container says, given the jobs open in it. */
  function ring(jobs: readonly Task[]): Need | undefined {
    return needsByContainer(space, inTheBed(jobs), AT).get('bed');
  }

  it('says frost on a container that is late as well, because a frost cannot be undone', () => {
    // Late handed in first, so the word can only come from the ladder.
    const need = ring([JOB.late, JOB.cold]);
    expect(need?.word).toBe(FROST_WORD);
    expect(need?.role).toBe('cold');
  });

  it('shows the top of the ladder whatever a container is under', () => {
    // Handed over least pressing first every time, so what comes back is the
    // ladder's answer and never the order the jobs arrived in. Taking the top one
    // away lets the next through, which holds the whole order and not one pair.
    expect(ring([JOB.rest, JOB.growth, JOB.due, JOB.late, JOB.cold])?.role).toBe('cold');
    expect(ring([JOB.rest, JOB.growth, JOB.due, JOB.late])?.role).toBe('late');
    expect(ring([JOB.rest, JOB.growth, JOB.due])?.role).toBe('due');
    expect(ring([JOB.rest, JOB.growth])?.role).toBe('growth');
    expect(ring([JOB.rest])?.role).toBe('rest');
  });

  it('states that order once, where both garden surfaces read it', () => {
    // The list itself, so the four walked above and the pair the captain settled
    // cannot be re-ordered here without this failing as well.
    expect(PRESSURE_ORDER).toStrictEqual(['cold', 'late', 'due', 'growth', 'rest']);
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
