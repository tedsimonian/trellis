import {
  type IdentifiedTemplate,
  type TaskTemplate,
  type DiaryPair,
  type StageAssumption,
  type StageExit,
  type StageObservation,
  STAGE_ASSUMPTIONS,
  STAGE_EXITS,
  STAGE_OBSERVATIONS,
} from './task-template.js';

const STAGE_OBSERVATION_SUCCESS: Readonly<Record<StageObservation, string>> = {
  'observe.confirm.germinated': 'You can see the first {plant_name} shoots.',
  'observe.confirm.seedling': 'You can see the {plant_name} seedlings.',
  'observe.confirm.vegetative': 'The {plant_name} is growing new leaves.',
  'observe.confirm.flowering': 'You can see flowers on the {plant_name}.',
  'observe.confirm.fruiting': 'You can see fruit on the {plant_name}.',
  'observe.confirm.harvest': 'The {plant_name} is ready to pick.',
};

const STAGE_OBSERVATION_HEADLINES: Readonly<Record<StageObservation, string>> = {
  'observe.confirm.germinated': 'Look for the first {plant_name} shoots',
  'observe.confirm.seedling': 'Look at the {plant_name} seedlings',
  'observe.confirm.vegetative': 'Check how the {plant_name} is growing',
  'observe.confirm.flowering': 'Look for flowers on the {plant_name}',
  'observe.confirm.fruiting': 'Look for fruit on the {plant_name}',
  'observe.confirm.harvest': 'Check whether the {plant_name} is ready',
};

const STAGE_OBSERVATION_DIARY: Readonly<Record<StageObservation, DiaryPair>> = {
  'observe.confirm.germinated': {
    headline: 'The {plant_name} came up',
    note: 'First shoots in {container_label}.',
  },
  'observe.confirm.seedling': {
    headline: 'The {plant_name} seedlings are growing',
    note: 'Seen in {container_label}.',
  },
  'observe.confirm.vegetative': {
    headline: 'The {plant_name} is growing new leaves',
    note: 'Seen in {container_label}.',
  },
  'observe.confirm.flowering': {
    headline: 'The {plant_name} flowered',
    note: 'First flowers in {container_label}.',
  },
  'observe.confirm.fruiting': {
    headline: 'The {plant_name} set fruit',
    note: 'First fruit in {container_label}.',
  },
  'observe.confirm.harvest': {
    headline: 'The {plant_name} is ready to pick',
    note: 'Seen in {container_label}.',
  },
};

function stageObservationTemplate<const Id extends StageObservation>(
  id: Id,
): IdentifiedTemplate<Id> {
  return {
    id,
    family: 'observe.confirm',
    work_group: id,
    required_slots: ['plant_name', 'container_label', 'observation'],
    measurement_slots: {},
    headline: STAGE_OBSERVATION_HEADLINES[id],
    card_body: '{observation}',
    diary: STAGE_OBSERVATION_DIARY[id],
    instructions: [
      'Look at the {plant_name} in {container_label}.',
      '{observation}',
      'If you see it, say so and the next tasks will start.',
      "Not yet? I'll ask again in a few days.",
    ].join('\n'),
    success_criterion: STAGE_OBSERVATION_SUCCESS[id],
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  };
}

const STAGE_ASSUMPTION_HEADLINES: Readonly<Record<StageAssumption, string>> = {
  'observe.assumed.germinated': 'I think the {plant_name} is up',
  'observe.assumed.seedling': 'I think the {plant_name} is growing',
  'observe.assumed.vegetative': 'I think the {plant_name} has leaves',
  'observe.assumed.flowering': 'I think the {plant_name} is flowering',
  'observe.assumed.fruiting': 'I think the {plant_name} has fruit',
  'observe.assumed.harvest': 'I think the {plant_name} is ready',
};

const NOT_YET_BODY = "Tap Not yet if it isn't.";

function assumptionBody(id: StageAssumption): string {
  return id === 'observe.assumed.germinated' ? "Tap Not up yet if it isn't." : NOT_YET_BODY;
}

