import { defaultUnitPreferences, isContainerResting, isResting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { containerList, containerScreen } from './containers';
import { NOTHING_PUBLISHED, editsOwed, knownAfter } from './edits';
import { gardenSpaceOf } from './garden.test-helper';
import {
  containerAfterRestAnswer,
  containerRestingRowValue,
  containerRestingScreen,
} from './resting';

/**
 * One thing in a bed at rest.
 *
 * The same act the bed already has, one level down, so most of what is worth
 * asserting is that the two really are the same shape and that neither reaches
 * the other. The captain settled it on 25 August 2026, because a gardener with
 * one bed of eight containers who has finished with two of them had no way to
 * say so at all.
 *
 * The engine's half is `packages/task-engine/src/resting-container.test.ts`,
 * which is where the claim that a resting container releases no work and spends
 * none of the week is measured against the real generator.
 */
describe('one thing in a bed at rest', () => {
  /** The gardener's two settings, which the list caption is written in. */
  const UNITS = defaultUnitPreferences('US');

  /** A bed of two groups, with the first of them resting from a day or not. */
  function bed(since?: string) {
    const space = gardenSpaceOf({
      id: 'space-1',
      name: 'Back beds',
      containers: [
        { id: 'grow-bags', label: 'three grow bags', quantity: 3 },
        { id: 'raised-bed', label: 'one raised bed' },
      ],
    });
    if (since === undefined) return space;
    return {
      ...space,
      containers: space.containers.map((container) =>
        container.id === 'grow-bags' ? { ...container, resting_since: since } : container,
      ),
    };
  }

  /** The group every case below is about. */
  function group(space: ReturnType<typeof bed>) {
    const container = space.containers.find((one) => one.id === 'grow-bags');
    if (container === undefined) throw new Error('The fixture bed lost its first group.');
    return container;
  }

  /** The last group of a container's own settings screen. */
  function lastGroup(space: ReturnType<typeof bed>) {
    const groups = containerScreen(space, group(space), UNITS);
    const last = groups.at(-1);
    if (last === undefined) throw new Error('A container screen with no groups on it.');
    return last;
  }

  it('answers the row named Resting rather than naming the state on it', () => {
    // The bed's own two words one level down, for the reason the bed has them:
    // the row carries the name and the answer states which way round it is.
    expect(containerRestingRowValue(group(bed()))).toBe('No');
    expect(containerRestingRowValue(group(bed('2027-05-02')))).toBe('Yes');
  });

  it('asks about the agent own behaviour, in the plural, and marks what stands', () => {
    const screen = containerRestingScreen(group(bed()));
    expect(screen.question).toBe('Am I planning for these?');
    expect(screen.standing).toBe('tend');
    expect(containerRestingScreen(group(bed('2027-05-02'))).standing).toBe('rest');
  });

  it('takes no confirmation, so the two answers are the whole of the screen', () => {
    const screen = containerRestingScreen(group(bed()));
    expect(screen.reason).toBeNull();
    expect(screen.choices.map((choice) => choice.label)).toEqual([
      'Yes, keep them on my list',
      'No, let them rest',
    ]);
    // The bed's own promise, which says nothing about a bed.
    expect(screen.promise).toBe(
      'You can start again whenever you like, and I will pick up from wherever the plants have got to.',
    );
  });

  it('folds an answer onto the group, both ways', () => {
    const rested = containerAfterRestAnswer(group(bed()), 'rest', '2027-05-02');
    expect(isContainerResting(rested)).toBe(true);
    expect(isContainerResting(containerAfterRestAnswer(rested, 'tend', '2027-06-01'))).toBe(false);
  });

  it('states the settled day rather than the press, so a second send costs nothing', () => {
    const once = containerAfterRestAnswer(group(bed()), 'rest', '2027-05-02');
    expect(containerAfterRestAnswer(once, 'rest', '2027-05-02')).toBe(once);
  });

  it('puts the row under the same heading the bed own settings use, above the removal', () => {
    expect(lastGroup(bed()).heading).toBe('Resting and removing');
    expect(lastGroup(bed()).rows.map((row) => row.kind)).toEqual(['resting', 'remove']);
  });

  /**
   * A bed with nothing to plant in is not a bed, which is why the last group
   * cannot be taken out. A bed whose only group is resting is a bed being tended
   * with nothing in it to ask about, which is a thing a gardener may say and
   * which one press on the same row undoes.
   */
  it('offers resting on the only group in a bed, where taking it out is refused', () => {
    const alone = gardenSpaceOf({ id: 'space-1', containers: [{ id: 'grow-bags' }] });
    const rows = containerScreen(alone, group(alone), UNITS).at(-1)?.rows ?? [];
    expect(rows.map((row) => (row.kind === 'remove' ? row.canGo : row.kind))).toEqual([
      'resting',
      false,
    ]);
  });

  it('says on the row of the list which group is resting, and names the day', () => {
    const captions = containerList(bed('2027-05-02'), UNITS).rows.map((row) => row.caption);
    expect(captions[0]).toContain('resting since 2 May');
    expect(captions[1]).not.toContain('resting');
  });

  /**
   * The decision the captain's brief asked for in as many words, and the one
   * thing that could not be read off the two functions above.
   *
   * Resting is what somebody said, which is what lets a band name a day and what
   * makes one press undo it. Deriving the bed's own answer from its containers
   * would leave a band naming a day nobody chose, and starting the bed again
   * would leave every container in it still resting and the bed still silent.
   */
  it('leaves the bed being tended when every group in it is resting', () => {
    const stood = bed();
    const all = {
      ...stood,
      containers: stood.containers.map((container) => ({
        ...container,
        resting_since: '2027-05-02',
      })),
    };
    expect(all.containers.every(isContainerResting)).toBe(true);
    expect(isResting(all)).toBe(false);
  });

  it('owes the account one send for the group, and nothing for the bed', () => {
    const owed = editsOwed([bed('2027-05-02')], NOTHING_PUBLISHED);
    expect(owed).toEqual([
      {
        kind: 'containerResting',
        spaceId: 'space-1',
        containerId: 'grow-bags',
        since: '2027-05-02',
      },
    ]);
  });

  /**
   * Never seeded from the garden, for the reason the bed's own answer is not: a
   * container is written into the account being tended whichever flow wrote it,
   * so nothing but a send can put one down.
   */
  it('owes nothing once the send has landed, and owes it again on the way back', () => {
    const space = bed('2027-05-02');
    const known = knownAfter([space], NOTHING_PUBLISHED, editsOwed([space], NOTHING_PUBLISHED));
    expect(editsOwed([space], known)).toEqual([]);
    expect(editsOwed([bed()], known)).toEqual([
      { kind: 'containerResting', spaceId: 'space-1', containerId: 'grow-bags', since: null },
    ]);
  });
});
