import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CropRecord } from '@trellis/crop-schema/pure';
import { calendarDay, type Planting } from '@trellis/domain';
import { hardeningRunLength } from '@trellis/task-engine';

import type { WireCandidate, WireSeededSeason } from '../model/wire-season';
import type { AnswerLog, AnswerRecord } from '../model/answer-log';
import { revivedCard, withCardsAnswered } from '../model/answered-cards';
import type { Season } from '../model/season';
import { pickingAnswersFrom } from './picking';
import { workDoneFrom, withWorkDone } from './worked';

const basil = {
  slug: 'basil',
  stages: [{ stage_key: 'hardening', actions: ['harden_off'] }],
  sowing: { propagation_methods: ['start_indoors'], hardening_off_days: { min: 7, max: 14 } },
} as unknown as CropRecord;

const RUN = hardeningRunLength(basil);

const planting = (done: number, last?: string): Planting =>
  ({
    id: 'p1',
    container_id: 'c1',
    crop_slug: 'basil',
    quantity: 1,
    status: 'active',
    current_stage_key: 'hardening',
    stage_entered_on: '2027-04-01',
    started_on: '2027-04-01',
    hardening_off_days_done: done,
    ...(last === undefined ? {} : { last_hardened_off_on: last }),
    jobs_done: [],
    supply_marks: [],
  }) as unknown as Planting;

const cardOn = (day: string, templateId = 'harden_off.open_sun'): WireCandidate =>
  ({
    id: `s1:p1:harden_off:${day}`,
    garden_space_id: 's1',
    planting_id: 'p1',
    family: 'harden_off',
    template_id: templateId,
    slot_values: {},
    window_start: `${day}T00:00:00.000Z`,
    window_end: `${day}T23:59:59.000Z`,
  }) as unknown as WireCandidate;

const wireWith = (onlyPlanting: Planting): WireSeededSeason =>
  ({
    spaces: [{ id: 's1', plantings: [onlyPlanting] }],
    crops: { basil },
    days: [],
  }) as unknown as WireSeededSeason;

const seasonWith = (cards: readonly WireCandidate[]): Season =>
  ({
    days: [{ date: calendarDay('2027-05-06'), released: cards.map(revivedCard) }],
  }) as unknown as Season;

const done = (card: WireCandidate, on: string, everyDay: boolean): AnswerRecord => ({
  answer: 'done',
  taskId: card.id,
  effectiveOn: calendarDay(on),
  answeredOn: calendarDay(on),
  occurredAt: `${on}T08:00:00.000Z`,
  source: 'just-now',
  ...(everyDay ? { everyDay: true } : {}),
});

const declined = (card: WireCandidate, on: string): AnswerRecord => ({
  answer: 'declined',
  taskId: card.id,
  answeredOn: calendarDay(on),
  occurredAt: `${on}T08:00:00.000Z`,
});

const CHECK_IN = 'harden_off.check_in';

function afterAnswers(before: Planting, cards: readonly WireCandidate[], log: AnswerLog): Planting {
  const worked = withWorkDone(wireWith(before), workDoneFrom(seasonWith(cards), log, {}));
  const found = worked.spaces[0]?.plantings[0];
  assert.ok(found);
  return found;
}

void test('a plain Done after a week away counts one day of hardening off', () => {
  const card = cardOn('2027-05-06');
  const after = afterAnswers(planting(2, '2027-04-28'), [card], [done(card, '2027-05-06', false)]);
  assert.equal(after.hardening_off_days_done, 3);
});

void test('"I did this every day" counts each day since the last Done', () => {
  const card = cardOn('2027-05-06');
  const after = afterAnswers(planting(2, '2027-04-28'), [card], [done(card, '2027-05-06', true)]);
  assert.equal(after.hardening_off_days_done, 2 + 8);
  assert.equal(after.last_hardened_off_on, '2027-05-06');
});

void test('"I did this every day" with no earlier Done counts from the first hardening card', () => {
  const opened = cardOn('2027-04-29');
  const today = cardOn('2027-05-06');
  const after = afterAnswers(planting(0), [opened, today], [done(today, '2027-05-06', true)]);
  assert.equal(after.hardening_off_days_done, 8);
});

void test('"I did this every day" never counts past the days the run holds', () => {
  const card = cardOn('2027-05-06');
  const after = afterAnswers(planting(1, '2027-03-01'), [card], [done(card, '2027-05-06', true)]);
  assert.equal(after.hardening_off_days_done, RUN);
});

void test('"I did this every day" on a day already counted changes nothing', () => {
  const card = cardOn('2027-05-06');
  const before = planting(5, '2027-05-06');
  assert.equal(afterAnswers(before, [card], [done(card, '2027-05-06', true)]), before);
});

void test('"Yes" counts the days through yesterday', () => {
  const card = cardOn('2027-05-10', CHECK_IN);
  const kept = { ...done(card, '2027-05-09', true), answeredOn: calendarDay('2027-05-10') };
  const after = afterAnswers(planting(4, '2027-05-01'), [card], [kept]);
  assert.equal(after.hardening_off_days_done, Math.min(4 + 8, RUN));
  assert.equal(after.last_hardened_off_on, '2027-05-09');
});

