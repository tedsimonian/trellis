import {
  TASK_FAMILY_VALUES,
  WATERS_THE_PLANT_BY_FAMILY,
  watersThePlant,
  type Planting,
  type TaskCandidate,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { contextAt, planting } from './fixtures.test-helper.js';
import { generateCandidates } from './generate.js';
import { validateCandidates } from './validate.js';
import { lastWateredAcross, plantingAfterWatering } from './watering.js';

/**
 * A plant that has just been watered, and the card that does not come back.
 *
 * The fault this covers was measured on 21 August 2026 over the committed 245
 * day recording: a bush bean walked alone outdoors was handed 58 watering cards
 * between 15 April and 31 August, 24 of them on the morning after one was
 * answered, on a record that asks for water every three days. An aubergine under
 * glass was handed 214 over the same recording, 207 of them on the morning after
 * the last. `waterOutdoorHold` and `ruleWaterGreenhouse` had held the card back
 * on `planting.last_watered_on` since they were written, and nothing anywhere in
 * the product wrote that field.
 *
 * The dates are the crop record's own. A cherry tomato at `vegetative` states a
 * cadence of three days, so a plant watered yesterday is held and a plant
 * watered four days ago is not.
 */

/** A day in the middle of the season, when a tomato is standing outdoors. */
const MIDSUMMER = '2027-07-15';

/** What a cherry tomato's `vegetative` stage states for `task_cadence_days`. */
const TOMATO_CADENCE_DAYS = 3;

/** Yesterday, which is inside that cadence. */
const YESTERDAY = '2027-07-14';

/** Four days back, which is outside it. */
const FOUR_DAYS_AGO = '2027-07-11';

/** A cherry tomato standing where its record asks for watering. */
function thirstyTomato(overrides: Partial<Planting> = {}): Planting {
  return planting({
    id: 'p-tomato',
    crop_slug: 'cherry-tomato',
    status: 'active',
    current_stage_key: 'vegetative',
    stage_entered_on: '2027-06-20',
    started_on: '2027-04-01',
    ...overrides,
  });
}

/** Every candidate of one family a pass released, which is generation and validation. */
function released(context: GenerationContext, family: string): readonly TaskCandidate[] {
  const { candidates } = generateCandidates(context);
  return validateCandidates(context, candidates).validated.filter((one) => one.family === family);
}

describe('the table a new task family has to answer', () => {
  it('covers every family in the catalogue, so none can be added without an answer', () => {
    expect(Object.keys(WATERS_THE_PLANT_BY_FAMILY).sort()).toStrictEqual(
      [...TASK_FAMILY_VALUES].sort(),
    );
  });

  it('names all three watering families and nothing else', () => {
    const watering = TASK_FAMILY_VALUES.filter(watersThePlant);
    expect([...watering].sort()).toStrictEqual([
      'water.greenhouse',
      'water.indoor',
      'water.outdoor',
    ]);
  });

  it('does not read planting out as a watering, however wet the job is', () => {
    // A gardener settling a transplant in has watered it, and answering that
    // card is a statement about the move rather than about the plant's next
    // drink. Reading it as one would let the plant go a whole cadence dry.
    expect(watersThePlant('transplant')).toBe(false);
    expect(watersThePlant('sow.direct')).toBe(false);
  });
});

describe('what the plant records about a watering', () => {
  it('records nothing at all for a job that is not one', () => {
    // The same plant back rather than a copy, because a caller folds every
    // answer through here without asking first.
    const plant = thirstyTomato();
    const picked = plantingAfterWatering(plant, 'harvest', MIDSUMMER);
    expect(picked).toBe(plant);
    expect(picked.last_watered_on).toBeUndefined();
  });

  it('records the day the plant got water', () => {
    const watered = plantingAfterWatering(thirstyTomato(), 'water.outdoor', MIDSUMMER);
    expect(watered.last_watered_on).toBe(MIDSUMMER);
  });

  it('takes the later day when the plant is watered again', () => {
    // The whole difference from a one-time job, which keeps its first day. This
    // field answers "how long has it been", so a later watering is a new answer
    // to that question rather than a duplicate of the old one.
    const first = plantingAfterWatering(thirstyTomato(), 'water.outdoor', FOUR_DAYS_AGO);
    expect(plantingAfterWatering(first, 'water.outdoor', MIDSUMMER).last_watered_on).toBe(
      MIDSUMMER,
    );
  });

  it('reads a greenhouse watering and an indoor one as the same fact', () => {
    expect(
      plantingAfterWatering(thirstyTomato(), 'water.greenhouse', MIDSUMMER).last_watered_on,
    ).toBe(MIDSUMMER);
    expect(plantingAfterWatering(thirstyTomato(), 'water.indoor', MIDSUMMER).last_watered_on).toBe(
      MIDSUMMER,
    );
  });

  it('is the day the work happened and not the day it was heard', () => {
    // A card answered late carries the day the gardener says they watered, which
    // is the day the cadence has to be counted from and the same day the server
    // derives off `task_status_events.effective_at`.
    const late = plantingAfterWatering(thirstyTomato(), 'water.outdoor', FOUR_DAYS_AGO);
    expect(late.last_watered_on).toBe(FOUR_DAYS_AGO);
  });
});

describe('the day the water last went over a bed', () => {
  it('is the most recent day any plant of the group carries', () => {
    // The latest and not the earliest, because the question the hold asks is
    // how long it has been. `shadeStandingUntil` takes the furthest day one
    // field along, for the same reason.
    expect(
      lastWateredAcross([
        thirstyTomato({ id: 'a', last_watered_on: FOUR_DAYS_AGO }),
        thirstyTomato({ id: 'b', last_watered_on: YESTERDAY }),
      ]),
    ).toBe(YESTERDAY);
  });

  it('reads past a plant nobody has said anything about', () => {
    // A batch sown into the bed after it was watered carries no day of its own
    // and must not pull the group's answer back to nothing.
    expect(
      lastWateredAcross([
        thirstyTomato({ id: 'a' }),
        thirstyTomato({ id: 'b', last_watered_on: YESTERDAY }),
      ]),
    ).toBe(YESTERDAY);
  });

  it('is null where nobody has said anything at all', () => {
    expect(lastWateredAcross([thirstyTomato()])).toBeNull();
    expect(lastWateredAcross([])).toBeNull();
  });
});

describe('a plant the gardener has just watered', () => {
  it('is asked for water while nobody has said anything', async () => {
    const context = await contextAt(MIDSUMMER, [thirstyTomato()]);
    expect(released(context, 'water.outdoor')).toHaveLength(1);
  });

  it('is not asked again the next morning', async () => {
    const watered = plantingAfterWatering(thirstyTomato(), 'water.outdoor', YESTERDAY);
    const context = await contextAt(MIDSUMMER, [watered]);
    expect(released(context, 'water.outdoor')).toStrictEqual([]);
  });

  it('is asked again once the record says it wants water', async () => {
    // The half that matters most: a fix that silenced the family would be worse
    // than the defect. Four days back is past this stage's own three-day
    // cadence, which the held case above is the other side of.
    const watered = plantingAfterWatering(thirstyTomato(), 'water.outdoor', FOUR_DAYS_AGO);
    const context = await contextAt(MIDSUMMER, [watered]);
    expect(released(context, 'water.outdoor')).toHaveLength(1);
  });

  it('is held in words that name the cadence the record states', async () => {
    const watered = plantingAfterWatering(thirstyTomato(), 'water.outdoor', YESTERDAY);
    const context = await contextAt(MIDSUMMER, [watered]);
    const { held } = generateCandidates(context);
    const water = held.find((one) => one.family === 'water.outdoor');
    expect(water?.reason).toContain(`every ${String(TOMATO_CADENCE_DAYS)} days`);
  });

  it('settles the plant beside it, because the water went over the bed', async () => {
    // The answer is written to the plant the card named and read back across
    // every plant of that crop in that container, which is `lastWateredAcross`.
    // Reading the named plant alone is what would hand the bed a card for the
    // second sowing the morning after it was watered for the first. Read off
    // what the rule generated rather than off what was released, because the
    // per-day cap binds on a bed carrying two tomatoes and would refuse a job
    // for a reason of its own. That is the same reading `once.test.ts` takes of
    // the same shape.
    const watered = plantingAfterWatering(thirstyTomato(), 'water.outdoor', YESTERDAY);
    const context = await contextAt(MIDSUMMER, [watered, thirstyTomato({ id: 'p-tomato-2' })]);
    const { candidates, held } = generateCandidates(context);
    expect(candidates.filter((one) => one.family === 'water.outdoor')).toStrictEqual([]);
    expect(held.filter((one) => one.family === 'water.outdoor')).toHaveLength(2);
  });

  it('is one card over the bed and never one for each plant standing in it', async () => {
    // Walkthrough 10's finding 2. Two sowings of radish in one raised bed were
    // handed two cards identical in headline and body on the same morning: the
    // card states a depth of water over the container, so doing it once covers
    // both and a second card asks for twice what the record says the crop
    // wants. The second is refused as the job the first already is, before the
    // caps are consulted, so it costs the day nothing.
    const context = await contextAt(MIDSUMMER, [
      thirstyTomato(),
      thirstyTomato({ id: 'p-tomato-2' }),
    ]);
    const { candidates } = generateCandidates(context);
    const water = validateCandidates(context, candidates).judged.filter(
      (one) => one.candidate.family === 'water.outdoor',
    );

    expect(water.filter((one) => one.status === 'validated')).toHaveLength(1);
    expect(water.find((one) => one.status === 'rejected')?.reason).toContain(
      'already produced a water.outdoor task',
    );
  });

  it('leaves the picking alone, because picking is not watering', async () => {
    const watered = plantingAfterWatering(thirstyTomato(), 'water.outdoor', YESTERDAY);
    const before = await contextAt(MIDSUMMER, [thirstyTomato()]);
    const after = await contextAt(MIDSUMMER, [watered]);
    expect(released(after, 'harvest')).toHaveLength(released(before, 'harvest').length);
  });
});
