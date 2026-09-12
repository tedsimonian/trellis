import { gardenSpaceSchema, type UnitPreferences } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { containerAsk, containerList, containerScreen, type ContainerGroup } from './containers';
import { CONTAINER, CONTENTS, RESTING_AND_REMOVING, SIZE } from './copy';
import { gardenSpaceOf } from './garden.test-helper';

/**
 * What there is in a bed to plant in, and what one of those things is.
 *
 * The claims here are the two the card argues for: a group of identical
 * containers is one row with a count on it, and the kind is the one thing about
 * a container that cannot change. Everything else follows from the record.
 *
 * The third, from 6 September 2026, is that every row is a name and its answer.
 * Two rows keep a second line, which are the name the gardener typed and the row
 * that takes the group out, and the tests below name both.
 */
describe('what is in a bed', () => {
  const METRIC: UnitPreferences = { length: 'metric', temperature: 'celsius' };

  /**
   * A bed of two raised beds and four grow bags.
   *
   * The two raised beds carry the length and the width onboarding now keeps, and
   * the grow bags carry neither, which is what a gardener answering the size
   * question about a bag really leaves behind.
   */
  function backBeds(overrides: Record<string, unknown> = {}) {
    const space = gardenSpaceOf({
      id: 'space-1',
      name: 'Back beds',
      containers: [
        { id: 'beds', label: 'two raised beds', quantity: 2, depthCm: 45 },
        { id: 'bags', kind: 'grow_bag', label: 'four grow bags', quantity: 4, depthCm: 35 },
      ],
      plantings: [
        { id: 'p1', container: 'beds', crop: 'radish' },
        { id: 'p2', container: 'beds', crop: 'lettuce' },
        { id: 'p3', container: 'beds', crop: 'radish' },
      ],
    });
    return gardenSpaceSchema.parse({
      ...space,
      containers: space.containers.map((container) =>
        container.id === 'beds'
          ? { ...container, length_cm: 150, width_cm: 50, volume_l: 337.5 }
          : { ...container, volume_l: undefined },
      ),
      ...overrides,
    });
  }

  /** One container of the fixture, by its identifier. */
  function containerOf(space: ReturnType<typeof backBeds>, id: string) {
    const container = space.containers.find((one) => one.id === id);
    if (container === undefined) throw new Error(`No container ${id}.`);
    return container;
  }

  /** One group of the container screen, by its heading. */
  function group(groups: readonly ContainerGroup[], heading: string): ContainerGroup {
    const found = groups.find((one) => one.heading === heading);
    if (found === undefined) throw new Error(`No group ${heading}.`);
    return found;
  }

  it('lists one row per group of containers, never one per container', () => {
    const list = containerList(backBeds(), METRIC);
    expect(list.rows.map((row) => row.label)).toEqual(['two raised beds', 'four grow bags']);
    expect(list.add).toBe('Add a container');
  });

  it('states a size in the unit each question was answered in', () => {
    const list = containerList(backBeds(), METRIC);
    expect(list.rows[0]?.caption).toBe('1.5 m by 0.5 m, 45 cm of soil');
  });

  it('states the depth alone for a container that is not a box', () => {
    const list = containerList(backBeds(), METRIC);
    expect(list.rows[1]?.caption).toBe('35 cm of soil, nothing in them yet');
  });

  it('names the kind and states it, and explains nothing about why it stays', () => {
    const space = backBeds();
    const groups = containerScreen(space, containerOf(space, 'beds'), METRIC);
    expect(group(groups, CONTAINER).rows[0]).toEqual({
      kind: 'stated',
      label: 'Kind',
      value: 'A raised bed',
    });
  });

  it('counts the group beside its own name, and never in the name', () => {
    const space = backBeds();
    const groups = containerScreen(space, containerOf(space, 'beds'), METRIC);
    expect(group(groups, CONTAINER).rows[1]).toEqual({
      kind: 'count',
      label: 'Quantity',
      value: '2',
    });
  });

  it('writes what the gardener typed under its name rather than beside it', () => {
    // The one answer on this screen written outside this repository, so nothing
    // here can measure it against the row. `space-city.ts` holds the rule.
    const space = backBeds();
    const groups = containerScreen(space, containerOf(space, 'beds'), METRIC);
    expect(group(groups, CONTAINER).rows[2]).toEqual({
      kind: 'name',
      label: 'Name',
      caption: 'two raised beds',
    });
  });

  it('gives a box three size rows, each named and each stating the band that stands', () => {
    const space = backBeds();
    const groups = containerScreen(space, containerOf(space, 'beds'), METRIC);
    const rows = group(groups, SIZE).rows;
    expect(rows.map((row) => row.label)).toEqual(['Length', 'Width', 'Depth', 'Volume']);
    expect(rows.flatMap((row) => (row.kind === 'size' ? [row.value] : []))).toEqual([
      '1 m to 2 m',
      'Under 1 m',
      '30 cm to 60 cm',
    ]);
  });

  it('gives a container nobody measured one size row rather than three empty ones', () => {
    const space = backBeds();
    const groups = containerScreen(space, containerOf(space, 'bags'), METRIC);
    const rows = group(groups, SIZE).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0]?.kind === 'size' ? rows[0].dimension : null).toBe('depth');
  });

  it('states how much a bed holds, under the three answers that give the figure', () => {
    // The volume is written by the flow that describes a bed, out of the three
    // dimensions above it, so the row is stated rather than opened: there is no
    // fourth question behind it and answering one of the three moves it.
    const space = backBeds();
    const rows = group(containerScreen(space, containerOf(space, 'beds'), METRIC), SIZE).rows;
    const volume = rows.at(-1);
    expect(volume?.label).toBe('Volume');
    expect(volume?.kind).toBe('stated');
    expect(volume?.kind === 'stated' ? volume.value : null).toBe('337.5 litres');
  });

  it('states no volume for a container no volume was written for', () => {
    // A bag slumps and a pot is round, so neither states a length or a width for
    // a volume to be derived from, and the row is absent rather than empty.
    const space = backBeds();
    const rows = group(containerScreen(space, containerOf(space, 'bags'), METRIC), SIZE).rows;
    expect(rows.map((row) => row.label)).toEqual(['Depth']);
  });

  it('says nobody has been asked about the fill, rather than saying it needs filling', () => {
    const space = backBeds();
    const row = group(containerScreen(space, containerOf(space, 'beds'), METRIC), CONTENTS).rows[0];
    expect(row?.label).toBe('Soil');
    expect(row?.kind === 'filled' ? row.value : null).toBe('Not said yet');
    expect(row?.kind === 'filled' ? row.filled : 'missing').toBeNull();
  });

  it('reads the two real answers off the record when there is one', () => {
    const filled = gardenSpaceSchema.parse({
      ...backBeds(),
      containers: backBeds().containers.map((one) => ({
        ...one,
        already_filled: one.id === 'beds',
      })),
    });
    const values = filled.containers.map((one) => {
      const row = group(containerScreen(filled, one, METRIC), CONTENTS).rows[0];
      return row?.kind === 'filled' ? row.value : null;
    });
    expect(values).toEqual(['Ready to plant', 'Needs filling']);
  });

  it('counts what is growing rather than offering a second way to add a plant', () => {
    const space = backBeds();
    const row = group(containerScreen(space, containerOf(space, 'beds'), METRIC), CONTENTS).rows[1];
    expect(row).toEqual({ kind: 'stated', label: 'Plants', value: '3' });
  });

  it('says None of a container with nothing in it, rather than a bare nought', () => {
    // A figure with no frame is worse than no figure: `0` beside `Plants` reads
    // as a count nobody finished writing, and the word is the answer.
    const space = backBeds();
    const row = group(containerScreen(space, containerOf(space, 'bags'), METRIC), CONTENTS).rows[1];
    expect(row?.kind === 'stated' ? row.value : null).toBe('None');
  });

  it('says on the resting row which way round the group currently stands', () => {
    const space = backBeds();
    const row = group(
      containerScreen(space, containerOf(space, 'beds'), METRIC),
      RESTING_AND_REMOVING,
    ).rows[0];
    expect(row).toEqual({ kind: 'resting', label: 'Resting', value: 'No' });
  });

  it('counts what goes with a container on the removing row', () => {
    const space = backBeds();
    // The removal row is second, under the resting row: resting is the answer
    // that can be taken back and removing is the one that cannot, so the group
    // reads in that order. See `restingAndRemoving`.
    const row = group(
      containerScreen(space, containerOf(space, 'beds'), METRIC),
      RESTING_AND_REMOVING,
    ).rows[1];
    expect(row).toEqual({
      kind: 'remove',
      label: 'Take these out',
      caption: 'The three plants in them go too',
      canGo: true,
    });
  });

  it('asks a container how many there are by counting, at any number at all', () => {
    // The count row opened a list of four answers until 25 August 2026, so a bed
    // holding seven pots could be corrected to three and no further. The
    // captain's ruling of that day is that only a plan may cap what a gardener
    // has, and no plan caps anything today.
    const space = backBeds();
    const asked = containerAsk(containerOf(space, 'bags'), 'count', METRIC);
    if (asked === null) throw new Error('A container is always asked how many there are.');

    expect(asked.answered.kind).toBe('count');
    expect(asked.answered.kind === 'count' ? asked.answered.standing : null).toBe(4);
    expect(asked.answered.kind === 'count' ? asked.answered.counting : null).toBe('grow_bag');
  });

  it('asks whether it is filled from its own two answers, with neither marked', () => {
    // The one question on a container still answered from a list, and the one
    // place a stored value can honestly be absent.
    const space = backBeds();
    const asked = containerAsk(containerOf(space, 'beds'), 'alreadyFilled', METRIC);
    if (asked === null) throw new Error('A bed is always asked whether it is filled.');

    expect(asked.answered.kind).toBe('list');
    expect(asked.answered.kind === 'list' ? asked.answered.standing : 'said').toBeNull();
  });

  it('states a count as digits at every size, so seven reads the way two does', () => {
    // It spelled the figure and put a phrase after it until 6 September 2026, so
    // a bed of fourteen pots read a digit beside a bed of three that read a
    // word. The row is named `Quantity` and states what the panel behind it
    // writes, which is one voice at every count.
    const SEVEN_BAGS = 7;
    const space = backBeds();
    const seven = {
      ...space,
      containers: space.containers.map((container) =>
        container.id === 'bags' ? { ...container, quantity: SEVEN_BAGS } : container,
      ),
    };
    const rows = group(containerScreen(seven, containerOf(seven, 'bags'), METRIC), CONTAINER).rows;

    expect(rows.find((row) => row.kind === 'count')).toEqual({
      kind: 'count',
      label: 'Quantity',
      value: '7',
    });
  });

  it('refuses the last group in a bed, and says where to go instead', () => {
    const alone = gardenSpaceOf({ id: 'space-2', containers: [{ id: 'only' }] });
    const container = alone.containers[0];
    if (container === undefined) throw new Error('A space with no containers.');
    const row = group(containerScreen(alone, container, METRIC), RESTING_AND_REMOVING).rows[1];
    expect(row?.kind === 'remove' ? row.canGo : true).toBe(false);
    expect(row?.kind === 'remove' ? row.caption : null).toBe(
      'This is the only thing in this bed to plant in. Deleting the bed is how it goes.',
    );
  });
});
