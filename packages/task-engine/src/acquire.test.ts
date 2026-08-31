import {
  SOWING_LOOKAHEAD_DAYS,
  dayAndShortMonth,
  formatIsoDate,
  type GardenSpace,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { ACQUISITION_LEAD_DAYS, IN_HAND_LEAD_DAYS } from './acquire.js';
import type { GenerationContext } from './context.js';
import { generateCandidates } from './generate.js';
import { synthesise } from './synthesise.js';
import { TEMPLATES } from './templates.js';
import { IMPERIAL_UNITS, METRIC_UNITS, contextAt, planting } from './fixtures.test-helper.js';

/*
 * The dates every assertion below rests on, worked once here.
 *
 * Minneapolis: the average last frost is 21 April and the ninth-in-ten date is
 * 3 May. Radish sows outdoors four weeks before the average, so 24 March. Basil
 * is very tender, so both its dates hang off 3 May: six weeks under cover
 * before it is set out, so 22 March, or straight outdoors on 3 May.
 *
 * The lead time then runs backwards from each of those. The seed has to be
 * here a fortnight before the sowing, and the task opens a fortnight before
 * that.
 */

/** The day the radish sowing window opens. */
const RADISH_SOWS_ON = '2027-03-24';

/** Fourteen days before it: the last day the radish seed can arrive. */
const RADISH_SEED_BY = '2027-03-10';

/** Twenty eight days before it: the first day the task is offered. */
const RADISH_LIST_OPENS = '2027-02-24';

/** The day basil could first be sown under cover. */
const BASIL_SOWS_ON = '2027-03-22';

/** Fourteen days before it. */
const BASIL_SEED_BY = '2027-03-08';

/**
 * The day a cherry tomato goes into the ground, which is the day its stake does.
 *
 * Two weeks after the average last frost, and the record's own figure is later
 * than the ninth-in-ten date, so 5 May. The stake is dated against this and not
 * against the sowing, which is under cover in March.
 */
const TOMATO_PLANTS_OUT_ON = '2027-05-05';

/** Fourteen days before it: the last day the stake can arrive. */
const TOMATO_SUPPORT_BY = '2027-04-21';

/** Twenty eight days before it: the first day the task is offered. */
const TOMATO_SUPPORT_LIST_OPENS = '2027-04-07';

/** The volume of the one container the fixture space has, in litres. */
const FIXTURE_CONTAINER_LITRES = 340;

/** Every acquisition candidate a pass produced, in generation order. */
function acquisitions(context: GenerationContext) {
  return generateCandidates(context).candidates.filter(
    (candidate) => candidate.family === 'acquire',
  );
}

/** The acquisition candidates of one template. */
function acquisitionsOf(context: GenerationContext, templateId: string) {
  return acquisitions(context).filter((candidate) => candidate.template_id === templateId);
}

/** Every reason an acquisition rule gave for producing nothing. */
function acquisitionHolds(context: GenerationContext): readonly string[] {
  return generateCandidates(context)
    .held.filter((item) => item.family === 'acquire')
    .map((item) => item.reason);
}

/** The same space with its one container changed, for the tests that are about the container. */
function withContainer(
  context: GenerationContext,
  changes: Partial<GardenSpace['containers'][number]>,
): GenerationContext {
  const space: GardenSpace = {
    ...context.space,
    containers: context.space.containers.map((container) => ({ ...container, ...changes })),
  };
  return { ...context, space };
}

describe('what an acquisition task is dated against', () => {
  it('opens the whole lead time before the job that needs the thing', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [
      planting({ id: 'p1', crop_slug: 'radish' }),
    ]);
    const [seed] = acquisitionsOf(context, 'acquire.seed');

    expect(seed).toBeDefined();
    expect(formatIsoDate(seed!.window_start)).toBe(RADISH_LIST_OPENS);
    // Not a round number chosen to look safe. Two figures that already existed,
    // added: the fortnight the gardener gets to find the thing, and the
    // fortnight of sowing lookahead before which it has to be here.
    expect(ACQUISITION_LEAD_DAYS).toBe(IN_HAND_LEAD_DAYS + 14);
    expect(IN_HAND_LEAD_DAYS).toBe(SOWING_LOOKAHEAD_DAYS);
  });

  it('closes on the day the thing has to be here, and says that date in the task', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [
      planting({ id: 'p1', crop_slug: 'radish' }),
    ]);
    const [seed] = acquisitionsOf(context, 'acquire.seed');

    expect(formatIsoDate(seed!.window_end)).toBe(RADISH_SEED_BY);
    expect(seed!.slot_values['needed_by']).toBe(dayAndShortMonth(RADISH_SEED_BY));
  });

  it('is genuinely earlier than the job it feeds, and not merely earlier than the sowing', async () => {
    // The whole point of the family, as one assertion. On the day the
    // acquisition task opens, the engine will not yet mention the sowing at
    // all: it is four weeks out and the sowing lookahead is two.
    const context = await contextAt(RADISH_LIST_OPENS, [
      planting({ id: 'p1', crop_slug: 'radish' }),
    ]);
    const { candidates, held } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.template_id === 'acquire.seed')).toBe(true);
    expect(candidates.some((candidate) => candidate.family === 'sow.direct')).toBe(false);
    expect(held.find((item) => item.family === 'sow.direct')?.reason).toContain(RADISH_SOWS_ON);
  });

  it('has the sowing task waiting on the very day the seed had to arrive', async () => {
    // The other half of the same claim. The window closes exactly where the
    // sowing task starts being offered, so a gardener who acted on it is never
    // shown a job they cannot do.
    const context = await contextAt(RADISH_SEED_BY, [planting({ id: 'p1', crop_slug: 'radish' })]);
    const { candidates } = generateCandidates(context);

    expect(candidates.some((candidate) => candidate.family === 'sow.direct')).toBe(true);
  });

  it('says nothing until the lead time begins', async () => {
    const context = await contextAt('2027-02-23', [planting({ id: 'p1', crop_slug: 'radish' })]);

    expect(acquisitionsOf(context, 'acquire.seed')).toHaveLength(0);
    expect(acquisitionHolds(context).join(' ')).toContain(RADISH_LIST_OPENS);
  });

  it('hands over to the other deadline the day after the sowing appears', async () => {
    // The lead-time promise is spent on 10 March, which is the day the sowing
    // job first stands. From the 11th the seed is dated against the far end of
    // the same window instead of going quiet. `acquire-mid-window.test.ts`
    // holds the whole of that behaviour; this is the handover itself.
    const context = await contextAt('2027-03-11', [planting({ id: 'p1', crop_slug: 'radish' })]);

    expect(acquisitionsOf(context, 'acquire.seed')).toHaveLength(0);
    expect(acquisitionsOf(context, 'acquire.seed.sowing_open')).toHaveLength(1);
    expect(acquisitionHolds(context)).toHaveLength(0);
  });

  it('dates seed against the next sowing the gardener could still take', async () => {
    // Basil can be started under cover in March or sown outdoors in May. On 15
    // April the March chance has gone and the May one has not, and it is the
    // May one the seed is still being bought for.
    const context = await contextAt('2027-04-15', [planting({ id: 'p1', crop_slug: 'basil' })]);
    const [seed] = acquisitionsOf(context, 'acquire.seed');

    expect(seed?.slot_values['needed_by']).toBe(dayAndShortMonth('2027-04-19'));
  });
});

