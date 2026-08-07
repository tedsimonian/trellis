import { describe, expect, it } from 'vitest';

import { gardenSpaceSchema } from './garden.js';

/** A minimal outdoor space that parses, which every case below varies from. */
function outdoorSpace(): Record<string, unknown> {
  return {
    id: 'space-1',
    name: 'Back bed',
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
    containers: [
      { id: 'bed', kind: 'raised_bed', label: 'bed', depth_cm: 30, volume_l: 340, quantity: 1 },
    ],
    plantings: [],
  };
}

/** A greenhouse profile with no heating, which is the case the frost rule cares about most. */
function unheatedProfile(): Record<string, unknown> {
  return {
    structure: 'freestanding_polycarbonate',
    heating: 'none',
    ventilation: 'manual_vents_only',
    shading: 'none',
    thermometer: 'min_max_thermometer',
    glazing_layers: 1,
    floor_area_m2: 6,
  };
}

function problems(space: Record<string, unknown>): string {
  const parsed = gardenSpaceSchema.safeParse(space);
  return parsed.success ? '' : parsed.error.issues.map((issue) => issue.message).join('\n');
}

describe('the garden space schema', () => {
  it('accepts a plain outdoor space', () => {
    expect(gardenSpaceSchema.safeParse(outdoorSpace()).success).toBe(true);
  });

  it('refuses a greenhouse space with no greenhouse profile', () => {
    const space = { ...outdoorSpace(), exposure: 'greenhouse', placement: 'greenhouse_interior' };

    expect(problems(space)).toContain('must carry a greenhouse profile');
  });

  it('refuses a greenhouse profile on a space that is not a greenhouse', () => {
    const space = { ...outdoorSpace(), greenhouse: unheatedProfile() };

    expect(problems(space)).toContain('Only a greenhouse space may carry a greenhouse profile');
  });

  it('accepts an unheated greenhouse, which needs no set point', () => {
    const space = {
      ...outdoorSpace(),
      exposure: 'greenhouse',
      placement: 'greenhouse_interior',
      greenhouse: unheatedProfile(),
    };

    expect(gardenSpaceSchema.safeParse(space).success).toBe(true);
  });

  it('refuses a heated greenhouse that states no set point', () => {
    const space = {
      ...outdoorSpace(),
      exposure: 'greenhouse',
      placement: 'greenhouse_interior',
      greenhouse: { ...unheatedProfile(), heating: 'thermostatic_heater' },
    };

    expect(problems(space)).toContain('must state the set point');
  });

  it('refuses a planting in a container the space does not have', () => {
    const space = {
      ...outdoorSpace(),
      plantings: [
        {
          id: 'p1',
          container_id: 'somewhere-else',
          crop_slug: 'radish',
          quantity: 10,
          source: 'seed',
          status: 'planned',
          current_stage_key: 'sown',
          stage_entered_on: '2027-04-15',
          planting_year_index: 1,
        },
      ],
    };

    expect(problems(space)).toContain('No container "somewhere-else" in this space.');
  });

  it('refuses a space with no container at all, because a planting needs somewhere to go', () => {
    const space = { ...outdoorSpace(), containers: [] };

    expect(gardenSpaceSchema.safeParse(space).success).toBe(false);
  });
});
