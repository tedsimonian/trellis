import type { Task, TaskCandidate } from '@trellis/domain';

/**
 * The two shapes the pipeline tests are written against.
 *
 * Both carry every field the domain declares, because a partial cast would let
 * a field the pipeline reads go missing without the compiler saying so.
 */

/** The space every fixture belongs to. */
export const SPACE_ID = '11111111-1111-4111-8111-111111111111';

/** A window wide enough that a test decides whether it is open, not the clock. */
const WINDOW_START = new Date('2027-04-14T00:00:00Z');
const WINDOW_END = new Date('2027-04-20T00:00:00Z');

/** What one candidate looks like, before anything has judged it. */
export function candidate(overrides: Partial<TaskCandidate> = {}): TaskCandidate {
  return {
    id: 'candidate-1',
    garden_space_id: SPACE_ID,
    planting_id: 'planting-1',
    // A watering job asks about a plant. Only `observe.confirm` names a task.
    subject_task_id: null,
    family: 'water.outdoor',
    rule_id: 'ruleWater',
    template_id: 'water.outdoor.dry_spell',
    slot_values: {},
    urgency: 3,
    weather_dependent: true,
    window_start: WINDOW_START,
    window_end: WINDOW_END,
    justification: {
      crop_fields: [],
      crop_version: 1,
      weather_rows: [],
      observations: [],
      precondition: 'four days with no rain in them',
    },
    ...overrides,
  };
}

/** What one released task looks like. */
export function task(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    garden_space_id: SPACE_ID,
    planting_id: 'planting-1',
    subject_task_id: null,
    candidate_id: 'candidate-1',
    template_id: 'water.outdoor.dry_spell',
    slot_values: {},
    crop_version: 1,
    headline: 'Water the tomatoes',
    card_body: 'Nothing has fallen for four days.',
    instructions: 'Water at the base until the soil is damp a finger deep.',
    diary_headline: 'Watered the tomatoes',
    diary_note: 'Four dry days, so they were watered at the base.',
    success_criterion: 'The soil is damp a finger deep an hour later.',
    urgency: 3,
    weather_dependent: true,
    window_start: WINDOW_START,
    window_end: WINDOW_END,
    status: 'released',
    created_at: WINDOW_START,
    ...overrides,
  };
}
