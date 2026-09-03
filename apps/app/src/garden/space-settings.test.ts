import {
  defaultUnitPreferences,
  gardenSpaceSchema,
  withSupplyMark,
  type GardenSpace,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import { setupCall, setupScreen } from './setup';
import { spaceSettings, type SettingsGroup, type SettingsRow } from './space-settings';

/**
 * What a garden space lets a gardener change, and what it states and will not.
 *
 * The whole of the split is one sentence the captain wrote on 24 August 2026:
 * anything the task generator reads to decide what to grow and when is fixed for
 * the life of the space. So the tests below are not about which rows exist, they
 * are about which of them can be pressed, because that is the claim.
 */

/** The gardener's two unit settings, which every figure on the setup screen is drawn in. */
const METRIC = defaultUnitPreferences('DE');

/** The curated record behind the one crop the planted bed below grows. */
const CROPS = cropsOf([cropOf('radish', 'Radish', 'root')]);

describe('a garden space settings screen', () => {
  /** A bed under the open sky, facing east, with two raised beds in it. */
  function backBeds(overrides: Record<string, unknown> = {}) {
    return {
      ...gardenSpaceOf({
        id: 'space-1',
        name: 'Back beds',
        aspect: 90,
        sunHours: 6,
        containers: [{ id: 'bed', label: 'Two raised beds', quantity: 2 }],
      }),
      ...overrides,
    };
  }

  /** A greenhouse, which is the one space that has the fitted group. */
  function greenhouse(glass: Record<string, unknown> = {}) {
    const space = gardenSpaceOf({
      id: 'space-2',
      name: 'The greenhouse',
      exposure: 'greenhouse',
      containers: [{ id: 'bench', kind: 'pot', label: 'A bench' }],
    });
    return gardenSpaceSchema.parse({ ...space, greenhouse: { ...space.greenhouse, ...glass } });
  }

  /** Every row of every group, flattened, so a claim can be made about the screen. */
  function rowsOf(groups: readonly SettingsGroup[]): readonly SettingsRow[] {
    return groups.flatMap((group) => group.rows);
  }

  /** The row that opens what each plant in the bed is standing in. */
  function setupRow(groups: readonly SettingsGroup[]): SettingsRow | undefined {
    return rowsOf(groups).find((row) => row.kind === 'setup');
  }

  /** The same bed with one crop growing in it, which is a bed with something owed. */
  function plantedBeds(): GardenSpace {
    return gardenSpaceOf({
      id: 'space-1',
      name: 'Back beds',
      aspect: 90,
      sunHours: 6,
      containers: [{ id: 'bed', label: 'Two raised beds', quantity: 2 }],
      plantings: [{ id: 'radishes', container: 'bed', crop: 'radish', quantity: 4 }],
    });
  }

  /**
   * The same bed with the gardener having said they have what every plant needs.
   *
   * @param space - The bed.
   * @returns The bed with nothing left outstanding on it.
   */
  function answeredThroughout(space: GardenSpace): GardenSpace {
    return {
      ...space,
      plantings: space.plantings.map((planting) =>
        withSupplyMark(planting, 'container', 'have_it'),
      ),
    };
  }

  it('states the four facts the generator reads, and lets one of them be changed', () => {
    const [planned] = spaceSettings(backBeds(), 2);
    expect(planned?.heading).toBe('What I plan this bed against');
    expect(planned?.rows.map((row) => row.kind)).toEqual(['sun', 'stated', 'stated', 'stated']);
  });

  it('says on each fixed row why it is fixed, in the gardener own words', () => {
    const [planned] = spaceSettings(backBeds(), 2);
    const captions = (planned?.rows ?? [])
      .filter((row) => row.kind === 'stated')
      .map((row) => row.caption);
    expect(captions).toEqual([
      'Where this bed is. The whole season is planned against the weather here.',
      'Frost reaches a bed and a greenhouse in different ways, so I plan them apart.',
      'Which way it faces. It tells me when the light arrives, and how much of it there is is the row above.',
    ]);
  });

  it('names the place, the roof and the bearing rather than a stored figure', () => {
    const [planned] = spaceSettings(backBeds(), 2);
    expect(planned?.rows.map((row) => row.label)).toEqual([
      '6 hours of sun',
      'Minneapolis, MN',
      'Under the open sky',
      'East facing',
    ]);
  });

  it('closes that group with the sentence saying the three of them stay', () => {
    const [planned] = spaceSettings(backBeds(), 2);
    expect(planned?.caption).toBe(
      'Those last three stay as they are for as long as this bed does. A bed somewhere else is a new bed.',
    );
  });

  it('gives a bed nobody pointed the compass at the fourth answer rather than no row', () => {
    const [planned] = spaceSettings(gardenSpaceOf({ id: 'x', containers: [{ id: 'c' }] }), 2);
    expect(planned?.rows.at(-1)?.label).toBe('Not sure which way');
    expect(planned?.rows).toHaveLength(4);
  });

  it('names what is in the bed in the words the card spells out', () => {
    const groups = spaceSettings(backBeds(), 2);
    expect(groups[1]).toEqual({
      heading: 'What is in it',
      rows: [
        {
          kind: 'containers',
          label: 'Two raised beds',
          caption: 'Add one, take one out, or change its size',
        },
        {
          kind: 'setup',
          label: 'What the plants are standing in',
          caption: 'Read the spacing and the fill, or mark off what you have',
        },
      ],
      caption: null,
    });
  });

  it('keeps the way in to what the plants are standing in at every outstanding count', () => {
    // The other way to that screen is the control on the space itself, and that
    // one is absent once the last card has been answered, which is the rule a
    // mark promising a destination keeps. So this row is what a gardener who has
    // finished has left, and it is drawn whatever the count is: every curated
    // spacing, fill, material and citation figure the screen states is behind
    // it, and one mistaken press on the last card would otherwise take the lot.
    const owed = plantedBeds();
    const settled = answeredThroughout(owed);

    expect(setupCall(setupScreen(owed, CROPS, METRIC).outstanding)).not.toBeNull();
    expect(setupCall(setupScreen(settled, CROPS, METRIC).outstanding)).toBeNull();
    expect(setupCall(setupScreen(backBeds(), CROPS, METRIC).outstanding)).toBeNull();

    const row = {
      kind: 'setup',
      label: 'What the plants are standing in',
      caption: 'Read the spacing and the fill, or mark off what you have',
    };
    expect(setupRow(spaceSettings(owed, 2))).toEqual(row);
    expect(setupRow(spaceSettings(settled, 2))).toEqual(row);
    expect(setupRow(spaceSettings(backBeds(), 2))).toEqual(row);
  });

  it('has no fitted group at all on a bed that is not under glass', () => {
    expect(spaceSettings(backBeds(), 2).map((group) => group.heading)).not.toContain(
      'What you have fitted in here',
    );
  });

  it('asks a greenhouse about the two things fitted in it after it was built', () => {
    const groups = spaceSettings(greenhouse(), 2);
    const fitted = groups.find((group) => group.heading === 'What you have fitted in here');
    expect(fitted?.rows.map((row) => (row.kind === 'fitting' ? row.fitting : null))).toEqual([
      'thermometer',
      'vents',
    ]);
  });

  it('reads each fitting off the house rather than assuming it', () => {
    const bare = spaceSettings(greenhouse({ thermometer: 'none', ventilation: 'none' }), 2);
    const kitted = spaceSettings(
      greenhouse({ thermometer: 'min_max_thermometer', ventilation: 'manual_vents_only' }),
      2,
    );
    const values = (groups: readonly SettingsGroup[]) =>
      rowsOf(groups)
        .filter((row) => row.kind === 'fitting')
        .map((row) => row.value);
    expect(values(bare)).toEqual(['Not fitted', 'Not fitted']);
    expect(values(kitted)).toEqual(['Fitted', 'Fitted']);
  });

  it('closes with the two acts that stop a bed generating work', () => {
    const groups = spaceSettings(backBeds(), 2);
    expect(groups.at(-1)?.heading).toBe('Resting and removing');
    expect(groups.at(-1)?.rows.map((row) => row.kind)).toEqual(['resting', 'delete']);
  });

  it('says on the resting row which way round the bed currently stands', () => {
    const tended = spaceSettings(backBeds(), 2).at(-1)?.rows[0];
    const rested = spaceSettings(backBeds({ resting_since: '2027-05-02' }), 2).at(-1)?.rows[0];
    expect(tended?.label).toBe('Being tended');
    expect(rested?.label).toBe('Resting');
  });

  it('leaves the delete row on a gardener only bed, with nowhere for it to lead', () => {
    const alone = spaceSettings(backBeds(), 1).at(-1)?.rows[1];
    const oneOfTwo = spaceSettings(backBeds(), 2).at(-1)?.rows[1];
    expect(alone?.kind === 'delete' ? alone.hint : 'missing').toBeNull();
    expect(oneOfTwo?.kind === 'delete' ? oneOfTwo.hint : null).not.toBeNull();
  });
});
