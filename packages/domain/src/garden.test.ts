import { describe, expect, it } from 'vitest';

import {
  containersNamed,
  gardenSpaceSchema,
  mediaForContainer,
  uniformContainerKind,
} from './garden.js';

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

  it('accepts a container that states what it is filled with, and one that does not', () => {
    const space = outdoorSpace();
    space['containers'] = [
      { id: 'bed', kind: 'raised_bed', label: 'bed', depth_cm: 30, quantity: 1 },
      {
        id: 'pot',
        kind: 'pot',
        label: 'pot',
        depth_cm: 20,
        growing_medium: 'soilless_potting_mix',
        quantity: 1,
      },
    ];

    expect(gardenSpaceSchema.safeParse(space).success).toBe(true);
  });

  it('refuses a fill that is not in the catalogue', () => {
    const space = outdoorSpace();
    space['containers'] = [
      {
        id: 'bed',
        kind: 'raised_bed',
        label: 'bed',
        depth_cm: 30,
        growing_medium: 'dirt',
        quantity: 1,
      },
    ];

    expect(gardenSpaceSchema.safeParse(space).success).toBe(false);
  });
});

describe('the fill a container may hold', () => {
  it('never offers garden soil for a pot, which is the failure the table exists to stop', () => {
    const anything = ['garden_soil', 'raised_bed_mix', 'soilless_potting_mix'] as const;

    expect(mediaForContainer('pot', anything)).toEqual(['soilless_potting_mix']);
    expect(mediaForContainer('grow_bag', anything)).toEqual(['soilless_potting_mix']);
    expect(mediaForContainer('ground', anything)).toEqual(['garden_soil']);
  });

  it('offers a raised bed both the native soil and a blend, because a bed is prepared from both', () => {
    expect(mediaForContainer('raised_bed', ['garden_soil', 'raised_bed_mix'])).toEqual([
      'garden_soil',
      'raised_bed_mix',
    ]);
  });

  it('offers nothing where the crop allows nothing the container can hold', () => {
    expect(mediaForContainer('pot', ['garden_soil'])).toEqual([]);
  });
});

describe('naming what a space holds', () => {
  it('names the kind, in the words the design system writes on its own index', () => {
    expect(containersNamed('pot', 4)).toBe('4 pots');
    expect(containersNamed('windowsill_tray', 2)).toBe('2 trays');
    expect(containersNamed('raised_bed', 2)).toBe('2 beds');
    expect(containersNamed('grow_bag', 3)).toBe('3 grow bags');
  });

  it('uses the category word only where the kinds are mixed', () => {
    expect(containersNamed(null, 14)).toBe('14 containers');
    expect(containersNamed(null, 1)).toBe('1 container');
  });

  it('never counts open ground, which has no units anybody owns', () => {
    expect(containersNamed('ground', 1)).toBe('open ground');
    expect(containersNamed('ground', 3)).toBe('open ground');
  });

  it('drops to the singular on one of anything countable', () => {
    expect(containersNamed('pot', 1)).toBe('1 pot');
    expect(containersNamed('plastic_container', 1)).toBe('1 plastic container');
  });
});

describe('the one kind a space is all of', () => {
  it('answers the kind where every container shares it', () => {
    expect(uniformContainerKind([{ kind: 'pot' }, { kind: 'pot' }])).toBe('pot');
  });

  it('answers null where they differ, which is what the category word is for', () => {
    expect(uniformContainerKind([{ kind: 'pot' }, { kind: 'raised_bed' }])).toBeNull();
  });

  it('answers null for a space with nothing in it at all', () => {
    expect(uniformContainerKind([])).toBeNull();
  });
});
