import { describe, expect, it } from 'vitest';

import { describeMiss, parseControls, pickControl, type Control } from './controls.js';

/** A snapshot of the Tasks screen, cut down to the lines this rule reads. */
const TASKS_SNAPSHOT = `
uid=g4:3_0 RootWebArea "Tasks" url="http://127.0.0.1:19006/"
  uid=g4:5_2 button "The whole season"
  uid=g4:5_4 button "TODAY IS THE LAST DAY Water the basil The back raised bed needs about 3/4 in of water. WED 12"
  uid=g4:5_6 button "Done"
  uid=g4:3_11 button "GARDEN"
`;

/** Two controls of the same name, which is what an opened space offers. */
const SPACE_SNAPSHOT = `
  uid=g10:9_0 button "GARDEN"
  uid=g10:9_9 button "11 containers are fine"
  uid=g10:3_11 button "GARDEN"
`;

/**
 * @param names - The accessible names to offer.
 * @returns Them, as controls with a reference each.
 */
function offering(names: readonly string[]): readonly Control[] {
  return names.map((name, index) => ({ uid: `g1:${String(index)}`, name }));
}

describe('reading a snapshot', () => {
  it('takes every button and its reference, and nothing else', () => {
    expect(parseControls(TASKS_SNAPSHOT)).toStrictEqual([
      { uid: 'g4:5_2', name: 'The whole season' },
      {
        uid: 'g4:5_4',
        name: 'TODAY IS THE LAST DAY Water the basil The back raised bed needs about 3/4 in of water. WED 12',
      },
      { uid: 'g4:5_6', name: 'Done' },
      { uid: 'g4:3_11', name: 'GARDEN' },
    ]);
  });

  it('finds nothing in a snapshot with no buttons on it', () => {
    expect(parseControls('uid=g1:1_0 RootWebArea "Tasks"')).toStrictEqual([]);
  });
});

describe('the control a step names', () => {
  it('matches a whole name without case, because the system draws labels in capitals', () => {
    const match = pickControl(parseControls(TASKS_SNAPSHOT), 'Garden');

    expect(match).toStrictEqual({ kind: 'one', control: { uid: 'g4:3_11', name: 'GARDEN' } });
  });

  it('matches a row by its beginning, because a row reads out every line it has', () => {
    const match = pickControl(
      offering(['Allotment 14 containers · radish, basil FROST']),
      'Allotment',
    );

    expect(match.kind).toBe('one');
  });

  it('matches the day card in the middle, because its status kicker is read out first', () => {
    const match = pickControl(parseControls(TASKS_SNAPSHOT), 'Water the');

    expect(match).toStrictEqual({
      kind: 'one',
      control: {
        uid: 'g4:5_4',
        name: 'TODAY IS THE LAST DAY Water the basil The back raised bed needs about 3/4 in of water. WED 12',
      },
    });
  });

  it('takes the narrower reading first, so a control that quotes another does not steal it', () => {
    const match = pickControl(offering(['Done', 'Done, and two more to do']), 'Done');

    expect(match).toStrictEqual({ kind: 'one', control: { uid: 'g1:0', name: 'Done' } });
  });

  it('reports several rather than guessing, which is what an opened space offers', () => {
    const match = pickControl(parseControls(SPACE_SNAPSHOT), 'Garden');

    expect(match).toStrictEqual({
      kind: 'several',
      controls: [
        { uid: 'g10:9_0', name: 'GARDEN' },
        { uid: 'g10:3_11', name: 'GARDEN' },
      ],
    });
  });

  it('reports none where the page offers nothing by that name', () => {
    expect(pickControl(parseControls(TASKS_SNAPSHOT), 'Diary')).toStrictEqual({ kind: 'none' });
  });
});

describe('what a step says when it pressed nothing', () => {
  it('names the ambiguity and what to do about it, rather than claiming the control is absent', () => {
    const offered = parseControls(SPACE_SNAPSHOT);
    const message = describeMiss('Garden', pickControl(offered, 'Garden'), offered);

    expect(message).toContain('2 buttons named Garden');
    expect(message).toContain('exactly one');
  });

  it('lists what the page did offer, where it offered nothing by that name', () => {
    const offered = parseControls(TASKS_SNAPSHOT);
    const message = describeMiss('Diary', pickControl(offered, 'Diary'), offered);

    expect(message).toContain('never offered a button named Diary');
    expect(message).toContain('The whole season');
  });
});
