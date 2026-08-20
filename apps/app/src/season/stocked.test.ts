import { readinessMarkFor, withSupplyMark } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { seasonFromWire, type Season } from '../day/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import type { AnswerLog } from '../record/answers';
import { chosenGarden, dayAt, firstAcquireJob } from './season.test-helper';
import { stockingsFrom, withStockings } from './stocked';

/**
 * The gardener saying they have the thing, and the garden writing it down.
 *
 * The rule on its own. `season/use-stocked.test.tsx` is the same claim through
 * two real providers and a write to the device, and `packages/task-engine` is
 * where the mark stops a job being raised at all.
 *
 * The fixture is the plan a gardener holds the moment they finish setting up:
 * every planting chosen and nothing in the ground, which is what both paths
 * through the app write. The committed artefact cannot stand in for it, because
 * three of its four plantings are hand-written into the ground and a planting in
 * the ground is one no acquisition job is about.
 *
 * Every identifier is read off the plan rather than typed, because the three
 * files behind the committed season move together and one written here would go
 * stale in silence.
 */

/** The moment the answer was heard, which nothing under test reads. */
const HEARD_AT = '2026-08-18T09:00:00.000Z';

/** The plan a gardener holds right after setting up. */
const CHOSEN: WireSeededSeason = chosenGarden();

/** The seed job it offers, and the plant it is dated against. */
const SEED_JOB = firstAcquireJob(CHOSEN, 'seed');

/** The day every answer below is given on. */
const TODAY = dayAt(0);

/** A log holding one answer to one job. */
function answered(taskId: string, answer: AnswerLog[number]['answer'] = 'done'): AnswerLog {
  const shared = { taskId, answeredOn: TODAY, occurredAt: HEARD_AT } as const;
  return answer === 'done'
    ? [{ ...shared, answer: 'done', effectiveOn: TODAY, source: 'just-now' }]
    : [{ ...shared, answer: 'declined' }];
}

/** What the plan says about one plant and one supply, after a fold. */
function markOn(wire: WireSeededSeason, plantingId: string, supply: 'seed' | 'container'): string {
  const planting = wire.spaces
    .flatMap((space) => space.plantings)
    .find((held) => held.id === plantingId);
  if (planting === undefined) throw new Error('The plan lost the planting.');
  return readinessMarkFor(planting, supply);
}

/** The plan as a drawn season, which is what the rule reads. */
function drawn(wire: WireSeededSeason): Season {
  return seasonFromWire(wire);
}

describe('stockingsFrom', () => {
  it('says nothing at all while nothing has been answered', () => {
    expect(stockingsFrom(drawn(CHOSEN), [])).toStrictEqual([]);
  });

  it('reads the supply off the job the gardener answered', () => {
    const [stocking] = stockingsFrom(drawn(CHOSEN), answered(SEED_JOB.id));
    expect(stocking?.supply).toBe('seed');
    expect(stocking?.plantingIds).toContain(SEED_JOB.planting_id);
  });

  it('says nothing about a job the gardener took back', () => {
    // A Done that was later declined is a job the gardener undid, so it stocks
    // nothing. `completions` is what already reads only the standing answer.
    expect(stockingsFrom(drawn(CHOSEN), answered(SEED_JOB.id, 'declined'))).toStrictEqual([]);
  });

  it('says nothing about an answer to a job that is not an acquisition', () => {
    const sowing = CHOSEN.days
      .flatMap((day) => day.released)
      .find((one) => one.family === 'sow.direct');
    expect(sowing).toBeDefined();
    expect(stockingsFrom(drawn(CHOSEN), answered(String(sowing?.id)))).toStrictEqual([]);
  });

  it('says nothing once the plan already carries the mark', () => {
    // The whole of the idempotence, and it is read off the garden rather than
    // off a record of what has been acted on. A whole log replayed from the
    // beginning reaches the same garden.
    const marked = withStockings(CHOSEN, stockingsFrom(drawn(CHOSEN), answered(SEED_JOB.id)));
    expect(stockingsFrom(drawn(marked), answered(SEED_JOB.id))).toStrictEqual([]);
  });
});

describe('withStockings', () => {
  it('hands the same plan back when there is nothing to mark', () => {
    expect(withStockings(CHOSEN, [])).toBe(CHOSEN);
  });

  it('writes the mark the engine reads', () => {
    const marked = withStockings(CHOSEN, stockingsFrom(drawn(CHOSEN), answered(SEED_JOB.id)));
    expect(markOn(marked, String(SEED_JOB.planting_id), 'seed')).toBe('have_it');
  });

  it('leaves every other supply on the same plant alone', () => {
    const marked = withStockings(CHOSEN, stockingsFrom(drawn(CHOSEN), answered(SEED_JOB.id)));
    expect(markOn(marked, String(SEED_JOB.planting_id), 'container')).toBe('not_said');
  });

  it('leaves a mark the gardener already gave about something else standing', () => {
    const said: WireSeededSeason = {
      ...CHOSEN,
      spaces: CHOSEN.spaces.map((space) => ({
        ...space,
        plantings: space.plantings.map((planting) =>
          planting.id === SEED_JOB.planting_id
            ? withSupplyMark(planting, 'container', 'have_it')
            : planting,
        ),
      })),
    };
    const marked = withStockings(said, stockingsFrom(drawn(said), answered(SEED_JOB.id)));
    expect(markOn(marked, String(SEED_JOB.planting_id), 'container')).toBe('have_it');
    expect(markOn(marked, String(SEED_JOB.planting_id), 'seed')).toBe('have_it');
  });

  it('marks every plant the one job spoke for', () => {
    // A crop's seed is bought once however many sowings of it are planned, so a
    // fold that marked only the plant the job names would leave the plant beside
    // it keeping the job alive on its own.
    const stockings = stockingsFrom(drawn(CHOSEN), answered(SEED_JOB.id));
    const marked = withStockings(CHOSEN, stockings);
    for (const plantingId of stockings[0]?.plantingIds ?? []) {
      expect(markOn(marked, plantingId, 'seed')).toBe('have_it');
    }
  });
});
