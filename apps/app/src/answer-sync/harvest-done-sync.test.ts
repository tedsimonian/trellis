import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CropRecord } from '@trellis/crop-schema/pure';
import { calendarDay, type Planting } from '@trellis/domain';

import type { WireCandidate, WireSeededSeason } from '../model/wire-season';
import { withAnswersArrived, type AnswerLog, type AnswerRecord } from '../model/answer-log';
import { revivedCard, withCardsAnswered, withCardsArrived } from '../model/answered-cards';
import type { Season } from '../model/season';
import { workDoneFrom, withWorkDone } from '../store/worked';
import { backFromTheAccount, towardTheAccount } from './account-ids';
import { arrivalsFrom } from './arrivals';
import { sendableOf } from './outbox';

const carrot = {
  slug: 'carrot',
  harvest: { harvest_method: 'dig' },
  sowing: { propagation_methods: ['direct_sow'] },
  stages: [{ stage_key: 'roots', actions: ['harvest'] }],
} as unknown as CropRecord;

const carrotOn = (id: string): Planting =>
  ({
    id,
    container_id: 'c1',
    crop_slug: 'carrot',
    quantity: 1,
    status: 'active',
    current_stage_key: 'roots',
    stage_entered_on: '2027-04-01',
    started_on: '2027-04-01',
    jobs_done: [],
    supply_marks: [],
  }) as unknown as Planting;

const twoCarrots = {
  spaces: [{ id: 's1', plantings: [carrotOn('p1'), carrotOn('p2')] }],
  crops: { carrot },
  days: [],
} as unknown as WireSeededSeason;

const roundShowing = (plantingIds: string): WireCandidate =>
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

const plannedWith = (card: WireCandidate): Season =>
  ({
    days: [{ date: calendarDay('2027-06-22'), released: [revivedCard(card)] }],
  }) as unknown as Season;

const answered = (card: WireCandidate, on: string, answer: 'done' | 'declined'): AnswerRecord =>
  answer === 'done'
    ? {
        answer,
        taskId: card.id,
        effectiveOn: calendarDay(on),
        answeredOn: calendarDay(on),
        occurredAt: `${on}T08:00:00.000Z`,
        source: 'just-now',
      }
    : { answer, taskId: card.id, answeredOn: calendarDay(on), occurredAt: `${on}T08:00:00.000Z` };

const groundWith = (cards: Record<string, WireCandidate>) => ({
  ids: towardTheAccount({}),
  nameableSpaces: new Set<string>(),
  nameablePlantings: new Set<string>(),
  cardOf: (taskId: string) => cards[taskId] ?? null,
});

interface Phone {
  cards: Record<string, WireCandidate>;
  log: AnswerLog;
}

function syncedTo(phone: Phone, from: Phone['cards'], records: readonly AnswerRecord[]): Phone {
  const arrived = arrivalsFrom(
    records.map((record) => sendableOf(record, groundWith(from))),
    backFromTheAccount({}),
  );
  return {
    cards: withCardsArrived(phone.cards, arrived.cards, arrived.answers, phone.log),
    log: withAnswersArrived(phone.log, arrived.answers),
  };
}

const statusesOn = (phone: Phone, planned: WireCandidate): string[] =>
  withWorkDone(
    twoCarrots,
    workDoneFrom(plannedWith(planned), phone.log, phone.cards),
  ).spaces[0]?.plantings.map((one) => one.status) ?? [];

void test('a second phone ends only the plantings the card showed on the first', () => {
  const shown = roundShowing('p1');
  const grown = roundShowing('p1,p2');
  const onSecond = syncedTo({ cards: {}, log: [] }, { [shown.id]: shown }, [
    answered(shown, '2027-06-22', 'done'),
  ]);
  assert.deepEqual(statusesOn(onSecond, grown), ['harvested', 'active']);
});

void test('both phones end every crop the newest Done showed after a take-back', () => {
  const shown = roundShowing('p1');
  const grown = roundShowing('p1,p2');
  const firstDone = answered(shown, '2027-06-22', 'done');
  const takenBack = answered(shown, '2027-06-23', 'declined');
  const doneAgain = answered(grown, '2027-06-24', 'done');
  const phoneA: Phone = { cards: withCardsAnswered({}, { [shown.id]: shown }), log: [firstDone] };
  const received = syncedTo({ cards: {}, log: [] }, phoneA.cards, [firstDone]);
  const phoneB: Phone = {
    cards: withCardsAnswered(received.cards, { [grown.id]: grown }),
    log: [...received.log, takenBack, doneAgain],
  };
  for (const phone of [
    syncedTo(phoneA, phoneB.cards, [takenBack, doneAgain]),
    syncedTo(phoneB, phoneA.cards, [firstDone]),
  ]) {
    assert.deepEqual(statusesOn(phone, grown), ['harvested', 'harvested']);
  }
});
