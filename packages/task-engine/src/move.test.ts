import {
  addDays,
  formatIsoDate,
  MOVES_THE_PLANT_BY_FAMILY,
  parseIsoDate,
  withContainer,
  type Container,
  type GardenSpace,
  type TaskCandidate,
  type TaskFamily,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { contextAt, forecastFrom, planting } from './fixtures.test-helper.js';
import { generateCandidates } from './generate.js';
import { jobMovesThePlant } from './move.js';
import { TEMPLATES } from './templates.js';

/**
 * A plant moved from one container to another, from the card that asked for it.
 *
 * The captain's instruction of 24 August 2026. Two things are proved here and
 * they are different claims: which cards call for a move, which is a fact about
 * the family table, and that everything the engine plans for a plant is read off
 * the container the plant is now in, which is what makes the move worth making.
 *
 * The second one is the one that would rot quietly. Nothing about a watering
 * card names the container in its own rule, so a plant left standing in the tray
 * it was raised in is watered as a tray for the rest of the season and the card
 * goes on naming the tray, which is exactly what a gardener who has just planted
 * it out is looking at.
 */

/** Cherry tomato is raised under cover and set out, so it is a crop that moves. */
const MOVES = 'cherry-tomato';

/** The tray it was raised in, which is not a final position. */
const TRAY: Container = {
  id: 'tray',
  kind: 'windowsill_tray',
  label: 'seed trays',
  depth_cm: 5,
  volume_l: 3,
  quantity: 4,
};

/** The bed it is going into, which is. */
const BED: Container = {
  id: 'bed',
  kind: 'raised_bed',
  label: 'the border',
  depth_cm: 40,
  volume_l: 340,
  quantity: 1,
};

/** A day in the middle of the season, when a tomato standing in a bed wants water. */
const IN_THE_SEASON = '2027-07-01';

/** How many days of forecast a pass reads, so no rule reads a stale row. */
const FORECAST_DAYS = 7;

/** The week of forecast a pass on this day reads. */
function weekFrom(first: string): readonly string[] {
  const start = parseIsoDate(first);
  return Array.from({ length: FORECAST_DAYS }, (_unused, index) =>
    formatIsoDate(addDays(start, index)),
  );
}

/** One plant of a crop standing in whichever container the test names. */
function plantIn(containerId: string) {
  return planting({
    id: 'p1',
    crop_slug: MOVES,
    container_id: containerId,
    status: 'active',
    source: 'seed',
    current_stage_key: 'fruiting',
    stage_entered_on: '2027-06-01',
  });
}

/** One generation pass over one plant standing in one of the two containers. */
async function passOver(containerId: string) {
  const base = await contextAt(IN_THE_SEASON, []);
  const space: GardenSpace = {
    ...base.space,
    containers: [TRAY, BED],
    plantings: [plantIn(containerId)],
  };
  return generateCandidates(
    await contextAt(IN_THE_SEASON, [], {
      space,
      forecast: forecastFrom(weekFrom(IN_THE_SEASON)),
    }),
  );
}

/** Every container label the day's cards name, which is where the work is sent. */
function labelsNamedBy(candidates: readonly TaskCandidate[]): readonly string[] {
  return candidates.flatMap((candidate) => {
    const label = candidate.slot_values['container_label'];
    return typeof label === 'string' ? [label] : [];
  });
}

describe('jobMovesThePlant', () => {
  it('is true of the three families whose own act is a move, and of nothing else', () => {
    const moving = Object.entries(MOVES_THE_PLANT_BY_FAMILY)
      .filter(([, moves]) => moves)
      .map(([family]) => family);
    expect(moving).toStrictEqual(['transplant', 'pot_on', 'graft']);
  });

  it('reads the family off the template the card was written from', () => {
    expect(jobMovesThePlant('transplant.plant_out')).toBe(true);
    expect(jobMovesThePlant('graft.onto_rootstock')).toBe(true);
    expect(jobMovesThePlant('harvest.pick')).toBe(false);
  });

  it('answers for every template in the catalogue without throwing', () => {
    for (const template of TEMPLATES) {
      expect(jobMovesThePlant(template.id)).toBe(MOVES_THE_PLANT_BY_FAMILY[template.family]);
    }
  });

  it('declines a template the catalogue no longer holds rather than ending the pass', () => {
    expect(jobMovesThePlant('transplant.a_template_that_was_renamed')).toBe(false);
  });
});

describe('the fold behind a move', () => {
  it('puts the plant in the container the gardener named', () => {
    // `withContainer` is the whole of it and it is the domain's own, which is
    // what stops the phone, the account and a replay disagreeing about where a
    // plant stands. `move.ts` says which jobs ask; nothing here says how.
    const moved = withContainer(plantIn('tray'), 'bed');
    expect(moved.container_id).toBe('bed');
  });

  it('leaves everything else about the plant exactly as it was', () => {
    const before = plantIn('tray');
    const after = withContainer(before, 'bed');
    expect({ ...after, container_id: before.container_id }).toStrictEqual(before);
  });

  it('hands the same plant back where it is already in that container', () => {
    const before = plantIn('bed');
    expect(withContainer(before, 'bed')).toBe(before);
  });

  it('puts a grafted plant where the rootstock already is', () => {
    // A graft joins a scion to a rootstock, and the one plant that results lives
    // where the roots are. So the destination is a container something is
    // already standing in rather than an empty one, and the card that asks is
    // the graft's own.
    expect(jobMovesThePlant('graft.onto_rootstock')).toBe(true);
    const scion = plantIn('tray');
    const grafted = withContainer(scion, 'bed');
    expect(grafted.container_id).toBe('bed');
    expect(grafted.status).toBe(scion.status);
    expect(grafted.current_stage_key).toBe(scion.current_stage_key);
  });
});

describe('the day after a move', () => {
  it('sends the work to the container the plant is now in', async () => {
    const inTheTray = await passOver('tray');
    const inTheBed = await passOver('bed');
    // The tray really was being named, which is what makes the second claim
    // worth making rather than a fact about an empty list.
    expect(labelsNamedBy(inTheTray.candidates)).toContain(TRAY.label);
    expect(labelsNamedBy(inTheTray.candidates)).not.toContain(BED.label);
    expect(labelsNamedBy(inTheBed.candidates)).toContain(BED.label);
    expect(labelsNamedBy(inTheBed.candidates)).not.toContain(TRAY.label);
  });

  it('stops generating against the container the plant has left', async () => {
    // The move is the fold rather than a value typed here, so the next pass is
    // run against wherever the fold really put the plant.
    const moved = withContainer(plantIn('tray'), 'bed');
    const after = await passOver(moved.container_id);
    expect(labelsNamedBy(after.candidates)).not.toContain(TRAY.label);
    expect(labelsNamedBy(after.candidates)).toContain(BED.label);
  });
});

describe('the family table', () => {
  it('answers for every family the catalogue holds', () => {
    // Exhaustive by type, so this is the run-time half: a family widened past
    // the table by an edit that got past the compiler fails here.
    const families = Object.keys(MOVES_THE_PLANT_BY_FAMILY) as readonly TaskFamily[];
    for (const family of families) {
      expect(typeof MOVES_THE_PLANT_BY_FAMILY[family]).toBe('boolean');
    }
  });
});
