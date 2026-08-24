import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, GardenSpace, Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  climateCellColumns,
  climateCellFrom,
  newGarden,
  plantingColumns,
  propagationMethodFor,
} from './garden.js';

/**
 * The derivations this mapping makes, which are the only values in it that a
 * garden does not state outright, and the document the two writers agree on.
 */

/** A crop whose curated record lists two ways of starting it, indoors first. */
const TWO_METHODS = {
  slug: 'basil',
  sowing: { propagation_methods: ['sow_indoor_transplant', 'direct_sow'] },
} as unknown as CropRecord;

/** A crop that is only ever sown where it stands. */
const DIRECT_ONLY = {
  slug: 'radish',
  sowing: { propagation_methods: ['direct_sow'] },
} as unknown as CropRecord;

function planting(overrides: Partial<Planting> = {}): Planting {
  return {
    id: 'planting-1',
    container_id: 'container-1',
    crop_slug: 'radish',
    quantity: 40,
    source: 'seed',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2026-08-02',
    started_on: '2026-07-26',
    planting_year_index: 1,
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
    hardening_off_days_done: 0,
    ...overrides,
  };
}

describe('propagationMethodFor', () => {
  it('takes the crop own first method for a sown planting', () => {
    expect(propagationMethodFor(planting(), DIRECT_ONLY)).toBe('direct_sow');
    expect(propagationMethodFor(planting(), TWO_METHODS)).toBe('sow_indoor_transplant');
  });

  it('says a bought plant was bought, whatever the record lists', () => {
    expect(propagationMethodFor(planting({ source: 'seedling' }), DIRECT_ONLY)).toBe(
      'seedling_purchase',
    );
  });

  it('refuses a record that lists no method at all', () => {
    const silent = {
      slug: 'nothing',
      sowing: { propagation_methods: [] },
    } as unknown as CropRecord;
    expect(() => propagationMethodFor(planting(), silent)).toThrow(/no propagation method/);
  });
});

describe('plantingColumns', () => {
  it('dates a planting at midday, so its calendar day survives any timezone', () => {
    const columns = plantingColumns(planting(), DIRECT_ONLY);
    expect(columns.started_at).toBe('2026-07-26T12:00:00Z');
    expect(columns.stage_entered_at).toBe('2026-08-02T12:00:00Z');
  });

  it('leaves an unsown planting with no start date', () => {
    const planned = planting({ status: 'planned' });
    // A planned planting has no `started_on`, which is a null column and not a
    // guessed one.
    const columns = plantingColumns({ ...planned, started_on: undefined }, DIRECT_ONLY);
    expect(columns.started_at).toBeNull();
  });
});

/** The measured cell for the garden below, with figures a test can recognise. */
const CELL: ClimateCell = {
  cell_key: '45.0_-93.3',
  latitude: 45,
  longitude: -93.3,
  hardiness_zone: '5a',
  zone_source: 'derived',
  mean_annual_extreme_min_c: -29.2,
  last_spring_frost: { p10_day_of_year: 105, p50_day_of_year: 115, p90_day_of_year: 125 },
  first_autumn_frost: { p10_day_of_year: 275, p50_day_of_year: 285, p90_day_of_year: 295 },
  growing_season_days: 167,
  soil_temp_10c_day_of_year: 120,
  source_note: 'a test',
  computed_at: '2026-08-14T00:00:00Z',
};

/** One outdoor bed with one radish in it, as onboarding would have built it. */
const SPACE = {
  id: 'space-1',
  name: 'One raised bed',
  exposure: 'outdoor',
  placement: 'backyard',
  purpose: 'food',
  location: {
    label: 'Minneapolis',
    latitude: 44.98,
    longitude: -93.26,
    timezone: 'America/Chicago',
    country: 'US',
    source: 'device',
  },
  sun_hours_estimate: 6,
  shade_level: 'none',
  grow_light: 'none',
  containers: [
    {
      id: 'space-1-container',
      kind: 'raised_bed',
      label: 'one raised bed',
      depth_cm: 30,
      quantity: 1,
    },
  ],
  plantings: [
    {
      id: 'space-1-radish',
      container_id: 'space-1-container',
      crop_slug: 'radish',
      quantity: 1,
      source: 'seed',
      status: 'planned',
      current_stage_key: 'sown',
      stage_entered_on: '2026-08-14',
      planting_year_index: 1,
      supply_marks: [],
      hardening_off_days_done: 0,
    },
  ],
} as unknown as GardenSpace;

describe('newGarden', () => {
  const document = newGarden({
    space: SPACE,
    cell: CELL,
    crops: new Map([['radish', DIRECT_ONLY]]),
  });

  it('carries the measured cell, so the terrain guard still runs where it is read', () => {
    expect(document.climate_cell.cell_key).toBe('45.0_-93.3');
    expect(document.climate_cell.last_frost_doy_p50).toBe(115);
  });

  it('leaves the cell key off the location, so the two cannot disagree', () => {
    expect(document.location).not.toHaveProperty('climate_cell_key');
    expect(document.location.latitude).toBe(44.98);
  });

  it('names each container by the identity the garden gave it, and never stores one', () => {
    expect(document.containers.map((container) => container.key)).toStrictEqual([
      'space-1-container',
    ]);
    expect(document.plantings[0]?.container_key).toBe('space-1-container');
  });

  it('carries no greenhouse profile for a space that is not one', () => {
    expect(document.greenhouse).toBeNull();
  });

  it('refuses a garden that plants a crop it supplied no record for', () => {
    expect(() => newGarden({ space: SPACE, cell: CELL, crops: new Map() })).toThrow(/radish/);
  });
});

describe('climateCellFrom', () => {
  it('brings a whole cell back out of the columns it was written to', () => {
    // The round trip, which is the claim the two halves of this file make about
    // each other: what the writer put in the columns is what the reader gets.
    expect(climateCellFrom(climateCellColumns(CELL))).toStrictEqual(CELL);
  });

  it('brings back a cell whose soil never reaches the gate', () => {
    // Null rather than absent. A cell with no soil date is a measurement about
    // a cold place, and the domain requires the field precisely so that it
    // cannot be confused with a cell nobody derived one for.
    const cold: ClimateCell = { ...CELL, soil_temp_10c_day_of_year: null };

    expect(climateCellFrom(climateCellColumns(cold))).toStrictEqual(cold);
  });

  it('brings back a cell with no derived zone of its own', () => {
    const official: ClimateCell = { ...CELL, zone_source: 'usda_phzm' };

    expect(climateCellFrom(climateCellColumns(official))).toStrictEqual(official);
  });
});
