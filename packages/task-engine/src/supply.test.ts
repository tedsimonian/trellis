import { formatIsoDate, withSupplyMark, type Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { generateCandidates } from './generate.js';
import {
  acquireRuleId,
  plantingAfterAcquiring,
  plantingsCoveredBy,
  supplyAcquiredBy,
  supplyGroupKey,
} from './supply.js';
import { contextAt, planting } from './fixtures.test-helper.js';

/**
 * A supply the gardener says they have, and the job that stops asking for it.
 *
 * The acquisition rule has read `supply_marks` off the planting since the family
 * was built, and until 20 August 2026 nothing in the product ever wrote one, so
 * the reading was never exercised against a real garden. These are the four
 * cases the fault named: marked, unmarked, said and then unsaid, and two
 * plantings sharing one packet.
 *
 * The dates are the same ones `acquire.test.ts` works out, and the reason is the
 * same: the radish sowing window opens on 24 March, so the seed job opens
 * twenty eight days before that.
 */

/** The first day the radish seed job is offered. */
const RADISH_LIST_OPENS = '2027-02-24';

/**
 * The day the gardener comes home with the plants.
 *
 * `data/fixtures/minneapolis-bought-plants.yaml`'s own day, which is the day the
 * courgette's hardening-off run opens and therefore the day `plantNeeds` dates
 * the job the gardener answered against.
 */
const COLLECTED_ON = '2027-04-19';

/** Every acquisition candidate of one supply a pass produced. */
function acquisitionsOf(context: GenerationContext, supply: string) {
  return generateCandidates(context).candidates.filter(
    (candidate) => candidate.rule_id === acquireRuleId(supply as never),
  );
}

/** A radish planting, planned and unmarked, which is where every gardener starts. */
function radish(id: string, overrides: Partial<Planting> = {}): Planting {
  return planting({ id, crop_slug: 'radish', ...overrides });
}

describe('the mark the acquisition rule reads', () => {
  it('raises the seed job while nobody has said anything', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [radish('p1')]);
    expect(acquisitionsOf(context, 'seed')).toHaveLength(1);
  });

  it('raises nothing once the gardener says they have it', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [
      withSupplyMark(radish('p1'), 'seed', 'have_it'),
    ]);
    expect(acquisitionsOf(context, 'seed')).toStrictEqual([]);
  });

  it('raises it again when the gardener takes that back', async () => {
    // The other half of the same claim, and the one that says the mark is the
    // state rather than a record of a card having been answered. A gardener who
    // finds the packet empty says so, and the job is real again.
    const context = await contextAt(RADISH_LIST_OPENS, [
      withSupplyMark(withSupplyMark(radish('p1'), 'seed', 'have_it'), 'seed', 'need_it'),
    ]);
    expect(acquisitionsOf(context, 'seed')).toHaveLength(1);
  });

  it('goes on asking while need it stands, which is what it means', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [
      withSupplyMark(radish('p1'), 'seed', 'need_it'),
    ]);
    const [seed] = acquisitionsOf(context, 'seed');
    expect(seed).toBeDefined();
    expect(formatIsoDate(seed!.window_start)).toBe(RADISH_LIST_OPENS);
  });

  it('leaves a supply the mark is not about alone', async () => {
    // A mark is per plant and per supply. Saying the pot is here says nothing
    // about the seed going in it, and reading the two as one answer would close
    // a job nobody had dealt with.
    const context = await contextAt(RADISH_LIST_OPENS, [
      withSupplyMark(radish('p1'), 'container', 'have_it'),
    ]);
    expect(acquisitionsOf(context, 'seed')).toHaveLength(1);
  });
});

describe('two sowings of one crop', () => {
  it('are one job, because a packet of seed is bought once', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [radish('p1'), radish('p2')]);
    expect(acquisitionsOf(context, 'seed')).toHaveLength(1);
  });

  it('are both what that one job speaks for', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [radish('p1'), radish('p2')]);
    const [seed] = acquisitionsOf(context, 'seed');
    expect(
      plantingsCoveredBy(context.space, seed!.planting_id!, 'seed').map((one) => one.id),
    ).toStrictEqual(['p1', 'p2']);
  });

  it('go on asking while only one of them is marked', async () => {
    // The heart of the per-planting versus per-supply question. The job is one
    // job about the crop, so marking the plant it happens to name and leaving
    // the plant beside it would have the job raise itself again the next
    // morning on behalf of the other one.
    const context = await contextAt(RADISH_LIST_OPENS, [
      withSupplyMark(radish('p1'), 'seed', 'have_it'),
      radish('p2'),
    ]);
    expect(acquisitionsOf(context, 'seed')).toHaveLength(1);
  });

  it('stop asking once both are marked', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [
      withSupplyMark(radish('p1'), 'seed', 'have_it'),
      withSupplyMark(radish('p2'), 'seed', 'have_it'),
    ]);
    expect(acquisitionsOf(context, 'seed')).toStrictEqual([]);
  });
});

