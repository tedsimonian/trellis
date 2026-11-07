import { differenceInDays, type Task } from '@trellis/domain';
import {
  confirmationOpportunityDays,
  settlingAnswer,
  type PhoneAnswer,
} from '@trellis/task-engine';

import { SAID_DONE, assumedNotDoneLines, saidNotDoneLines } from '../copy.js';
import { readJobGrounds, readPhoneAnswers } from '../read/answers.js';
import { readUnansweredTasks } from '../read/tasks.js';
import type { EngineClient } from '../supabase.js';
import { setTaskStatus, type StatusChange } from '../write/status.js';

export interface SweepResult {
  readonly gardenSpaceId: string;
  readonly expired: readonly Task[];
  readonly filed: readonly Task[];
}

function questionRanOut(task: Task, at: Date): boolean {
  return differenceInDays(task.window_end, at) > confirmationOpportunityDays(task);
}

function heardAt(task: Task, answer: PhoneAnswer, at: Date): Date {
  const said = Math.min(answer.occurred_at.getTime(), at.getTime());
  return new Date(Math.max(said, task.created_at.getTime()));
}

// decisions/0050: when and how a phone answer is filed.
function filingOf(task: Task, answer: PhoneAnswer, at: Date): StatusChange {
  if (answer.answer === 'done') {
    return {
      taskId: task.id,
      status: 'completed',
      reason: 'user_completed',
      detail: SAID_DONE,
      effectiveAt: heardAt(task, answer, at),
      diary: null,
    };
  }
  const lines = saidNotDoneLines(task.headline);
  return {
    taskId: task.id,
    status: 'expired',
    reason: 'user_declined',
    detail: lines.note,
    effectiveAt: heardAt(task, answer, at),
    diary: lines,
  };
}

function expiryOf(task: Task): StatusChange {
  return {
    taskId: task.id,
    status: 'expired',
    reason: 'window_elapsed_no_response',
    detail: assumedNotDoneLines(task.headline).note,
    effectiveAt: task.window_end,
    diary: assumedNotDoneLines(task.headline),
  };
}

async function answersToTheClosed(
  client: EngineClient,
  spaceId: string,
  closed: readonly Task[],
): Promise<(task: Task) => PhoneAnswer | null> {
  if (closed.length === 0) return () => null;
  const ground = (await readJobGrounds(client, [spaceId])).get(spaceId);
  const answers = await readPhoneAnswers(client, [spaceId], closed);
  return (task) => (ground === undefined ? null : settlingAnswer(ground, task, answers));
}

export async function runExpirySweep(
  client: EngineClient,
  spaceId: string,
  at: Date,
): Promise<SweepResult> {
  const closed = await readUnansweredTasks(client, spaceId, at);
  const answerTo = await answersToTheClosed(client, spaceId, closed);
  const expired: Task[] = [];
  const filed: Task[] = [];
  for (const task of closed) {
    const answer = answerTo(task);
    if (answer !== null) {
      await setTaskStatus(client, filingOf(task, answer, at));
      filed.push(task);
    } else if (questionRanOut(task, at)) {
      await setTaskStatus(client, expiryOf(task));
      expired.push(task);
    }
  }
  return { gardenSpaceId: spaceId, expired, filed };
}
