import { diaryLines, type Task, type TaskCandidate, type UnitPreferences } from '@trellis/domain';
import { synthesise } from '@trellis/task-engine';

import { crashFrom } from '../crash/crash';
import { logFailure } from '../log';
import { CARD_NOT_WRITTEN_BODY, CARD_NOT_WRITTEN_HEADLINE, CARD_NOT_WRITTEN_SUCCESS } from './copy';

const COULD_NOT_WRITE_A_CARD = 'a card could not be written';

const ALREADY_REPORTED = new Set<string>();

function unwritten(candidate: TaskCandidate, createdAt: Date): Task {
  return {
    headline: CARD_NOT_WRITTEN_HEADLINE,
    card_body: CARD_NOT_WRITTEN_BODY,
    instructions: CARD_NOT_WRITTEN_BODY,
    success_criterion: CARD_NOT_WRITTEN_SUCCESS,
    ...diaryLines(CARD_NOT_WRITTEN_HEADLINE, CARD_NOT_WRITTEN_BODY),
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
}

// Decision 0002: what a gardener sees when a card cannot be drawn.
export function drawn(candidate: TaskCandidate, createdAt: Date, units: UnitPreferences): Task {
  try {
    return synthesise(candidate, createdAt, units);
  } catch (thrown) {
    if (!ALREADY_REPORTED.has(candidate.id)) {
      ALREADY_REPORTED.add(candidate.id);
      logFailure(COULD_NOT_WRITE_A_CARD, `${candidate.template_id}: ${crashFrom(thrown).message}`);
    }
    return unwritten(candidate, createdAt);
  }
}
