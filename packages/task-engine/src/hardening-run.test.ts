import { addDays, formatIsoDate, parseIsoDate, type Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { generateCandidates } from './generate.js';
import { hardeningSchedule, plantingAfterHardeningDay } from './hardening.js';
import { contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

/**
 * A day of the hardening-off run being answered, and the run finishing.
 *
 * `hardening_off_days_done` and `last_hardened_off_on` are the two fields the
 * whole family decides from, and until 20 August 2026 nothing in the product
 * ever wrote either. So the run stood on day one for as long as its window
 * lasted: `harden_off.first_day` was released every morning, answered every
 * morning, and the planting-out job behind it was held with "14 of the 14 days
 * of hardening off are still to do" until the season ended. That is finding 6
 * of the walkthrough of that day, and it is why nothing raised under cover in an
 * outdoor garden ever reached the bed.
 *
 * Cherry tomato is the crop, for the reason `hardening.test.ts` uses it: its
 * record states the fourteen days, and in Minneapolis in 2027 the run opens on
 * 21 April and the plants go in on 5 May.
 */

/** The day the run opens for a cherry tomato in Minneapolis in 2027. */
const RUN_OPENS = '2027-04-21';

/** The day the plants go in, once the run behind it is done. */
const PLANTS_GO_IN = '2027-05-05';

/** The fourteen days the record states, which is the run the schedule builds. */
const RUN_DAYS = 14;

/** Seven consecutive dates from one, which is the forecast horizon the engine sees. */
function weekFrom(start: string): readonly string[] {
  const first = parseIsoDate(start);
  return Array.from({ length: 7 }, (_unused, offset) => formatIsoDate(addDays(first, offset)));
}

/** A bought cherry tomato plant, standing where a bought plant stands. */
function boughtPlant(overrides: Partial<Planting> = {}): Planting {
  return planting({
    id: 'p1',
    crop_slug: 'cherry-tomato',
    quantity: 3,
    source: 'seedling',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: RUN_OPENS,
    started_on: RUN_OPENS,
    ...overrides,
  });
}

/** One generation pass over a garden, on one day. */
async function pass(date: string, plantings: readonly Planting[]) {
  const context = await contextAt(date, plantings, { forecast: forecastFrom(weekFrom(date)) });
  return generateCandidates(context);
}

/** Which families a pass produced. */
function familiesOf(result: Awaited<ReturnType<typeof pass>>): readonly string[] {
  return result.candidates.map((candidate) => candidate.family);
}

describe('counting a day of the run onto the plant', () => {
  it('counts the day, and records the day it was', () => {
    const after = plantingAfterHardeningDay(boughtPlant(), RUN_OPENS);

    expect(after.hardening_off_days_done).toBe(1);
    expect(after.last_hardened_off_on).toBe(RUN_OPENS);
  });

  it('counts one day per day, however many times the same answer is read again', () => {
    // The card's window is exactly one day, so one answer is one day of the run.
    // Replaying the whole log has to land where answering one morning at a time
    // lands, which is what makes the fold derived rather than accumulated.
    const once = plantingAfterHardeningDay(boughtPlant(), RUN_OPENS);

    expect(plantingAfterHardeningDay(once, RUN_OPENS)).toBe(once);
  });

  it('never counts a day that would move the run backwards', () => {
    // A job answered late carries the day the gardener says the work happened.
    // A day at or before the last one already counted is that same day, not
    // another one.
    const twoDays = plantingAfterHardeningDay(
      plantingAfterHardeningDay(boughtPlant(), RUN_OPENS),
      '2027-04-22',
    );

    expect(plantingAfterHardeningDay(twoDays, RUN_OPENS)).toBe(twoDays);
    expect(twoDays.hardening_off_days_done).toBe(2);
  });

  it('leaves a plant nobody has started alone', () => {
    const chosen = boughtPlant({ status: 'planned' });

    expect(plantingAfterHardeningDay(chosen, RUN_OPENS)).toBe(chosen);
  });
});

describe('a run answered day by day', () => {
  it('reaches its own end, which nothing in the product could do before', async () => {
    // The run walked exactly as a diligent gardener walks it: one card a day,
    // answered the day it appears. Before this the count never left zero and the
    // day offered was day one on all fourteen mornings.
    let plant = boughtPlant();
    const offered: number[] = [];

    for (let step = 0; step < RUN_DAYS; step += 1) {
      const date = formatIsoDate(addDays(parseIsoDate(RUN_OPENS), step));
      const card = (await pass(date, [plant])).candidates.find(
        (candidate) => candidate.family === 'harden_off',
      );
      if (card === undefined) continue;
      offered.push(Number(card.slot_values['hardening_day'] ?? 1));
      plant = plantingAfterHardeningDay(plant, date);
    }

    expect(plant.hardening_off_days_done).toBe(RUN_DAYS);
    // Day one is its own sentence and carries no `hardening_day` slot, so it
    // reads as 1 here. What matters is that the run never repeats a day.
    expect(offered).toStrictEqual([...offered].sort((left, right) => left - right));
    expect(new Set(offered).size).toBe(offered.length);
    expect(hardeningSchedule(RUN_DAYS)).toHaveLength(RUN_DAYS);
  });

  it('lets the plants go in once the run behind them is done', async () => {
    // The other end of finding 6. The planting-out job reads the same count, so
    // a run that never finished held the plant out of the bed all summer.
    const halfway = boughtPlant({
      hardening_off_days_done: 7,
      last_hardened_off_on: '2027-04-27',
    });
    const finished = boughtPlant({
      hardening_off_days_done: RUN_DAYS,
      last_hardened_off_on: '2027-05-04',
    });

    expect(familiesOf(await pass(PLANTS_GO_IN, [halfway]))).not.toContain('transplant');
    expect(familiesOf(await pass(PLANTS_GO_IN, [finished]))).toContain('transplant');
  });

  it('stops asking once the plants are in the ground', async () => {
    // `vegetative` is what a completed planting-out job enters, and its curated
    // actions do not include hardening off, so the run closes itself.
    const plantedOut = boughtPlant({
      hardening_off_days_done: RUN_DAYS,
      last_hardened_off_on: '2027-05-04',
      current_stage_key: 'vegetative',
      stage_entered_on: PLANTS_GO_IN,
    });

    const families = familiesOf(await pass('2027-05-06', [plantedOut]));
    expect(families).not.toContain('harden_off');
    expect(families).not.toContain('transplant');
  });
});

describe('who the run is for', () => {
  it('is never offered to a plant that was sown where it grows', async () => {
    // Finding 6's basil, which had been in the ground since May and was being
    // asked to come indoors for the night. Hardening off is acclimatising a
    // plant raised under cover to full sun, wind and the night, and a direct
    // sown plant has been meeting all three since it was sown.
    const inTheBed = planting({
      id: 'p1',
      crop_slug: 'basil',
      status: 'active',
      source: 'seed',
      raised_under_cover: false,
      current_stage_key: 'seedling',
      stage_entered_on: '2027-05-01',
    });

    const families = familiesOf(await pass('2027-05-20', [inTheBed]));
    expect(families).not.toContain('harden_off');
    expect(families).not.toContain('transplant');
  });

  it('lets the weather reach a plant that has been standing in the bed', async () => {
    // The other half of the same reading. `isUnderCover` gates watering, frost
    // and heat as well as this family, so a direct-sown plant read as being on a
    // windowsill was one the rain never landed on and the frost never reached.
    const inTheBed = planting({
      id: 'p1',
      crop_slug: 'basil',
      status: 'active',
      source: 'seed',
      raised_under_cover: false,
      current_stage_key: 'seedling',
      stage_entered_on: '2027-05-01',
    });
    const inATray = { ...inTheBed, id: 'p2', raised_under_cover: true };

    expect(familiesOf(await pass('2027-05-20', [inTheBed]))).toContain('water.outdoor');
    expect(familiesOf(await pass('2027-05-20', [inATray]))).not.toContain('water.outdoor');
  });

  it('is still offered to the same crop raised under cover', async () => {
    const inATray = planting({
      id: 'p1',
      crop_slug: 'basil',
      status: 'active',
      source: 'seed',
      raised_under_cover: true,
      current_stage_key: 'seedling',
      stage_entered_on: '2027-04-19',
    });

    expect(familiesOf(await pass('2027-04-21', [inATray]))).toContain('harden_off');
  });

  it('is still offered to a bought plant that says nothing about where it was raised', async () => {
    // Every row written before the field existed carries no answer, and a plant
    // somebody else raised came from under cover whatever its record says about
    // sowing it. `raisedUnderCoverFor` in the app writes exactly this for a
    // bought plant, so the two readings agree.
    const bought = planting({
      id: 'p1',
      crop_slug: 'basil',
      status: 'active',
      source: 'seedling',
      current_stage_key: 'seedling',
      stage_entered_on: '2027-04-19',
    });

    expect(familiesOf(await pass('2027-04-21', [bought]))).toContain('harden_off');
  });
});
