import type { CalendarDay, Task, TaskFamily } from '@trellis/domain';

import { jobSubjectKey, type JobGround } from './subject.js';
import { TEMPLATES_BY_ID } from './templates.js';

export type PhoneAnswerKind = 'done' | 'declined' | 'not-today' | 'not-yet';

export interface AnsweredCard {
  readonly garden_space_id: string;
  readonly planting_id: string | null;
  readonly template_id: string;
  readonly window_start: Date;
  readonly window_end: Date;
}

export interface PhoneAnswer {
  readonly task_key: string;
  readonly answer: PhoneAnswerKind;
  readonly answered_on: CalendarDay;
  readonly occurred_at: Date;
  readonly card: AnsweredCard;
}

const SETTLES: Readonly<Record<PhoneAnswerKind, boolean>> = {
  done: true,
  declined: true,
  'not-today': false,
  'not-yet': true,
};

function windowsMeet(card: AnsweredCard, task: Task): boolean {
  return (
    card.window_start.getTime() < task.window_end.getTime() &&
    task.window_start.getTime() < card.window_end.getTime()
  );
}

function familyOfTemplate(templateId: string): TaskFamily | null {
  return TEMPLATES_BY_ID.get(templateId)?.family ?? null;
}

function aFamilyOfBoth(task: Task, card: AnsweredCard): TaskFamily | null {
  const family = familyOfTemplate(task.template_id);
  return familyOfTemplate(card.template_id) === family ? family : null;
}

// Decision 0050: which phone card a server task is.
function isTheTasksCard(ground: JobGround, task: Task, card: AnsweredCard): boolean {
  const family = aFamilyOfBoth(task, card);
  return (
    family !== null &&
    card.garden_space_id === task.garden_space_id &&
    windowsMeet(card, task) &&
    jobSubjectKey(ground, card.planting_id, family) ===
      jobSubjectKey(ground, task.planting_id, family)
  );
}

function byWhenSaid(left: PhoneAnswer, right: PhoneAnswer): number {
  return left.occurred_at.getTime() - right.occurred_at.getTime();
}

function standingAnswers(
  ground: JobGround,
  task: Task,
  answers: readonly PhoneAnswer[],
): readonly PhoneAnswer[] {
  const latest = new Map<string, PhoneAnswer>();
  for (const answer of [...answers].sort(byWhenSaid)) {
    if (isTheTasksCard(ground, task, answer.card)) latest.set(answer.task_key, answer);
  }
  return [...latest.values()];
}

export function settlingAnswer(
  ground: JobGround,
  task: Task,
  answers: readonly PhoneAnswer[],
): PhoneAnswer | null {
  const settling = standingAnswers(ground, task, answers).filter(
    (answer) => SETTLES[answer.answer],
  );
  return settling.find((answer) => answer.answer === 'done') ?? settling[0] ?? null;
}

export function settledOnThePhone(
  ground: JobGround,
  tasks: readonly Task[],
  answers: readonly PhoneAnswer[],
): ReadonlySet<string> {
  return new Set(
    tasks.filter((task) => settlingAnswer(ground, task, answers) !== null).map((task) => task.id),
  );
}

export function answeredOnThePhone(
  ground: JobGround,
  task: Task,
  answers: readonly PhoneAnswer[],
  today: CalendarDay,
): boolean {
  return standingAnswers(ground, task, answers).some(
    (answer) => SETTLES[answer.answer] || answer.answered_on === today,
  );
}