function stageAssumptionTemplate<const Id extends StageAssumption>(id: Id): IdentifiedTemplate<Id> {
  return {
    id,
    family: 'observe.confirm',
    work_group: id,
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: STAGE_ASSUMPTION_HEADLINES[id],
    card_body: assumptionBody(id),
    instructions: [
      "You haven't said how the {plant_name} in {container_label} is doing, so I'm planning as if it got there.",
      "If it isn't, say so here and I'll move it back a stage.",
    ].join('\n'),
    success_criterion: 'The {plant_name} is on the right stage.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  };
}

const STAGE_EXIT_HEADLINES: Readonly<Record<StageExit, string>> = {
  'observe.exit.germinated': 'No {plant_name} shoots yet?',
  'observe.exit.germinated.sowing_closed': 'No {plant_name} shoots yet?',
  'observe.exit.seedling': 'No {plant_name} seedlings yet?',
  'observe.exit.vegetative': 'No new {plant_name} leaves yet?',
  'observe.exit.flowering': 'No {plant_name} flowers yet?',
  'observe.exit.fruiting': 'No {plant_name} fruit yet?',
  'observe.exit.harvest': 'Still no {plant_name} to pick?',
};

const OFFERS_TO_SOW_AGAIN: StageExit = 'observe.exit.germinated';

const GERMINATION_EXITS: readonly StageExit[] = [
  OFFERS_TO_SOW_AGAIN,
  'observe.exit.germinated.sowing_closed',
];

const NOT_UP_YET = "The {plant_name} in {container_label} isn't up yet.";

const NOT_THERE_YET = "The {plant_name} in {container_label} isn't there yet.";

const TAKE_AS_FAILED = "If you think it's gone, take it as failed and I'll stop its tasks.";

const LEAVE_IT = "Leave it and I won't ask again.";

function exitBody(id: StageExit): string {
  if (id === OFFERS_TO_SOW_AGAIN) return 'Nothing up yet? Sow again, or take it as failed.';
  return id === 'observe.exit.germinated.sowing_closed'
    ? 'Nothing up yet? Take it as failed.'
    : 'Take it as failed.';
}

function exitInstructions(id: StageExit): string {
  const where = GERMINATION_EXITS.includes(id) ? NOT_UP_YET : NOT_THERE_YET;
  const sowAgain = id === OFFERS_TO_SOW_AGAIN ? ['You can sow again.'] : [];
  return [where, ...sowAgain, TAKE_AS_FAILED, LEAVE_IT].join('\n');
}

function exitSuccess(id: StageExit): string {
  return id === OFFERS_TO_SOW_AGAIN
    ? 'The {plant_name} is sown again, taken off your list, or left to grow.'
    : 'The {plant_name} is taken off your list, or left to grow.';
}

function stageExitTemplate<const Id extends StageExit>(id: Id): IdentifiedTemplate<Id> {
  return {
    id,
    family: 'observe.confirm',
    work_group: id,
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: STAGE_EXIT_HEADLINES[id],
    card_body: exitBody(id),
    instructions: exitInstructions(id),
    success_criterion: exitSuccess(id),
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  };
}

export const OBSERVE_CONFIRM_TEMPLATES = [
  {
    id: 'observe.confirm.missed_job',
    family: 'observe.confirm',
    work_group: 'observe.confirm.missed_job',
    required_slots: ['job', 'plant_name', 'container_label', 'closed_on'],
    measurement_slots: {},
    headline: 'Did you {job}?',
    card_body:
      'The {plant_name} in {container_label}, due by {closed_on}. Tell me either way so your diary is right.',
    instructions: [
      "This was due by {closed_on}, and you didn't say whether you did it.",
      'Either answer settles it. If it was done, tell me which day and it goes in the diary on that day.',
      "If it wasn't, say so and I'll stop asking about it instead of guessing.",
      'Everything after it depends on the answer: when the {plant_name} is next due, and what I write down about this week.',
    ].join('\n'),
    success_criterion: 'The task leaves your list.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'observe.confirm.frost_check',
    family: 'observe.confirm',
    work_group: 'observe.confirm.frost_check',
    required_slots: ['crop_name', 'container_label', 'covered_on'],
    measurement_slots: {},
    headline: 'Did the {crop_name} come through the frost?',
    card_body: 'You covered it on {covered_on}.',
    instructions: [
      'Look at the {crop_name} in {container_label}.',
      'If the leaves look fine, say Yes.',
      "If they're black or soft, say No and I'll take it off your list.",
    ].join('\n'),
    success_criterion:
      "The {crop_name} stays on your list if it came through, and leaves it if it didn't.",
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  ...STAGE_OBSERVATIONS.map(stageObservationTemplate),
  ...STAGE_ASSUMPTIONS.map(stageAssumptionTemplate),
  ...STAGE_EXITS.map(stageExitTemplate),
] as const satisfies readonly TaskTemplate[];