describe('how an acquisition task groups', () => {
  it('raises one seed job for a crop however many sowings of it are planned', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [
      planting({ id: 'p1', crop_slug: 'radish', quantity: 40 }),
      planting({ id: 'p2', crop_slug: 'radish', quantity: 12 }),
      planting({ id: 'p3', crop_slug: 'radish', quantity: 8 }),
    ]);
    const seed = acquisitionsOf(context, 'acquire.seed');

    // One job about the radish seed, not three cards about three sowings.
    expect(seed).toHaveLength(1);
    // And it counts every plant of that crop the space has planned, because
    // seed bought once covers the season.
    expect(seed[0]?.slot_values['plant_count']).toBe(60);
  });

  it('raises one fill job for a container however many crops sit in it', async () => {
    const context = await contextAt('2027-03-01', [
      planting({ id: 'p1', crop_slug: 'radish' }),
      planting({ id: 'p2', crop_slug: 'basil' }),
    ]);
    const fill = acquisitionsOf(context, 'acquire.growing_medium');

    expect(fill).toHaveLength(1);
    // The container's own volume, counted once. Counting it per planting would
    // have the gardener buy the same bed's worth of fill twice.
    expect(fill[0]?.slot_values['medium_volume']).toBe(FIXTURE_CONTAINER_LITRES);
    // Dated against the earlier of the two sowings the container is waiting on.
    expect(fill[0]?.slot_values['needed_by']).toBe(dayAndShortMonth(BASIL_SEED_BY));
  });

  it('keeps the seed job and the fill job apart on the same planting', async () => {
    const context = await contextAt('2027-03-01', [planting({ id: 'p1', crop_slug: 'basil' })]);
    const both = acquisitions(context);

    expect(both.map((candidate) => candidate.template_id).sort()).toEqual([
      'acquire.growing_medium',
      'acquire.seed',
    ]);
    // Two jobs about one planting on one day, so their identifiers have to differ.
    expect(new Set(both.map((candidate) => candidate.id)).size).toBe(2);
  });

  it('dates the fill against the sowing it is waiting on', async () => {
    const context = await contextAt('2027-03-01', [planting({ id: 'p1', crop_slug: 'basil' })]);
    const [fill] = acquisitionsOf(context, 'acquire.growing_medium');

    expect(formatIsoDate(fill!.window_end)).toBe(BASIL_SEED_BY);
    expect(BASIL_SOWS_ON).toBe('2027-03-22');
  });
});

