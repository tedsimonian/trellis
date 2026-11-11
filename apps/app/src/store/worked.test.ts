import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CropRecord } from '@trellis/crop-schema/pure';
import { calendarDay, type Planting } from '@trellis/domain';
import { hardeningRunLength } from '@trellis/task-engine';

import type { WireCandidate, WireSeededSeason } from '../model/wire-season';
import { withAnswersArrived, type AnswerLog, type AnswerRecord } from '../model/answer-log';
import { revivedCard, withCardsAnswered, withCardsArrived } from '../model/answered-cards';
import type { Season } from '../model/season';
import { backFromTheAccount, towardTheAccount } from '../record/account-ids';
import { arrivalsFrom } from '../record/arrivals';
import { sendableOf } from '../record/outbox';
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

const wireWith = (held: Planting): WireSeededSeason =>
  ({
    spaces: [{ id: 's1', plantings: [held] }],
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

function afterAnswers(held: Planting, cards: readonly WireCandidate[], log: AnswerLog): Planting {
  const worked = withWorkDone(wireWith(held), workDoneFrom(seasonWith(cards), log, {}));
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
  const held = planting(5, '2027-05-06');
  assert.equal(afterAnswers(held, [card], [done(card, '2027-05-06', true)]), held);
});

void test('"Yes" counts the days through yesterday', () => {
  const card = cardOn('2027-05-10', CHECK_IN);
  const kept = { ...done(card, '2027-05-09', true), answeredOn: calendarDay('2027-05-10') };
  const after = afterAnswers(planting(4, '2027-05-01'), [card], [kept]);
  assert.equal(after.hardening_off_days_done, Math.min(4 + 8, RUN));
  assert.equal(after.last_hardened_off_on, '2027-05-09');
});

void test('"No" puts the run back to the first day', () => {
  const card = cardOn('2027-05-10', CHECK_IN);
  const after = afterAnswers(planting(4, '2027-05-01'), [card], [declined(card, '2027-05-10')]);
  assert.equal(after.hardening_off_days_done, 0);
  assert.equal(after.last_hardened_off_on, '2027-05-09');
});

void test('starting again does not undo the days done since', () => {
  const card = cardOn('2027-05-10', CHECK_IN);
  const held = planting(2, '2027-05-11');
  assert.equal(afterAnswers(held, [card], [declined(card, '2027-05-10')]), held);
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

void test('a second phone ends only the plantings the card showed on the first', () => {
  const shown = roundCard('p1');
  const grown = roundCard('p1,p2');
  const ground = {
    ids: towardTheAccount({}),
    nameableSpaces: new Set<string>(),
    nameablePlantings: new Set<string>(),
    cardOf: () => shown,
  };
  const sent = sendableOf(done(shown, '2027-06-22', false), ground);
  const arrived = arrivalsFrom([sent], backFromTheAccount({}));
  const worked = withWorkDone(
    carrotBed,
    workDoneFrom(seasonWith([grown]), arrived.answers, arrived.cards),
  );
  assert.deepEqual(
    worked.spaces[0]?.plantings.map((one) => one.status),
    ['harvested', 'active'],
  );
});

void test('both phones end every crop the newest Done showed after a take-back', () => {
  const shown = roundCard('p1');
  const grown = roundCard('p1,p2');
  const groundWith = (cards: Record<string, WireCandidate>) => ({
    ids: towardTheAccount({}),
    nameableSpaces: new Set<string>(),
    nameablePlantings: new Set<string>(),
    cardOf: (taskId: string) => cards[taskId] ?? null,
  });
  const syncedTo = (
    phone: { cards: Record<string, WireCandidate>; log: AnswerLog },
    from: Record<string, WireCandidate>,
    records: readonly AnswerRecord[],
  ) => {
    const arrived = arrivalsFrom(
      records.map((record) => sendableOf(record, groundWith(from))),
      backFromTheAccount({}),
    );
    return {
      cards: withCardsArrived(phone.cards, arrived.cards, arrived.answers, phone.log),
      log: withAnswersArrived(phone.log, arrived.answers),
    };
  };
  const firstDone = done(shown, '2027-06-22', false);
  const takenBack = declined(shown, '2027-06-23');
  const doneAgain = done(grown, '2027-06-24', false);
  const phoneA = { cards: withCardsAnswered({}, { [shown.id]: shown }), log: [firstDone] };
  const received = syncedTo({ cards: {}, log: [] }, phoneA.cards, [firstDone]);
  const phoneB = {
    cards: withCardsAnswered(received.cards, { [grown.id]: grown }),
    log: [...received.log, takenBack, doneAgain],
  };
  const phoneAAfter = syncedTo(phoneA, phoneB.cards, [takenBack, doneAgain]);
  const phoneBAfterEcho = syncedTo(phoneB, phoneA.cards, [firstDone]);
  for (const phone of [phoneAAfter, phoneBAfterEcho]) {
    const worked = withWorkDone(
      carrotBed,
      workDoneFrom(seasonWith([grown]), phone.log, phone.cards),
    );
    assert.deepEqual(
      worked.spaces[0]?.plantings.map((one) => one.status),
      ['harvested', 'harvested'],
    );
  }
});
