import { type IdentifiedTemplate, type TaskTemplate } from './task-template.js';
import { TOO_LATE_TEMPLATE_ID } from '../too-late-notice.js';

interface FinishedWording {
  readonly headline: string;
  readonly body: string;
}

const IS_IT_FINISHED = 'Is the {plant_name} finished?';

const FINISHED_QUESTION_IDS = [
  'end_of_life.is_it_finished',
  'end_of_life.is_it_finished.nothing_to_pick',
  'end_of_life.is_it_finished.picking_time_over',
  'end_of_life.is_it_finished.long_picking',
  'end_of_life.is_it_finished.after_heat',
] as const;

type FinishedQuestionId = (typeof FINISHED_QUESTION_IDS)[number];

const FINISHED_WORDING: Readonly<Record<FinishedQuestionId, FinishedWording>> = {
  'end_of_life.is_it_finished': {
    headline: IS_IT_FINISHED,
    body: "You've checked it {empty_handed_count} {empty_handed_count:time|times} with nothing to pick, and its picking season ended on {picking_ran_out_on}.",
  },
  'end_of_life.is_it_finished.nothing_to_pick': {
    headline: IS_IT_FINISHED,
    body: "You've checked it {empty_handed_count} {empty_handed_count:time|times} with nothing to pick.",
  },
  'end_of_life.is_it_finished.picking_time_over': {
    headline: IS_IT_FINISHED,
    body: 'Its picking season ended on {picking_ran_out_on}.',
  },
  'end_of_life.is_it_finished.long_picking': {
    headline: 'Is the {plant_name} still worth picking?',
    body: "You've been picking it for {picking_days} days.",
  },
  'end_of_life.is_it_finished.after_heat': {
    headline: 'Is the {plant_name} still worth picking?',
    body: 'Hot weather can end the picking. Taste one first.',
  },
};

function finishedSlots(body: string): readonly string[] {
  const named = ['plant_name'];
  if (body.includes('{empty_handed_count}')) named.push('empty_handed_count');
  if (body.includes('{picking_ran_out_on}')) named.push('picking_ran_out_on');
  if (body.includes('{picking_days}')) named.push('picking_days');
  return named;
}

function finishedTemplate<const Id extends FinishedQuestionId>(id: Id): IdentifiedTemplate<Id> {
  const wording = FINISHED_WORDING[id];
  return {
    id,
    family: 'end_of_life',
    work_group: 'end_of_life.is_it_finished',
    required_slots: finishedSlots(wording.body),
    measurement_slots: {},
    headline: wording.headline,
    card_body: wording.body,
    instructions: [
      'Look at the {plant_name}. Is it done for this year?',
      "If it is, I'll stop planning for it.",
      "If there's more to come, say so. I'll ask again later.",
    ].join('\n'),
    success_criterion:
      "The {plant_name} stops asking for water and picking once you say it's done.",
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  };
}

function tooLateTemplate(): IdentifiedTemplate<typeof TOO_LATE_TEMPLATE_ID> {
  return {
    id: TOO_LATE_TEMPLATE_ID,
    family: 'end_of_life',
    work_group: 'end_of_life.too_late',
    required_slots: ['plant_name'],
    measurement_slots: {},
    headline: "It's too late for the {plant_name}",
    card_body: "There's no time left to grow it this year.",
    instructions: "Nothing to do. I'll stop planning the {plant_name}.",
    success_criterion: 'The {plant_name} stays off your list.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  };
}

export const END_OF_LIFE_TEMPLATES = [
  ...FINISHED_QUESTION_IDS.map(finishedTemplate),
  tooLateTemplate(),
] as const satisfies readonly TaskTemplate[];