describe('what one acquisition job is about', () => {
  it('is the crop for seed, a plant and a support', () => {
    const one = radish('p1', { container_id: 'bed-a' });
    const two = radish('p2', { container_id: 'bed-b' });
    for (const supply of ['seed', 'plant', 'support'] as const) {
      expect(supplyGroupKey(one, supply)).toBe(supplyGroupKey(two, supply));
    }
  });

  it('is the container for a fill, because two crops in one bed fill it once', () => {
    const one = radish('p1', { container_id: 'bed-a' });
    const two = planting({ id: 'p2', crop_slug: 'basil', container_id: 'bed-a' });
    const apart = radish('p3', { container_id: 'bed-b' });
    expect(supplyGroupKey(one, 'growing_medium')).toBe(supplyGroupKey(two, 'growing_medium'));
    expect(supplyGroupKey(one, 'growing_medium')).not.toBe(supplyGroupKey(apart, 'growing_medium'));
  });

  it('never covers a plant that could not want the thing', async () => {
    // A plant somebody else raised needs no seed, and a plant grown from seed is
    // not a plant anybody buys. Marking one off for the other would be the
    // product writing down an answer the gardener never gave.
    const context = await contextAt(RADISH_LIST_OPENS, [
      radish('p1'),
      radish('p2', { source: 'seedling' }),
    ]);
    expect(plantingsCoveredBy(context.space, 'p1', 'seed').map((one) => one.id)).toStrictEqual([
      'p1',
    ]);
  });

  it('never covers a plant already in the ground, because the job was not about it', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [
      radish('p1'),
      radish('p2', { status: 'active' }),
    ]);
    expect(plantingsCoveredBy(context.space, 'p1', 'seed').map((one) => one.id)).toStrictEqual([
      'p1',
    ]);
  });

  it('covers nothing at all where no plant answers to the name', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [radish('p1')]);
    expect(plantingsCoveredBy(context.space, 'no-such-plant', 'seed')).toStrictEqual([]);
  });
});

describe('reading a supply back off a job', () => {
  it('answers the supply the rule that wrote it emitted', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [radish('p1')]);
    const [seed] = acquisitionsOf(context, 'seed');
    expect(supplyAcquiredBy(seed!)).toBe('seed');
  });

  it('answers nothing for a job that is not an acquisition', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [radish('p1')]);
    const other = generateCandidates(context).candidates.find(
      (candidate) => candidate.family !== 'acquire',
    );
    expect(other === undefined ? null : supplyAcquiredBy(other)).toBeNull();
  });
});

describe('the plant itself arriving', () => {
  /** A bought courgette, chosen and not yet collected, which is where this begins. */
  function bought(overrides: Partial<Planting> = {}): Planting {
    return planting({
      id: 'p1',
      crop_slug: 'courgette',
      source: 'seedling',
      current_stage_key: 'seedling',
      ...overrides,
    });
  }

  it('puts the plant in the garden on the day the gardener says it came', () => {
    // The 223 days of silence, in one assertion. A plant somebody else raised is
    // offered no sowing job, so before this nothing anywhere carried it out of
    // `planned` and every rule that could have spoken about it was gated shut.
    const started = plantingAfterAcquiring(bought(), 'plant', COLLECTED_ON);

    expect(started.status).toBe('active');
    expect(started.started_on).toBe(COLLECTED_ON);
  });

  it('counts the rest of the spine from that day and not from the day it was chosen', () => {
    // The plant arrived weeks after the gardener picked it out, so the day they
    // picked it out says nothing about the plant. Every `elapsed_days` gate
    // below the stage it stands on counts from `stage_entered_on`.
    expect(plantingAfterAcquiring(bought(), 'plant', COLLECTED_ON).stage_entered_on).toBe(
      COLLECTED_ON,
    );
  });

  it('leaves the stage exactly where the beginning parked it', () => {
    // Sowing and germination have already happened to a bought plant, so what
    // crosses is the status and the two dates and never the spelling of the key.
    expect(plantingAfterAcquiring(bought(), 'plant', COLLECTED_ON).current_stage_key).toBe(
      'seedling',
    );
  });

  it('moves nothing on the second reading of the same answer', () => {
    // The status is the whole of the idempotence, exactly as it is for
    // `plantingAfterSowing`, so a whole answer log can be replayed from the
    // beginning without a plant starting twice on a later day.
    const started = plantingAfterAcquiring(bought(), 'plant', COLLECTED_ON);
    expect(plantingAfterAcquiring(started, 'plant', '2027-05-01')).toBe(started);
  });

  it('leaves a plant grown from seed alone, because nobody buys one', () => {
    expect(plantingAfterAcquiring(bought({ source: 'seed' }), 'plant', COLLECTED_ON).status).toBe(
      'planned',
    );
  });

  it('leaves the plant where it is for every other thing the gardener gets', () => {
    // A packet of seed, a bag of compost, a pot and a stake are all things that
    // arrive without a plant arriving with them.
    for (const supply of ['seed', 'growing_medium', 'container', 'support'] as const) {
      expect(plantingAfterAcquiring(bought(), supply, COLLECTED_ON).status).toBe('planned');
    }
  });
});