void test('"Yes" counts only the days the card asked about, not the days the app held', () => {
  const card = {
    ...cardOn('2027-05-20', CHECK_IN),
    slot_values: { missed_days: 5 },
  } as unknown as WireCandidate;
  const kept = { ...done(card, '2027-05-19', true), answeredOn: calendarDay('2027-05-20') };
  const after = afterAnswers(planting(4, '2027-05-10'), [card], [kept]);
  assert.equal(after.hardening_off_days_done, 4 + 5);
  assert.equal(after.last_hardened_off_on, '2027-05-19');
});

void test('"No" puts the run back to the first day', () => {
  const card = cardOn('2027-05-10', CHECK_IN);
  const after = afterAnswers(planting(4, '2027-05-01'), [card], [declined(card, '2027-05-10')]);
  assert.equal(after.hardening_off_days_done, 0);
  assert.equal(after.last_hardened_off_on, '2027-05-09');
});

void test('starting again does not undo the days done since', () => {
  const card = cardOn('2027-05-10', CHECK_IN);
  const before = planting(2, '2027-05-11');
  assert.equal(afterAnswers(before, [card], [declined(card, '2027-05-10')]), before);
});

void test('"already in the ground" finishes the run', () => {
  const card = cardOn('2027-05-10', 'harden_off.check_in_slid_bed');
  const planted = { ...done(card, '2027-05-10', false), lastOfIt: true };
  const after = afterAnswers(planting(4, '2027-04-01'), [card], [planted]);
  assert.equal(after.hardening_off_days_done, RUN);
});

const carrot = {
  slug: 'carrot',
  harvest: { harvest_method: 'dig' },
  sowing: { propagation_methods: ['direct_sow'] },
  stages: [{ stage_key: 'roots', actions: ['harvest'] }],
} as unknown as CropRecord;

const plantingOf = (id: string, slug: string): Planting =>
  ({
    id,
    container_id: 'c1',
    crop_slug: slug,
    quantity: 1,
    status: 'active',
    current_stage_key: 'roots',
    stage_entered_on: '2027-04-01',
    started_on: '2027-04-01',
    jobs_done: [],
    supply_marks: [],
  }) as unknown as Planting;

const roundCard = (plantingIds: string): WireCandidate =>
  ({
    id: 's1:round:harvest:2027-06-22',
    garden_space_id: 's1',
    planting_id: 'p1',
    subject_task_id: null,
    family: 'harvest',
    template_id: 'harvest.round',
    slot_values: { planting_ids: plantingIds },
    window_start: '2027-06-22T00:00:00.000Z',
    window_end: '2027-06-24T00:00:00.000Z',
  }) as unknown as WireCandidate;

const carrotBed = {
  spaces: [{ id: 's1', plantings: [plantingOf('p1', 'carrot'), plantingOf('p2', 'carrot')] }],
  crops: { carrot },
  days: [],
} as unknown as WireSeededSeason;

void test('a harvest Done ends only the plantings the card showed', () => {
  const shown = roundCard('p1');
  const grown = roundCard('p1,p2');
  const wire = carrotBed;
  const log: AnswerLog = [done(shown, '2027-06-22', false)];
  const cards = { [shown.id]: shown };
  const worked = withWorkDone(wire, workDoneFrom(seasonWith([grown]), log, cards));
  assert.deepEqual(
    worked.spaces[0]?.plantings.map((one) => one.status),
    ['harvested', 'active'],
  );
});

void test('a Done given again after the round grew ends every crop the new card showed', () => {
  const shown = roundCard('p1');
  const grown = roundCard('p1,p2');
  const cards = withCardsAnswered(withCardsAnswered({}, { [shown.id]: shown }), {
    [grown.id]: grown,
  });
  const log: AnswerLog = [done(grown, '2027-06-24', false)];
  const worked = withWorkDone(carrotBed, workDoneFrom(seasonWith([grown]), log, cards));
  assert.deepEqual(
    worked.spaces[0]?.plantings.map((one) => one.status),
    ['harvested', 'harvested'],
  );
});

void test('a harvest Done counts as picked only for the plantings the card showed', () => {
  const shown = roundCard('p1');
  const grown = roundCard('p1,p2');
  const log: AnswerLog = [done(shown, '2027-06-22', false)];
  const picked = pickingAnswersFrom(seasonWith([grown]), log, { [shown.id]: shown });
  assert.deepEqual(
    picked.map((one) => one.plantingId),
    ['p1'],
  );
});

const regrown = (id: string, startedOn: string): Planting => ({
  ...planting(0),
  id,
  started_on: calendarDay(startedOn),
  stage_entered_on: calendarDay(startedOn),
});

const cardFor = (plantingId: string, day: string): WireCandidate => ({
  ...cardOn(day),
  id: `s1:${plantingId}:harden_off:${day}`,
  planting_id: plantingId,
});