describe('the support a fruiting crop will need', () => {
  it('dates the support against the day the plant goes in, not the day it was sown', async () => {
    // The whole point of the rule. A cherry tomato is sown under cover in
    // March, and dating the stake against that would put the task on the list
    // seven weeks before there is anything to hold up.
    const context = await contextAt(TOMATO_SUPPORT_LIST_OPENS, [
      planting({ id: 'p1', crop_slug: 'cherry-tomato' }),
    ]);
    const [support] = acquisitionsOf(context, 'acquire.support');

    expect(support).toBeDefined();
    expect(support!.slot_values['needed_by']).toBe(dayAndShortMonth(TOMATO_SUPPORT_BY));
    expect(support!.justification.crop_fields).toContain(
      'sowing.transplant_weeks_relative_to_last_frost',
    );
  });

  it('is on the list before the plant goes in, which is what before it is needed means', async () => {
    const context = await contextAt(TOMATO_SUPPORT_LIST_OPENS, [
      planting({ id: 'p1', crop_slug: 'cherry-tomato' }),
    ]);
    const [support] = acquisitionsOf(context, 'acquire.support');

    expect(formatIsoDate(support!.window_end) < TOMATO_PLANTS_OUT_ON).toBe(true);
  });

  it('says nothing until the lead time begins', async () => {
    const context = await contextAt('2027-04-06', [
      planting({ id: 'p1', crop_slug: 'cherry-tomato' }),
    ]);

    expect(acquisitionsOf(context, 'acquire.support')).toHaveLength(0);
    expect(acquisitionHolds(context).some((reason) => reason.includes('stake'))).toBe(true);
  });

  it('asks for nothing on a crop that stands up on its own', async () => {
    const context = await contextAt('2027-02-24', [planting({ id: 'p1', crop_slug: 'radish' })]);

    expect(acquisitionsOf(context, 'acquire.support')).toHaveLength(0);
  });

  it('raises one job for a crop however many plantings of it are planned', async () => {
    const context = await contextAt(TOMATO_SUPPORT_LIST_OPENS, [
      planting({ id: 'p1', crop_slug: 'cherry-tomato', quantity: 4 }),
      planting({ id: 'p2', crop_slug: 'cherry-tomato', quantity: 3 }),
    ]);
    const supports = acquisitionsOf(context, 'acquire.support');

    expect(supports).toHaveLength(1);
    expect(supports[0]?.slot_values['plant_count']).toBe(7);
  });

  it('asks for nothing the gardener says they already have', async () => {
    const context = await contextAt(TOMATO_SUPPORT_LIST_OPENS, [
      planting({
        id: 'p1',
        crop_slug: 'cherry-tomato',
        supply_marks: [{ supply: 'support', mark: 'have_it' }],
      }),
    ]);

    expect(acquisitionsOf(context, 'acquire.support')).toHaveLength(0);
  });
});

