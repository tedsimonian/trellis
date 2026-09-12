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
 *
 * The second claim, from 6 September 2026, is that a row is a name and its
 * answer and nothing else. Two rows keep a second line and both are named here,
 * because the whole of that claim is which rows do not.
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
    expect(planned?.heading).toBe('Environment');
    expect(planned?.rows.map((row) => row.kind)).toEqual(['sun', 'city', 'stated', 'stated']);
  });

  it('names each row and states its answer beside it, and explains none of them', () => {
    const [planned] = spaceSettings(backBeds(), 2);
    expect(planned?.rows).toEqual([
      // The band that was pressed, not the figure it plans with: six hours
      // falls inside `6 to 8 hours`, and the row states what was answered.
      { kind: 'sun', label: 'Sun', value: '6 to 8 hours' },
      // The one answer here a geocoder wrote, so it is under the name rather
      // than beside it. `space-city.ts` holds the whole of that rule.
      { kind: 'city', label: 'City', caption: 'Minneapolis, MN' },
      { kind: 'stated', label: 'Cover', value: 'Under the open sky' },
      { kind: 'stated', label: 'Facing', value: 'East' },
    ]);
  });

  it('says a bed nobody has watched is a bed nobody has watched', () => {
    // The whole of the defect this row carried until 12 September 2026: a
    // gardener who answered "I have not watched it" had six hours written onto
    // their bed, and this row read the six back to them as a fact about it.
    const [planned] = spaceSettings(backBeds({ sun_hours_estimate: undefined }), 2);

    expect(planned?.rows[0]).toEqual({
      kind: 'sun',
      label: 'Sun',
      value: 'I have not watched it',
    });
  });

  it('gives a bed nobody pointed the compass at the fourth answer rather than no row', () => {
    const [planned] = spaceSettings(gardenSpaceOf({ id: 'x', containers: [{ id: 'c' }] }), 2);
    const facing = planned?.rows.at(-1);
    expect(facing?.kind === 'stated' ? facing.value : null).toBe('Not sure');
    expect(planned?.rows).toHaveLength(4);
  });

  it('counts what there is in the bed to plant in, and never names the kind', () => {
    const groups = spaceSettings(backBeds(), 2);
    expect(groups[1]).toEqual({
      heading: 'Contents',
      rows: [
        // Two raised beds, counted off the container's own quantity. The kind is
        // deliberately absent: `CONTAINERS` in `copy.ts` carries the measurement
        // that settled it, which is that the phrase overflows the row.
        { kind: 'containers', label: 'Containers', value: '2' },
        { kind: 'setup', label: 'Setup' },
      ],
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

    const row = { kind: 'setup', label: 'Setup' };
    expect(setupRow(spaceSettings(owed, 2))).toEqual(row);
    expect(setupRow(spaceSettings(settled, 2))).toEqual(row);
    expect(setupRow(spaceSettings(backBeds(), 2))).toEqual(row);
  });

  it('has no fitted group at all on a bed that is not under glass', () => {
    expect(spaceSettings(backBeds(), 2).map((group) => group.heading)).not.toContain('Greenhouse');
  });

  it('asks a greenhouse about the two things fitted in it after it was built', () => {
    const groups = spaceSettings(greenhouse(), 2);
    const fitted = groups.find((group) => group.heading === 'Greenhouse');
    expect(fitted?.rows.map((row) => (row.kind === 'fitting' ? row.fitting : null))).toEqual([
      'thermometer',
      'vents',
    ]);
    expect(fitted?.rows.map((row) => row.label)).toEqual(['Thermometer', 'Vents']);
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
    expect(tended).toEqual({ kind: 'resting', label: 'Resting', value: 'No' });
    expect(rested).toEqual({ kind: 'resting', label: 'Resting', value: 'Yes' });
  });

  it('keeps the second line on the one row that takes the bed away', () => {
    // A destructive act keeps every guard it has, so the row that carried the
    // count of what goes with the bed still carries it where every other
    // caption on this screen was dropped.
    const deleting = spaceSettings(backBeds(), 2).at(-1)?.rows[1];
    expect(deleting?.kind === 'delete' ? deleting.caption : null).not.toBe('');
    const captions = spaceSettings(backBeds(), 2)
      .flatMap((group) => group.rows)
      .filter((row) => 'caption' in row)
      .map((row) => row.kind);
    expect(captions).toEqual(['city', 'delete']);
  });

  it('leaves the delete row on a gardener only bed, with nowhere for it to lead', () => {
    const alone = spaceSettings(backBeds(), 1).at(-1)?.rows[1];
    const oneOfTwo = spaceSettings(backBeds(), 2).at(-1)?.rows[1];
    expect(alone?.kind === 'delete' ? alone.hint : 'missing').toBeNull();
    expect(oneOfTwo?.kind === 'delete' ? oneOfTwo.hint : null).not.toBeNull();
  });
});