function afterRegrown(
  plantings: readonly [Planting, ...Planting[]],
  cards: readonly WireCandidate[],
  log: AnswerLog,
) {
  const wire = { ...wireWith(plantings[0]), spaces: [{ id: 's1', plantings }] };
  const worked = withWorkDone(
    wire as unknown as WireSeededSeason,
    workDoneFrom(seasonWith(cards), log, {}),
  );
  return worked.spaces[0]?.plantings ?? [];
}

void test('a crop grown again starts its hardening run from zero', () => {
  const lastYear = cardFor('old', '2027-05-06');
  const old = { ...regrown('old', '2027-04-01'), status: 'ended' } as unknown as Planting;
  const again = regrown('new', '2028-03-01');
  const after = afterRegrown(
    [old, again],
    [lastYear],
    [done(lastYear, '2027-05-06', false), done(lastYear, '2027-05-07', true)],
  );
  assert.equal(after[1]?.hardening_off_days_done, 0);
  assert.equal(after[1], again);
});

void test('a Done from before a planting started does not count for it', () => {
  const card = cardFor('new', '2028-02-20');
  const again = regrown('new', '2028-03-01');
  assert.equal(afterRegrown([again], [card], [done(card, '2028-02-20', false)])[0], again);
});

void test('a Done counts only for the planting its card named', () => {
  const card = cardFor('a', '2028-04-10');
  const a = regrown('a', '2028-03-01');
  const b = regrown('b', '2028-03-01');
  const after = afterRegrown([a, b], [card], [done(card, '2028-04-10', false)]);
  assert.equal(after[0]?.hardening_off_days_done, 1);
  assert.equal(after[1], b);
});

const AUTUMN_NIGHT = '2027-10-20';

const coverCard = (plantingIds: string): WireCandidate =>
  ({
    id: `s1:lettuce:frost.protect:${AUTUMN_NIGHT}`,
    garden_space_id: 's1',
    planting_id: 'lettuce',
    subject_task_id: null,
    family: 'frost.protect',
    template_id: 'frost.protect.cover',
    slot_values: { plant_name: 'lettuce', planting_ids: plantingIds },
    window_start: `${AUTUMN_NIGHT}T00:00:00.000Z`,
    window_end: '2027-10-21T00:00:00.000Z',
  }) as unknown as WireCandidate;

const mixedBed = {
  spaces: [
    {
      id: 's1',
      plantings: [
        plantingOf('lettuce', 'lettuce'),
        plantingOf('tomato', 'cherry-tomato'),
        plantingOf('kale', 'kale'),
      ],
    },
  ],
  crops: {},
  climate: {
    last_spring_frost: { p50_day_of_year: 130 },
    first_autumn_frost: { p50_day_of_year: 270 },
  },
  days: [],
} as unknown as WireSeededSeason;

function protectionNightsOf(planting: Planting): readonly unknown[] {
  return [planting.frost_nights_kept, planting.frost_cover_unchecked];
}

void test('a cover Done keeps and asks about only the plants the card said to cover', () => {
  const card = coverCard('lettuce');
  const log: AnswerLog = [done(card, AUTUMN_NIGHT, false)];
  const worked = withWorkDone(mixedBed, workDoneFrom(seasonWith([card]), log, {}));
  const [space] = worked.spaces;
  const [before] = mixedBed.spaces;
  assert.ok(space);
  assert.ok(before);
  assert.deepEqual(space.plantings.map(protectionNightsOf), [
    [[AUTUMN_NIGHT], [AUTUMN_NIGHT]],
    [undefined, undefined],
    [undefined, undefined],
  ]);
  assert.deepEqual(space.plantings.slice(1), before.plantings.slice(1));
});

const bringInCard = (): WireCandidate => ({
  ...coverCard('lettuce'),
  id: `s1:lettuce:frost.protect.bring_in:${AUTUMN_NIGHT}`,
  template_id: 'frost.protect.bring_in',
});

function lettuceAfter(record: AnswerRecord, card: WireCandidate): readonly unknown[] {
  const worked = withWorkDone(mixedBed, workDoneFrom(seasonWith([card]), [record], {}));
  const [lettuce] = worked.spaces[0]?.plantings ?? [];
  assert.ok(lettuce);
  return protectionNightsOf(lettuce);
}

void test('a bring-in Done is trusted and asks nothing', () => {
  const card = bringInCard();
  assert.deepEqual(lettuceAfter(done(card, AUTUMN_NIGHT, false), card), [
    [AUTUMN_NIGHT],
    undefined,
  ]);
});

void test('a bring-in card answered Covered keeps the night and asks about it', () => {
  const card = bringInCard();
  const covered: AnswerRecord = {
    ...done(card, AUTUMN_NIGHT, false),
    covered: true,
  } as AnswerRecord;
  assert.deepEqual(lettuceAfter(covered, card), [[AUTUMN_NIGHT], [AUTUMN_NIGHT]]);
});

const SHORTEST_RUN_DAYS = 9;

void test('a crop stating a run too short to draw still has a hardening run', () => {
  const broccoli = {
    ...basil,
    sowing: { ...basil.sowing, hardening_off_days: { min: 7, max: 7 } },
  } as unknown as CropRecord;
  assert.equal(hardeningRunLength(broccoli), SHORTEST_RUN_DAYS);
});
