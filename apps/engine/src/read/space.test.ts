import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { EngineClient } from '../supabase.js';

import { readSpaceState } from './space.js';

const SPACE = '6f1b2c3d-0000-4000-8000-000000000001';
const PROFILE = '6f1b2c3d-0000-4000-8000-0000000000aa';
const LOCATION = '6f1b2c3d-0000-4000-8000-0000000000bb';
const LIVE_PLANTER = '6f1b2c3d-0000-4000-8000-0000000000c1';
const DELETED_PLANTER = '6f1b2c3d-0000-4000-8000-0000000000c2';
const CROP = '6f1b2c3d-0000-4000-8000-0000000000d1';

const planter = {
  kind: 'container',
  type: null,
  material: null,
  label: 'Pot',
  depth_cm: null,
  depth_band: null,
  length_cm: null,
  length_band: null,
  width_cm: null,
  width_band: null,
  volume_l: null,
  growing_medium: null,
  already_filled: null,
  resting_since: null,
  quantity: 1,
  archived_at: null,
};

const removed = {
  id: '6f1b2c3d-0000-4000-8000-0000000000e1',
  container_id: DELETED_PLANTER,
  cultivar: null,
  quantity: 1,
  source: 'seed',
  status: 'removed',
  current_stage_key: 'sown',
  stage_entered_at: '2027-04-01T12:00:00Z',
  started_at: null,
  planting_year_index: 1,
  raised_under_cover: null,
  last_watered_on: null,
  hardening_off_days_done: 0,
  last_hardened_off_on: null,
  hardening_run_days: null,
  hardening_hours_shown: null,
  shade_up_until: null,
  empty_handed_pickings: 0,
  still_picking_said_on: null,
  ended_at: null,
  ending_said: false,
  ended_on: null,
  ended_on_seen: false,
  last_clear_night: null,
  ending_awaits_answer: false,
  crops: { slug: 'tomato' },
  planting_supply_marks: [],
  planting_jobs_done: [],
};

const location = {
  id: LOCATION,
  label: 'Minneapolis',
  latitude: 44.98,
  longitude: -93.27,
  timezone: 'America/Chicago',
  country: 'US',
  admin1: null,
  source: 'manual',
  climate_cell_key: null,
};

const space = {
  id: SPACE,
  profile_id: PROFILE,
  name: 'Back garden',
  exposure: 'outdoor',
  placement: 'backyard',
  purpose: null,
  aspect_degrees: null,
  has_window: null,
  sun_hours_estimate: null,
  shade_level: 'none',
  grow_light: 'none',
  created_at: '2027-03-01T00:00:00Z',
  resting_since: null,
  rest_offered_on: null,
  still_tending_said_on: null,
  rested_while_away_on: null,
  locations: location,
  containers: [
    { ...planter, id: LIVE_PLANTER },
    { ...planter, id: DELETED_PLANTER, archived_at: '2027-04-02T00:00:00Z' },
  ],
  plantings: [removed],
};

const tables: Record<string, readonly unknown[]> = {
  garden_spaces: [space],
  profiles: [
    {
      id: PROFILE,
      timezone: 'America/Chicago',
      locale: 'en-US',
      length_unit_system: null,
      temperature_unit: null,
      time_investment_amount: 30,
      time_investment_unit: 'minute',
      time_investment_period: 'day',
    },
  ],
  crops: [{ id: CROP, slug: 'tomato', published_version: 1, document: {} }],
  greenhouse_profiles: [],
};

function clientHolding(rowsByTable: Record<string, readonly unknown[]>): EngineClient {
  const builder = (data: readonly unknown[]): unknown =>
    new Proxy(
      {},
      {
        get: (_target, key) =>
          key === 'then'
            ? (resolve: (value: unknown) => void) => {
                resolve({ data, error: null });
              }
            : () => builder(data),
      },
    );
  return { from: (table: string) => builder(rowsByTable[table] ?? []) } as unknown as EngineClient;
}

await test('a removed planting in a deleted planter does not stop the read', async () => {
  const state = await readSpaceState(clientHolding(tables), SPACE);
  assert.ok(state);
  assert.equal(state.space.containers.length, 1);
  assert.equal(state.space.plantings.length, 0);
});

await test('a planting sown at noon UTC keeps its UTC day for a gardener ahead of UTC', async () => {
  const live = {
    ...removed,
    container_id: LIVE_PLANTER,
    status: 'active',
    started_at: '2027-04-01T12:00:00Z',
  };
  const aucklandTables = {
    ...tables,
    garden_spaces: [
      {
        ...space,
        locations: { ...location, timezone: 'Pacific/Auckland' },
        plantings: [live],
      },
    ],
  };
  const state = await readSpaceState(clientHolding(aucklandTables), SPACE);
  assert.ok(state);
  const planting = state.space.plantings[0];
  assert.ok(planting);
  assert.equal(planting.stage_entered_on, '2027-04-01');
  assert.equal(planting.started_on, '2027-04-01');
});

await test('a greenhouse brings its profile and its readings', async () => {
  const greenhouseTables = {
    ...tables,
    garden_spaces: [{ ...space, placement: 'greenhouse_interior', exposure: 'greenhouse' }],
    greenhouse_profiles: [
      {
        garden_space_id: SPACE,
        structure: 'polytunnel',
        heating: 'none',
        heater_set_point_c: null,
        ventilation: 'manual_vents_only',
        shading: 'none',
        thermometer: 'none',
        glazing_layers: null,
        floor_area_m2: null,
      },
    ],
    greenhouse_readings: [
      {
        reading_kind: 'air_temp_min',
        value: 3,
        observed_at: '2027-04-01T06:00:00Z',
        source: 'sensor',
      },
    ],
  };
  const state = await readSpaceState(clientHolding(greenhouseTables), SPACE);
  assert.ok(state);
  assert.equal(state.space.greenhouse?.structure, 'polytunnel');
  assert.equal(state.space.greenhouse_readings.length, 1);
});
