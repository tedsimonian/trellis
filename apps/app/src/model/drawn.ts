import {
  diaryLines,
  type DiaryLines,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import { diaryPairOf, synthesise, TEMPLATES_BY_ID } from '@trellis/task-engine';

import { crashFrom } from '../crash/crash';
import { logFailure } from '../crash/log';

const CARD_NOT_WRITTEN_HEADLINE = 'I could not write this card';

const CARD_NOT_WRITTEN_BODY =
  'Something is wrong with the words for this job, not with your garden. Nothing has been lost, and an update will bring the job back.';

const CARD_NOT_WRITTEN_DIARY_NOTE =
  'The words for this job did not come out, so this is all I could write down.';

const CARD_NOT_WRITTEN_SUCCESS =
  'I cannot tell you, because the words for this job did not come out.';

const COULD_NOT_WRITE_A_CARD = 'a card could not be written';

const ALREADY_REPORTED = new Set<string>();

const UNWRITTEN = new WeakSet<Task>();

export function couldNotBeWritten(task: Task): boolean {
  return UNWRITTEN.has(task);
}

function fallbackDiary(templateId: string): DiaryLines {
  const template = TEMPLATES_BY_ID.get(templateId);
  const pair = template === undefined ? null : diaryPairOf(template);
  if (pair === null) return diaryLines(null, null);
  return diaryLines(CARD_NOT_WRITTEN_HEADLINE, CARD_NOT_WRITTEN_DIARY_NOTE);
}

function unwritten(candidate: TaskCandidate, createdAt: Date): Task {
  const task: Task = {
    headline: CARD_NOT_WRITTEN_HEADLINE,
    card_body: CARD_NOT_WRITTEN_BODY,
    instructions: CARD_NOT_WRITTEN_BODY,
    success_criterion: CARD_NOT_WRITTEN_SUCCESS,
    ...fallbackDiary(candidate.template_id),
    id: candidate.id,
    garden_space_id: candidate.garden_space_id,
    planting_id: candidate.planting_id,
    subject_task_id: candidate.subject_task_id,
    candidate_id: candidate.id,
    template_id: candidate.template_id,
    slot_values: candidate.slot_values,
    crop_version: candidate.justification.crop_version,
    urgency: candidate.urgency,
    weather_dependent: candidate.weather_dependent,
    window_start: candidate.window_start,
    window_end: candidate.window_end,
    status: 'released',
    created_at: createdAt,
  };
  UNWRITTEN.add(task);
  return task;
}

// Decision 0002: what a gardener sees when a card cannot be drawn.
export function drawn(candidate: TaskCandidate, createdAt: Date, units: UnitPreferences): Task {
  try {
    return synthesise(candidate, createdAt, units);
  } catch (thrown) {
    if (!ALREADY_REPORTED.has(candidate.template_id)) {
      ALREADY_REPORTED.add(candidate.template_id);
      logFailure(COULD_NOT_WRITE_A_CARD, `${candidate.template_id}: ${crashFrom(thrown).message}`);
    }
    return unwritten(candidate, createdAt);
  }
}
