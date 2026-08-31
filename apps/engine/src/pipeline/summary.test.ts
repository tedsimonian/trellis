import { gardenerText } from '@trellis/agent';
import type { GardenSpace, Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { gardenSummary } from './summary.js';

/**
 * What the reviewer is told about the garden, which on 2026-08-22 was false in
 * one line and vetoed every sowing and seed job the engine produced.
 *
 * Two claims are under test and they are separate defects. A planned planting's
 * `current_stage_key` is where it will begin rather than where it stands, and
 * two plantings of one crop in one bed were the same sentence twice with no
 * identifier to tell them apart.
 *
 * The container's label is written through `gardenerText` rather than typed
 * out, because a gardener typed it and this file is not the place that says so:
 * what is under test here is the sentence around the label, and
 * `gardener-text-is-marked.test.ts` is what holds the mark itself.
 */

/** The bed every planting in this file sits in. */
const CONTAINER_ID = 'container-bed';

/** One planting, with only what a summary line reads varied. */
function plantingOf(overrides: Partial<Planting> & Pick<Planting, 'id'>): Planting {
  return {
    container_id: CONTAINER_ID,
    crop_slug: 'radish',
    cultivar: undefined,
    quantity: 20,
    source: 'seed',
    status: 'planned',
    current_stage_key: 'sown',
    stage_entered_on: '2026-08-09',
    started_on: undefined,
    last_watered_on: undefined,
    shade_up_until: undefined,
    planting_year_index: 1,
    hardening_off_days_done: 0,
    last_hardened_off_on: undefined,
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
    ...overrides,
  };
}

/** The garden the summary is written from. */
function spaceOf(plantings: readonly Planting[]): GardenSpace {
  return {
    id: 'space-summary',
    name: 'Back yard raised bed',
    exposure: 'outdoor',
    placement: 'backyard',
    location: {
      label: 'Minneapolis, MN',
      latitude: 44.98,
      longitude: -93.26,
      timezone: 'America/Chicago',
      country: 'US',
      admin1: 'Minnesota',
      source: 'manual',
    },
    aspect_degrees: 180,
    sun_hours_estimate: 7,
    shade_level: 'light',
    grow_light: 'none',
    greenhouse: undefined,
    greenhouse_readings: [],
    containers: [
      {
        id: CONTAINER_ID,
        kind: 'raised_bed',
        label: 'back raised bed',
        depth_cm: 30,
        volume_l: 340,
        quantity: 1,
      },
    ],
    plantings: [...plantings],
  };
}

describe('where a planting is said to stand', () => {
  it('says a planned planting is not in the ground, and names the stage it will begin at', () => {
    const summary = gardenSummary(spaceOf([plantingOf({ id: 'planting-one' })]));

    expect(summary).toContain('planned and not yet sown; nothing of it is in the ground');
    expect(summary).toContain('It will begin at the sown stage');
    // The sentence that vetoed the sowing job, which no planned planting may
    // produce again.
    expect(summary).not.toContain('at the sown stage since');
  });

  it('says a planned bought plant is waiting to be planted out rather than sown', () => {
    const summary = gardenSummary(
      spaceOf([
        plantingOf({ id: 'planting-one', source: 'seedling', current_stage_key: 'seedling' }),
      ]),
    );

    expect(summary).toContain('planned and not yet planted out');
  });

  it('states an active planting where it stands and since when', () => {
    const summary = gardenSummary(
      spaceOf([
        plantingOf({
          id: 'planting-one',
          status: 'active',
          current_stage_key: 'seedling',
          stage_entered_on: '2026-08-02',
        }),
      ]),
    );

    expect(summary).toContain('active, at the seedling stage since 2026-08-02');
  });
});

describe('telling two plantings of one crop apart', () => {
  it('leads every line with the identifier a candidate names', () => {
    const summary = gardenSummary(
      spaceOf([
        plantingOf({ id: 'planting-one' }),
        plantingOf({ id: 'planting-two', status: 'active', current_stage_key: 'seedling' }),
      ]),
    );

    const bed = gardenerText('back raised bed');

    expect(summary).toContain(`planting planting-one: radish in the ${bed}`);
    expect(summary).toContain(`planting planting-two: radish in the ${bed}`);
  });
});