describe('what the gardener has already said', () => {
  it('asks for nothing the gardener says they have', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [
      planting({
        id: 'p1',
        crop_slug: 'radish',
        supply_marks: [
          { supply: 'seed', mark: 'have_it' },
          { supply: 'growing_medium', mark: 'have_it' },
        ],
      }),
    ]);

    expect(acquisitions(context)).toHaveLength(0);
  });

  it('still asks when the gardener has not said, because unknown is not fine', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [
      planting({ id: 'p1', crop_slug: 'radish', supply_marks: [] }),
    ]);

    expect(acquisitionsOf(context, 'acquire.seed')).toHaveLength(1);
  });

  it('treats a container that records its fill as one that is filled', async () => {
    const base = await contextAt('2027-03-01', [planting({ id: 'p1', crop_slug: 'basil' })]);
    const context = withContainer(base, { growing_medium: 'raised_bed_mix' });

    expect(acquisitionsOf(context, 'acquire.growing_medium')).toHaveLength(0);
    expect(acquisitionsOf(context, 'acquire.seed')).toHaveLength(1);
  });

  it('treats a container the gardener said is already filled as filled', async () => {
    const base = await contextAt('2027-03-01', [planting({ id: 'p1', crop_slug: 'basil' })]);
    const context = withContainer(base, { already_filled: true });

    // The gardener's own answer, given when they added the container. It is a
    // different question from what is in it, and it is the one that stops the
    // product asking somebody to go and fill a bed that has been full since
    // March; see `0036_whether_a_container_is_already_filled.sql`.
    expect(acquisitionsOf(context, 'acquire.growing_medium')).toHaveLength(0);
    expect(acquisitionsOf(context, 'acquire.seed')).toHaveLength(1);
  });

  it('still asks a container the gardener said is not filled', async () => {
    const base = await contextAt('2027-03-01', [planting({ id: 'p1', crop_slug: 'basil' })]);
    const context = withContainer(base, { already_filled: false });

    expect(acquisitionsOf(context, 'acquire.growing_medium')).toHaveLength(1);
  });

  it('still asks a container written before anybody could be asked', async () => {
    const base = await contextAt('2027-03-01', [planting({ id: 'p1', crop_slug: 'basil' })]);
    const context = withContainer(base, { already_filled: undefined });

    // Absent is nobody having said rather than an answer, so it raises the job
    // exactly as every garden written before the column existed already did.
    expect(acquisitionsOf(context, 'acquire.growing_medium')).toHaveLength(1);
  });

  it('states no quantity for a container whose volume nobody recorded', async () => {
    const base = await contextAt('2027-03-01', [planting({ id: 'p1', crop_slug: 'basil' })]);
    const context = withContainer(base, { volume_l: undefined });

    // Silence rather than an invented figure, which is the rule everywhere else
    // in this engine.
    expect(acquisitionsOf(context, 'acquire.growing_medium')).toHaveLength(0);
  });

  it('never asks for garden soil, because the ground is not something to obtain', async () => {
    const base = await contextAt('2027-03-01', [planting({ id: 'p1', crop_slug: 'basil' })]);
    const context = withContainer(base, { kind: 'ground' });

    expect(acquisitionsOf(context, 'acquire.growing_medium')).toHaveLength(0);
  });

  it('asks nothing about a planting that is already in the ground', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [
      planting({ id: 'p1', crop_slug: 'radish', status: 'active', current_stage_key: 'seedling' }),
    ]);

    expect(acquisitions(context)).toHaveLength(0);
  });
});

describe('what an acquisition task says', () => {
  it('names the item and the quantity in the gardener s own units', async () => {
    const context = await contextAt('2027-03-01', [planting({ id: 'p1', crop_slug: 'basil' })]);
    const [fill] = acquisitionsOf(context, 'acquire.growing_medium');
    const at = context.at;

    const metric = synthesise(fill!, at, METRIC_UNITS);
    const imperial = synthesise(fill!, at, IMPERIAL_UNITS);

    expect(metric.headline).toBe('Find raised bed mix for the basil');
    expect(metric.card_body).toContain('340 litres');
    // The same stored figure, read the other way. Nothing about the task
    // changed except the setting, which is what storing the number rather than
    // the sentence buys.
    expect(imperial.card_body).toContain('89.8 gallons');
    expect(fill!.slot_values['medium_volume']).toBe(FIXTURE_CONTAINER_LITRES);
  });

  it('names the quantity of seed as a count of plants', async () => {
    const context = await contextAt(RADISH_LIST_OPENS, [
      planting({ id: 'p1', crop_slug: 'radish', quantity: 40 }),
    ]);
    const [seed] = acquisitionsOf(context, 'acquire.seed');
    const task = synthesise(seed!, context.at, METRIC_UNITS);

    expect(task.headline).toBe('Find seed for the radish');
    expect(task.card_body).toContain('40 plants');
    expect(task.card_body).toContain(dayAndShortMonth(RADISH_SEED_BY));
  });

  it('names the support and counts one for every plant', async () => {
    const context = await contextAt(TOMATO_SUPPORT_LIST_OPENS, [
      planting({ id: 'p1', crop_slug: 'cherry-tomato', quantity: 6 }),
    ]);
    const [support] = acquisitionsOf(context, 'acquire.support');
    const task = synthesise(support!, context.at, METRIC_UNITS);

    expect(task.headline).toBe('Find a stake for the cherry tomato');
    expect(task.card_body).toContain('6 plants');
    expect(task.card_body).toContain(dayAndShortMonth(TOMATO_SUPPORT_BY));
    expect(support!.justification.crop_fields).toContain('suitability.support_required');
  });

  it('names no price, no shop and no link, in any template the product has', () => {
    // Design system amendment A10, as a gate rather than as a note. The product
    // says what is needed and by when; where it comes from is the gardener's
    // business, and the acquisition family is the one that would be tempted.
    const forbidden =
      /\b(buy|buys|buying|bought|purchase|purchased|price|prices|priced|cost|costs|shop|shops|store|stores|vendor|vendors|supplier|suppliers|seller|sellers|retailer|retailers|checkout|https?)\b/i;

    for (const template of TEMPLATES) {
      const copy = [template.headline, template.card_body, template.instructions].join('\n');
      expect(copy, `${template.id} names where to get something`).not.toMatch(forbidden);
    }
  });
});
