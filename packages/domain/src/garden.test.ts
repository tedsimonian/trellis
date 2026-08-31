import { describe, expect, it } from 'vitest';

import {
  containersNamed,
  gardenSpaceSchema,
  jobDoneOn,
  mediaForContainer,
  uniformContainerKind,
  withJobDone,
  withShadeUp,
  withWatering,
  type Planting,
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

/** A plant with nothing recorded about it, which is where every garden starts. */
function barePlanting(): Planting {
  return {
    id: 'p-1',
    container_id: 'bed',
    crop_slug: 'cherry-tomato',
    quantity: 1,
    source: 'seed',
    status: 'active',
    current_stage_key: 'vegetative',
    stage_entered_on: '2027-06-20',
    planting_year_index: 1,
    hardening_off_days_done: 0,
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
  };
}

describe('what the plant records about a job that only happens once', () => {
  it('answers null for a plant that has never been told anything', () => {
    // Absent and empty are the same answer, which is the whole reason the reader
    // exists rather than the field being read directly.
    expect(jobDoneOn(barePlanting(), 'support.stake')).toBeNull();
    expect(jobDoneOn({ ...barePlanting(), jobs_done: [] }, 'support.stake')).toBeNull();
  });

  it('answers the day once the gardener has said it happened', () => {
    expect(
      jobDoneOn(withJobDone(barePlanting(), 'support.stake', '2027-07-15'), 'support.stake'),
    ).toBe('2027-07-15');
  });

  it('says nothing about a job it was not told about', () => {
    const staked = withJobDone(barePlanting(), 'support.stake', '2027-07-15');
    expect(jobDoneOn(staked, 'thin.seedlings')).toBeNull();
  });

  it('keeps the first day when the same answer arrives twice', () => {
    const once = withJobDone(barePlanting(), 'support.stake', '2027-07-15');
    expect(withJobDone(once, 'support.stake', '2027-08-01')).toBe(once);
  });

  it('holds one row per job, so a second job joins the first', () => {
    const both = withJobDone(
      withJobDone(barePlanting(), 'support.stake', '2027-07-15'),
      'thin.seedlings',
      '2027-05-02',
    );
    expect(both.jobs_done).toStrictEqual([
      { template_id: 'support.stake', on: '2027-07-15' },
      { template_id: 'thin.seedlings', on: '2027-05-02' },
    ]);
  });

  it('refuses a day that is not a calendar date', () => {
    const space = outdoorSpace();
    expect(() =>
      gardenSpaceSchema.parse({
        ...space,
        containers: [
          {
            id: 'bed',
            kind: 'raised_bed',
            depth_cm: 30,
            volume_l: 200,
            growing_medium: 'raised_bed_mix',
            quantity: 1,
          },
        ],
        plantings: [
          { ...barePlanting(), jobs_done: [{ template_id: 'support.stake', on: 'last Tuesday' }] },
        ],
      }),
    ).toThrow();
  });
});

/**
 * The day a plant was last watered, which is the day both watering rules count
 * their cadence from.
 *
 * The opposite rule to the one above and the reason the two writers are
 * separate: a stake going in is one act and keeps its first day, a watering is a
 * thing that happens again and keeps its latest.
 */
describe('the day a plant was last watered', () => {
  it('is absent on a plant nobody has watered', () => {
    expect(barePlanting().last_watered_on).toBeUndefined();
  });

  it('takes the day the gardener says they watered', () => {
    expect(withWatering(barePlanting(), '2027-07-15').last_watered_on).toBe('2027-07-15');
  });

  it('moves forward when the plant is watered again', () => {
    const first = withWatering(barePlanting(), '2027-07-15');
    expect(withWatering(first, '2027-07-18').last_watered_on).toBe('2027-07-18');
  });

  it('hands the same plant back for a day it already knows', () => {
    // Object identity, because the fold above it stops a rebuild and a device
    // write on exactly this answer. Replaying a season of waterings must cost
    // one comparison each and not one replan each.
    const watered = withWatering(barePlanting(), '2027-07-15');
    expect(withWatering(watered, '2027-07-15')).toBe(watered);
  });

  it('refuses to be pulled backwards by an answer given late', () => {
    // "I watered it on Tuesday", said on Friday, about a plant already watered
    // on Thursday. Moving the record back to Tuesday would hand the gardener a
    // card on Saturday for work they did two days ago.
    const watered = withWatering(barePlanting(), '2027-07-15');
    expect(withWatering(watered, '2027-07-13')).toBe(watered);
  });
});

/**
 * The day the shade over a plant is standing until.
 *
 * The same rule as the watering above, on a field that answers the opposite
 * question: a watering says how long it has been and this says how long the
 * cloth is up for, so the number stored is the card's own last usable day.
 */
describe('the day the shade over a plant is up until', () => {
  it('is absent on a plant nobody has shaded', () => {
    expect(barePlanting().shade_up_until).toBeUndefined();
  });

  it('takes the last day the card that asked for it reached', () => {
    expect(withShadeUp(barePlanting(), '2027-07-20').shade_up_until).toBe('2027-07-20');
  });

  it('moves forward when a longer spell is covered', () => {
    const first = withShadeUp(barePlanting(), '2027-07-20');
    expect(withShadeUp(first, '2027-07-24').shade_up_until).toBe('2027-07-24');
  });

  it('hands the same plant back for a day it already knows', () => {
    const shaded = withShadeUp(barePlanting(), '2027-07-20');
    expect(withShadeUp(shaded, '2027-07-20')).toBe(shaded);
  });

  it('refuses to be pulled backwards by a shorter spell answered later', () => {
    // A spell already covered to the twenty-fourth is not uncovered by an answer
    // about a card that only reached the twentieth.
    const shaded = withShadeUp(barePlanting(), '2027-07-24');
    expect(withShadeUp(shaded, '2027-07-20')).toBe(shaded);
  });

  it('refuses a day that is not a calendar date', () => {
    const space = outdoorSpace();
    expect(() =>
      gardenSpaceSchema.parse({
        ...space,
        containers: [
          {
            id: 'bed',
            kind: 'raised_bed',
            depth_cm: 30,
            volume_l: 200,
            growing_medium: 'raised_bed_mix',
            quantity: 1,
          },
        ],
        plantings: [{ ...barePlanting(), last_watered_on: 'Tuesday' }],
      }),
    ).toThrow();
  });
});
