import type { CalendarDay } from '@trellis/domain';

import type { AnswerRecord } from '../../src/model/answer-log';
import { NO_ANSWERED_CARDS } from '../../src/model/answered-cards';
import { seasonFromWire } from '../../src/model/season';
import type { WireSeededSeason } from '../../src/model/wire-season';
import { pickingAnswersFrom } from '../../src/store/picking';
import { withPicked, withWorked } from '../../src/store/season-folds';
import { workDoneFrom } from '../../src/store/worked';

export const CARD_ANSWERS = ['done', 'declined'] as const;

export type CardAnswer = (typeof CARD_ANSWERS)[number];

const ANSWERED_AT_MIDDAY = 'T12:00:00.000Z';

function recordOf(taskId: string, answer: CardAnswer, today: CalendarDay): AnswerRecord {
  const occurredAt = `${today}${ANSWERED_AT_MIDDAY}`;
  return answer === 'done'
    ? { answer, taskId, effectiveOn: today, answeredOn: today, occurredAt, source: 'just-now' }
    : { answer, taskId, answeredOn: today, occurredAt };
}

export function wireAfterAnswer(
  wire: WireSeededSeason,
  taskId: string,
  answer: CardAnswer,
  today: CalendarDay,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const log = [recordOf(taskId, answer, today)];
  const context = { today, answered, sensorDays: [] };
  const worked = withWorked(
    wire,
    workDoneFrom(seasonFromWire(wire), log, NO_ANSWERED_CARDS),
    context,
  );
  const picked = pickingAnswersFrom(seasonFromWire(worked), log, NO_ANSWERED_CARDS);
  return withPicked(worked, picked, context);
}
