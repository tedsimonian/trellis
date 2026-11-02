import type {
  CropCategory,
  HeatRelief,
  HeatStressResponse,
  LengthUnit,
  MeasurementUnit,
  TaskFamily,
  VolumeUnit,
} from '@trellis/domain';

import { hardeningCheckInTemplateId } from './hardening-check-in.js';
import { TOO_LATE_TEMPLATE_ID } from './too-late-notice.js';

export type MeasurementSlot =
  | { readonly unit: MeasurementUnit; readonly rendering: 'figure' }
  | { readonly unit: LengthUnit; readonly rendering: 'water_over_area' }
  | { readonly unit: VolumeUnit; readonly rendering: 'amount_to_buy' };

export interface TaskTechnique {
  readonly question: string;
  readonly hide: string;
  readonly method: string;
}

export type WorkGroup =
  | 'sow.direct'
  | 'sow.indoor'
  | 'sow.succession'
  | 'harden_off.run'
  | 'transplant.plant_out'
  | 'water.outdoor'
  | 'water.indoor'
  | 'water.greenhouse'
  | 'thin.seedlings'
  | 'pot_on'
  | 'support.stake'
  | 'prune.pinch.side_shoots'
  | 'prune.pinch.growing_tip'
  | 'pollinate.by_insects'
  | 'frost.protect.cover'
  | 'frost.protect.bring_in'
  | 'frost.protect.last_picking'
  | 'heat.protect'
  | 'greenhouse.condition.hold_band'
  | 'greenhouse.vent'
  | 'graft'
  | 'acquire.seed'
  | 'acquire.plant'
  | 'acquire.growing_medium'
  | 'acquire.support'
  | 'harvest'
  | 'observe.confirm.missed_job'
  | 'end_of_life.is_it_finished'
  | 'end_of_life.too_late'
  | StageObservation;

export interface TaskTemplate {
  readonly id: string;
  readonly family: TaskFamily;
  readonly work_group: WorkGroup;
  readonly required_slots: readonly string[];
  readonly measurement_slots: Readonly<Record<string, MeasurementSlot>>;
  readonly headline: string;
  readonly card_body: string;
  readonly instructions: string;
  readonly diary?: DiaryPair;
  readonly success_criterion: string;
  readonly technique?: TaskTechnique;
  readonly model_writable_slots: readonly string[];
  readonly safety_critical: boolean;
  readonly fallback_clauses: Readonly<Record<string, string>>;
}

const MILLIMETRES: MeasurementSlot = { unit: 'mm', rendering: 'figure' };

const CENTIMETRES: MeasurementSlot = { unit: 'cm', rendering: 'figure' };

const TEMPERATURE: MeasurementSlot = { unit: 'C', rendering: 'figure' };

const WATER_OVER_AREA: MeasurementSlot = { unit: 'mm', rendering: 'water_over_area' };

const LITRES_TO_BUY: MeasurementSlot = { unit: 'l', rendering: 'amount_to_buy' };

const THINNING: TaskTechnique = {
  question: 'How do I thin?',
  hide: 'Hide how to thin',
  method: [
    'Snip the weaker seedling of each close pair at soil level. Leave the stronger one standing.',
    "Don't pull it. Pulling disturbs the roots you keep.",
  ].join(' '),
};

const HARDENING_OFF: TaskTechnique = {
  question: 'What does hardening off mean?',
  hide: 'Hide what hardening off means',
  method: [
    'A plant raised indoors has soft leaves and has never felt wind.',
    'Going outside for a little longer each day thickens the leaf surface and stiffens the stem, until it can stand a full day and then a night outside.',
    "Nothing looks wrong before you start. That's why it's easy to skip, and costly.",
  ].join(' '),
};

const TRANSPLANTING: TaskTechnique = {
  question: 'How do I transplant one?',
  hide: 'Hide how to transplant one',
  method: [
    'Water the plant in its pot an hour beforehand, then tip the pot over and let the root ball slide out instead of pulling the plant up by its stem.',
    'Set it in the hole as deep as it was growing before. Press the soil back around it, then water it well right away so the soil settles against the roots.',
  ].join(' '),
};

const PINCHING_SIDE_SHOOTS: TaskTechnique = {
  question: 'How do I tell a side shoot from a leaf?',
  hide: 'Hide how to tell them apart',
  method: [
    'A leaf joins the main stem on its own. A side shoot comes out of the V between that leaf and the stem, and it carries small leaves of its own.',
    "Take it off while it's still soft and it snaps off cleanly with your fingertips. Left a week, it becomes a stem, and removing it leaves a wound.",
  ].join(' '),
};

const PINCHING_TIPS: TaskTechnique = {
  question: 'How do I pinch out a tip?',
  hide: 'Hide how to pinch out a tip',
  method: [
    'Follow a stem up to the topmost pair of leaves you want to keep, and take off the growth above it just clear of them.',
    'Soft young growth comes away cleanly and needs no tool.',
    'The plant answers by branching from the pair of leaves below the cut, which is how one stem becomes a bushy plant.',
  ].join(' '),
};

const STAKING: TaskTechnique = {
  question: 'How do I tie it in?',
  hide: 'Hide how to tie it in',
  method: [
    'Loop the tie around the support, cross it over itself, then bring it around the stem, so the stem sits in one loop and the support in the other.',
    'That figure eight holds the stem clear of the support and leaves it room to thicken.',
    'Look at the ties every few weeks and loosen any that have gone tight.',
  ].join(' '),
};

const JUDGING_RIPENESS: TaskTechnique = {
  question: 'How do I pick one?',
  hide: 'Hide how to pick one',
  method: [
    "Hold the stem steady and lift or twist the fruit away from it, so you don't pull the plant about.",
    "Anything that doesn't come away easily isn't ready yet.",
    "Pick while it's still cool in the morning. Take what's ready, but don't clear the plant.",
  ].join(' '),
};

const STAGE_OBSERVATIONS = [
  'observe.confirm.germinated',
  'observe.confirm.seedling',
  'observe.confirm.vegetative',
  'observe.confirm.flowering',
  'observe.confirm.fruiting',
  'observe.confirm.harvest',
] as const;

export type StageObservation = (typeof STAGE_OBSERVATIONS)[number];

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

function stageObservationTemplate(id: StageObservation): TaskTemplate {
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

interface FinishedWording {
  readonly headline: string;
  readonly body: string;
}

const IS_IT_FINISHED = 'Is the {plant_name} finished?';

const FINISHED_WORDING: Readonly<Record<string, FinishedWording>> = {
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

function finishedTemplate(id: string): TaskTemplate {
  const wording = FINISHED_WORDING[id];
  if (wording === undefined) {
    throw new Error(`No wording is written for the finished question ${id}.`);
  }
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
      "If there's more to come, I'll stop asking.",
    ].join('\n'),
    success_criterion:
      "The {plant_name} stops asking for water and picking once you say it's done.",
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  };
}

function tooLateTemplate(): TaskTemplate {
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

interface SowDirectPlace {
  readonly id: string;
  readonly headline: string;
  readonly method: readonly string[];
  readonly diaryHeadline: string;
  readonly timing: { readonly minimumStated: string | null; readonly noMinimum: string } | null;
  readonly sowing: SowingShape;
}

interface SowingShape {
  readonly required: readonly string[];
  readonly measured: Readonly<Record<string, MeasurementSlot>>;
  readonly cardBody: string;
  readonly successCriterion: string;
}

const SOWN_IN_ROWS: SowingShape = {
  required: ['spacing'],
  measured: { spacing: CENTIMETRES },
  cardBody:
    'Sow the seeds thinly in {container_label}, about {sow_depth} deep. Later, thin the seedlings to {spacing} apart.',
  successCriterion:
    'Seedlings come up evenly. Bare patches usually mean the seed went in too deep.',
};

const SOWN_IN_A_PLANTER: SowingShape = {
  required: ['plants_per_container', 'planters_sown'],
  measured: {},
  cardBody:
    'Sow seeds in {container_label}, about {sow_depth} deep. Later, thin to {plants_per_container} {plants_per_container:seedling|seedlings}{planters_sown:| in each}.',
  successCriterion:
    'Seedlings come up in the planter. Bare soil usually means the seed went in too deep.',
};

const SOW_IN_A_BED: readonly string[] = [
  'Make a shallow groove about {sow_depth} deep. Sow the seeds thinly along it.',
  'Cover them and press the soil down gently.',
  'When the seedlings have their first true leaves, thin them to about {spacing} apart.',
];

const SOW_IN_A_PLANTER: readonly string[] = [
  'Press the seeds about {sow_depth} deep into damp potting mix.',
  'Cover them and keep the mix damp.',
  'When the seedlings have their first true leaves, thin to {plants_per_container} {plants_per_container:seedling|seedlings}{planters_sown:| in each}.',
];

const SOW_UNDER_GLASS: readonly string[] = [
  'Sow the seeds thinly, about {sow_depth} deep.',
  'Cover them lightly and press them down gently.',
  'When the seedlings have their first true leaves, thin them to about {spacing} apart.',
];

const SOW_OUTDOORS_TIMING = {
  minimumStated:
    "It's the right time to sow this outdoors. The soil needs to be at least {soil_temp_min}.",
  noMinimum: "It's the right time to sow this outdoors.",
};

const SOW_IN_THE_GREENHOUSE_TIMING = {
  minimumStated: null,
  noMinimum: "It's the right time to sow this in the greenhouse.",
};

const SOW_DIRECT_PLACES: readonly SowDirectPlace[] = [
  {
    id: 'sow.direct.open_window',
    headline: 'Sow {plant_name} outdoors',
    method: SOW_IN_A_BED,
    diaryHeadline: 'Sowed the {plant_name} outdoors',
    timing: SOW_OUTDOORS_TIMING,
    sowing: SOWN_IN_ROWS,
  },
  {
    id: 'sow.direct.in_a_planter',
    headline: 'Sow {plant_name} seeds',
    method: SOW_IN_A_PLANTER,
    diaryHeadline: 'Sowed the {plant_name}',
    timing: SOW_OUTDOORS_TIMING,
    sowing: SOWN_IN_A_PLANTER,
  },
  {
    id: 'sow.direct.in_the_greenhouse',
    headline: 'Sow {plant_name} seeds',
    method: SOW_UNDER_GLASS,
    diaryHeadline: 'Sowed the {plant_name}',
    timing: SOW_IN_THE_GREENHOUSE_TIMING,
    sowing: SOWN_IN_ROWS,
  },
  {
    id: 'sow.direct.in_a_greenhouse_planter',
    headline: 'Sow {plant_name} seeds',
    method: SOW_IN_A_PLANTER,
    diaryHeadline: 'Sowed the {plant_name}',
    timing: SOW_IN_THE_GREENHOUSE_TIMING,
    sowing: SOWN_IN_A_PLANTER,
  },
  {
    id: 'sow.direct.indoors',
    headline: 'Sow {plant_name} seeds',
    method: ['You can sow this indoors at any time of year.', ...SOW_IN_A_PLANTER],
    diaryHeadline: 'Sowed the {plant_name}',
    timing: null,
    sowing: SOWN_IN_A_PLANTER,
  },
];

interface SoilMinimum {
  readonly required: readonly string[];
  readonly measured: Readonly<Record<string, MeasurementSlot>>;
}

const SOIL_MINIMUM_STATED: SoilMinimum = {
  required: ['soil_temp_min'],
  measured: { soil_temp_min: TEMPERATURE },
};

const NO_SOIL_MINIMUM: SoilMinimum = { required: [], measured: {} };

interface WeatherClause {
  readonly lines: readonly string[];
  readonly writable: readonly string[];
  readonly fallback: Readonly<Record<string, string>>;
}

const NO_WEATHER_CLAUSE: WeatherClause = { lines: [], writable: [], fallback: {} };

function weatherClause(clause: string): WeatherClause {
  return {
    lines: ['{connective_weather_clause}'],
    writable: ['connective_weather_clause'],
    fallback: { connective_weather_clause: clause },
  };
}

function sowDirectTemplate(
  place: SowDirectPlace,
  id: string,
  soil: SoilMinimum,
  clause: WeatherClause,
): TaskTemplate {
  return {
    id,
    family: 'sow.direct',
    work_group: 'sow.direct',
    required_slots: [
      'plant_name',
      'container_label',
      'sow_depth',
      ...place.sowing.required,
      ...soil.required,
    ],
    measurement_slots: { sow_depth: MILLIMETRES, ...place.sowing.measured, ...soil.measured },
    headline: place.headline,
    card_body: place.sowing.cardBody,
    instructions: [...clause.lines, ...place.method].join('\n'),
    diary: {
      headline: place.diaryHeadline,
      note: 'Sown in {container_label}, about {sow_depth} deep.',
    },
    success_criterion: place.sowing.successCriterion,
    technique: THINNING,
    model_writable_slots: clause.writable,
    safety_critical: false,
    fallback_clauses: clause.fallback,
  };
}

function sowDirectTemplates(place: SowDirectPlace): readonly TaskTemplate[] {
  const { id, timing } = place;
  if (timing === null) return [sowDirectTemplate(place, id, NO_SOIL_MINIMUM, NO_WEATHER_CLAUSE)];
  const unread = sowDirectTemplate(
    place,
    `${id}_unread`,
    NO_SOIL_MINIMUM,
    weatherClause(timing.noMinimum),
  );
  if (timing.minimumStated === null) return [unread];
  return [
    sowDirectTemplate(place, id, SOIL_MINIMUM_STATED, weatherClause(timing.minimumStated)),
    unread,
  ];
}

const SOW_INDOOR_DIARY: DiaryPair = {
  headline: 'Sowed the {plant_name} indoors',
  note: 'About {sow_depth} deep in seed-starting mix, somewhere warm and bright.',
};

const SOW_INDOOR_SUCCESS =
  'Green shoots come up evenly across the tray. If nothing comes up, the mix probably dried out on top.';

interface SowIndoorPlace {
  readonly id: string;
  readonly moves: string;
  readonly clause: string | null;
}

const TOO_COLD_OUTSIDE = "It's too cold outside for this one yet, so it starts indoors.";

function sowIndoorTemplate(place: SowIndoorPlace): TaskTemplate {
  const { clause } = place;
  return {
    id: place.id,
    family: 'sow.indoor',
    work_group: 'sow.indoor',
    required_slots: ['plant_name', 'sow_depth', 'weeks_to_planting_out'],
    measurement_slots: { sow_depth: MILLIMETRES },
    headline: 'Start {plant_name} seeds indoors',
    card_body:
      'Sow about {sow_depth} deep in damp seed-starting mix, somewhere warm and bright. They move to their spot in about {weeks_to_planting_out} {weeks_to_planting_out:week|weeks}.',
    instructions: [
      clause === null
        ? 'You can start these indoors at any time of year.'
        : '{connective_weather_clause}',
      'Fill a small pot or tray with damp seed-starting mix and sow about {sow_depth} deep.',
      'Keep it somewhere warm and bright, and keep the mix just damp.',
      place.moves,
    ].join('\n'),
    diary: SOW_INDOOR_DIARY,
    success_criterion: SOW_INDOOR_SUCCESS,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: clause === null ? {} : { connective_weather_clause: clause },
  };
}

interface VentPlace {
  readonly suffix: string;
  readonly required: readonly string[];
  readonly body: string;
  readonly why: string;
}

interface VentSpan {
  readonly id: string;
  readonly when: string;
  readonly note: string;
}

const VENT_SPANS: readonly VentSpan[] = [
  {
    id: 'greenhouse.vent.hot_day',
    when: 'today',
    note: 'A hot, bright day, reaching {outdoor_max} outside.',
  },
  {
    id: 'greenhouse.vent.hot_spell',
    when: 'over the next few days',
    note: 'A hot, bright spell, reaching {outdoor_max} outside at its hottest.',
  },
];

function ventTemplates(place: VentPlace): readonly TaskTemplate[] {
  return VENT_SPANS.map((span) => ventTemplate(place, span));
}

function ventTemplate(place: VentPlace, span: VentSpan): TaskTemplate {
  const when = (line: string): string => line.replace('{when}', span.when);
  return {
    id: `${span.id}${place.suffix}`,
    family: 'greenhouse.vent',
    work_group: 'greenhouse.vent',
    required_slots: place.required,
    measurement_slots: place.required.includes('crop_ceiling')
      ? { outdoor_max: TEMPERATURE, crop_ceiling: TEMPERATURE }
      : { outdoor_max: TEMPERATURE },
    headline: 'Open the greenhouse while it stays hot',
    card_body: when(place.body),
    instructions: [
      when("It'll reach {outdoor_max} outside {when}, with the sun out most of the day."),
      place.why,
      'Open the vents each morning while this hot spell lasts, before the sun is on the glass, and close them again before evening.',
    ].join('\n'),
    diary: {
      headline: 'Opened the greenhouse vents',
      note: span.note,
    },
    success_criterion:
      'The air inside moves rather than sitting still, and the leaves are flat in the afternoon rather than curled or drooping.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  };
}

interface HardeningPlace {
  readonly suffix: string;
  readonly settles: string;
  readonly goesOut: string;
  readonly ready: string;
  readonly alreadyOut: string;
}

const HARDENING_PLACES: readonly HardeningPlace[] = [
  {
    suffix: '',
    settles: '{plant_count:It can|They can} stay outside from around {planting_out_date}.',
    goesOut: '{plant_count:it goes|they go} outside for good',
    ready: 'That plant is ready to stay outside.',
    alreadyOut: "{plant_count:it's|they're} already outside for good",
  },
  {
    suffix: '_bed',
    settles: '{plant_count:It goes|They go} in the ground around {planting_out_date}.',
    goesOut: '{plant_count:it goes|they go} in the ground',
    ready: 'That plant is ready for the ground.',
    alreadyOut: "{plant_count:it's|they're} already in the ground",
  },
];

function hardeningCheckInTemplate(place: HardeningPlace, slid: boolean): TaskTemplate {
  return {
    id: hardeningCheckInTemplateId(slid, place.suffix),
    family: 'harden_off',
    work_group: 'harden_off.run',
    required_slots: slid
      ? ['hardening_names', 'hardening_crops', 'plant_count', 'missed_days', 'planting_out_date']
      : ['hardening_names', 'hardening_crops', 'plant_count', 'missed_days'],
    measurement_slots: {},
    headline: 'Have you kept putting {plant_count:it|them} outside?',
    card_body:
      "I haven't heard about the last {missed_days} {missed_days:day|days} of hardening off the {hardening_names}. If you kept going, I'll count those days. If not, I'll start again at day 1.",
    instructions: [
      '{hardening_crops}',
      "You haven't told me about the last {missed_days} {missed_days:day|days} of hardening off the {hardening_names}.",
      "If you kept putting {plant_count:it|them} outside, say so and I'll count those days.",
      "If you didn't, say so and I'll start again at day 1, so the plants get used to the sun and wind a little at a time.",
      ...(slid
        ? [
            `Planting out was meant for around {planting_out_date}. If ${place.alreadyOut}, say so and I'll stop asking about hardening off.`,
          ]
        : []),
    ].join('\n'),
    success_criterion:
      'Your answer sets where hardening off picks up, so the next card asks for the right amount of time outside.',
    technique: HARDENING_OFF,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  };
}

function hardeningTemplates(place: HardeningPlace): readonly TaskTemplate[] {
  return [
    hardeningCheckInTemplate(place, false),
    hardeningCheckInTemplate(place, true),
    {
      id: `harden_off.first_day${place.suffix}`,
      family: 'harden_off',
      work_group: 'harden_off.run',
      required_slots: [
        'hardening_names',
        'hardening_crops',
        'plant_count',
        'hardening_days',
        'planting_out_date',
      ],
      measurement_slots: {},
      headline: 'Start hardening off the {hardening_names}',
      card_body:
        'Put the {hardening_names} outside for 1 hour today, in shade and out of the wind. Then bring {plant_count:it|them} in. Add time each day for {hardening_days} {hardening_days:day|days}.',
      instructions: [
        '{hardening_crops}',
        '{connective_weather_clause}',
        'Put {plant_count:the plant|the plants} outside for 1 hour today, in shade and out of the wind. Then bring {plant_count:it|them} in.',
        'Leave {plant_count:it|them} out a little longer each day, for {hardening_days} {hardening_days:day|days} in all.',
        place.settles,
      ].join('\n'),
      diary: {
        headline: 'Started hardening off the {hardening_names}',
        note: `1 hour outside, in shade and out of the wind. {hardening_days} {hardening_days:day|days} of this before ${place.goesOut}.`,
      },
      success_criterion:
        'The plants look just as they did when they went out. Wilted or bleached leaves mean the spot was too bright or windy for a first day.',
      technique: HARDENING_OFF,
      model_writable_slots: ['connective_weather_clause'],
      safety_critical: false,
      fallback_clauses: {
        connective_weather_clause:
          'A plant moved straight from indoors to the garden can get a shock it may not recover from.',
      },
    },
    {
      id: `harden_off.sheltered${place.suffix}`,
      family: 'harden_off',
      work_group: 'harden_off.run',
      required_slots: [
        'hardening_names',
        'hardening_crops',
        'plant_count',
        'hardening_day',
        'outdoor_hours',
        'planting_out_date',
      ],
      measurement_slots: {},
      headline: 'Harden off the {hardening_names}, day {hardening_day}',
      card_body: `{outdoor_hours} {outdoor_hours:hour|hours} outside today, in shade and out of the wind. Then bring the {hardening_names} in. ${place.settles}`,
      instructions: [
        '{hardening_crops}',
        '{connective_weather_clause}',
        'Put {plant_count:the plant|the plants} outside for {outdoor_hours} {outdoor_hours:hour|hours} today, in the same shaded, sheltered spot. Then bring {plant_count:it|them} in.',
        "If you can't get to it today, do this day tomorrow instead. You'll pick up where you left off.",
      ].join('\n'),
      diary: {
        headline: 'Hardened off the {hardening_names}, day {hardening_day}',
        note: `{outdoor_hours} {outdoor_hours:hour|hours} outside, still in shade and out of the wind. ${place.settles}`,
      },
      success_criterion:
        'The leaves stay firm and green through the whole session. A plant that wilts in the shade needs water, not more shelter.',
      technique: HARDENING_OFF,
      model_writable_slots: ['connective_weather_clause'],
      safety_critical: false,
      fallback_clauses: {
        connective_weather_clause: 'Day {hardening_day}, and a little longer than yesterday.',
      },
    },
    {
      id: `harden_off.open_sun${place.suffix}`,
      family: 'harden_off',
      work_group: 'harden_off.run',
      required_slots: [
        'hardening_names',
        'hardening_crops',
        'plant_count',
        'hardening_day',
        'outdoor_hours',
        'planting_out_date',
      ],
      measurement_slots: {},
      headline: 'Harden off the {hardening_names}, day {hardening_day}',
      card_body: `{outdoor_hours} {outdoor_hours:hour|hours} outside in full sun today. Bring the {hardening_names} in for the night. ${place.settles}`,
      instructions: [
        '{hardening_crops}',
        '{connective_weather_clause}',
        'Put {plant_count:the plant|the plants} outside in full sun today for {outdoor_hours} {outdoor_hours:hour|hours}.',
        'Bring {plant_count:the plant|the plants} in for the night.',
        "Keep the potting mix just damp. {plant_count:It'll|They'll} dry out faster outside than indoors.",
      ].join('\n'),
      diary: {
        headline: 'Hardened off the {hardening_names}, day {hardening_day}',
        note: `{outdoor_hours} {outdoor_hours:hour|hours} outside in full sun, then in for the night. ${place.settles}`,
      },
      success_criterion:
        'The leaves take a full day of sun without bleaching or scorching. Pale patches mean they got too much sun too fast. Give them another shaded day, then try again.',
      technique: HARDENING_OFF,
      model_writable_slots: ['connective_weather_clause'],
      safety_critical: false,
      fallback_clauses: {
        connective_weather_clause:
          "{plant_count:It's|They've} had enough gradual sun to stand a full day of it now.",
      },
    },
    {
      id: `harden_off.overnight${place.suffix}`,
      family: 'harden_off',
      work_group: 'harden_off.run',
      required_slots: [
        'hardening_names',
        'hardening_crops',
        'plant_count',
        'hardening_day',
        'planting_out_date',
      ],
      measurement_slots: {},
      headline: 'Leave the {hardening_names} out overnight',
      card_body: `Leave the {hardening_names} outside tonight. This is the last step. ${place.settles}`,
      instructions: [
        '{hardening_crops}',
        '{connective_weather_clause}',
        'Leave {plant_count:the plant|the plants} outside tonight.',
        'This is the last step.',
        place.settles,
      ].join('\n'),
      diary: {
        headline: 'Left the {hardening_names} out overnight',
        note: `Day {hardening_day}, the last step. ${place.settles}`,
      },
      success_criterion: `The plants stand out all night and look the same in the morning as they did at dusk. ${place.ready}`,
      technique: HARDENING_OFF,
      model_writable_slots: ['connective_weather_clause'],
      safety_critical: false,
      fallback_clauses: {
        connective_weather_clause: 'Day {hardening_day}, and no frost is forecast tonight.',
      },
    },
  ];
}

const AUTHORED_TEMPLATES: readonly TaskTemplate[] = [
  ...SOW_DIRECT_PLACES.flatMap(sowDirectTemplates),
  sowIndoorTemplate({
    id: 'sow.indoor.open_window',
    moves:
      'After the last frost, in about {weeks_to_planting_out} {weeks_to_planting_out:week|weeks}, they move outside.',
    clause: TOO_COLD_OUTSIDE,
  }),
  sowIndoorTemplate({
    id: 'sow.indoor.open_window_greenhouse',
    moves:
      'After the last frost, in about {weeks_to_planting_out} {weeks_to_planting_out:week|weeks}, they move into the greenhouse.',
    clause: TOO_COLD_OUTSIDE,
  }),
  sowIndoorTemplate({
    id: 'sow.indoor.indoors',
    moves:
      "In about {weeks_to_planting_out} {weeks_to_planting_out:week|weeks}, they'll be big enough to move to their spot.",
    clause: null,
  }),
  {
    id: 'sow.succession.next_batch',
    family: 'sow.succession',
    work_group: 'sow.succession',
    required_slots: ['plant_name', 'container_label', 'sow_depth', 'days_since_last_sowing'],
    measurement_slots: { sow_depth: MILLIMETRES },
    headline: 'Sow another batch of {plant_name}',
    card_body:
      'Sow a few more {plant_name} seeds in {container_label}, about {sow_depth} deep. The last sowing was {days_since_last_sowing} {days_since_last_sowing:day|days} ago.',
    instructions: [
      'Sow a few seeds about {sow_depth} deep. Cover them and press the soil down gently.',
      "Leave what's already growing where it is.",
    ].join('\n'),
    diary: {
      headline: 'Sowed another batch of {plant_name}',
      note: 'A few more seeds in {container_label}, about {sow_depth} deep. The last sowing was {days_since_last_sowing} {days_since_last_sowing:day|days} before.',
    },
    success_criterion: 'Young plants come up behind the ones already growing.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  ...HARDENING_PLACES.flatMap(hardeningTemplates),
  {
    id: 'transplant.plant_out',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'container_label', 'spacing'],
    measurement_slots: { spacing: CENTIMETRES },
    headline: 'Transplant the {plant_name}',
    card_body:
      'Plant the {plant_name} in {container_label}, {spacing} apart and as deep as before. Then water well.',
    instructions: [
      '{connective_weather_clause}',
      'Dig a hole a little wider than the pot and set the plant in as deep as it was growing before.',
      'Space the plants about {spacing} apart.',
      'Firm the soil around each one and water it well.',
    ].join('\n'),
    diary: {
      headline: 'Transplanted the {plant_name}',
      note: 'Into {container_label}, about {spacing} apart and as deep as they were growing before.',
    },
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    technique: TRANSPLANTING,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: 'The frosts have finished, so these can go outside now.',
    },
  },
  {
    id: 'transplant.plant_out_planter',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'container_label', 'plants_per_container'],
    measurement_slots: {},
    headline: 'Transplant the {plant_name}',
    card_body:
      'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label}, as deep as {plants_per_container:it was|they were} growing before. Then water {plants_per_container:it|them} well.',
    instructions: [
      '{connective_weather_clause}',
      'Fill {container_label} with potting mix and set {plants_per_container} {plants_per_container:plant|plants} in it, as deep as {plants_per_container:it was|they were} growing before.',
      'Firm the mix around the roots.',
      'Water until water runs from the bottom.',
    ].join('\n'),
    diary: {
      headline: 'Transplanted the {plant_name}',
      note: 'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label}, as deep as {plants_per_container:it was|they were} growing before.',
    },
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    technique: TRANSPLANTING,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: 'The frosts have finished, so these can go outside now.',
    },
  },
  {
    id: 'water.outdoor.dry_spell',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: ['plant_name', 'container_label', 'water_depth', 'water_per_area'],
    measurement_slots: {
      water_depth: MILLIMETRES,
      water_per_area: WATER_OVER_AREA,
    },
    headline: 'Water the {plant_name}',
    card_body:
      'Give {container_label} about {water_depth} of water. Water the soil at the base of the plants, not the leaves.',
    instructions: [
      '{connective_weather_clause}',
      'Give {container_label} about {water_depth} of water.',
      "In a bed, that's {water_per_area}.",
      'Water the soil at the base of the plants, not the leaves.',
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name}',
      note: 'About {water_depth} over {container_label}, at the base of the plants rather than over the leaves.',
    },
    success_criterion:
      'The soil is damp well below the surface rather than only on top, and the plants that wilted in the afternoon are standing up again by evening.',
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: "There isn't enough rain in the forecast for this plant.",
    },
  },
  {
    id: 'water.outdoor.keep_it_even',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: [
      'plant_name',
      'container_label',
      'water_depth',
      'water_per_area',
      'fault_names',
    ],
    measurement_slots: {
      water_depth: MILLIMETRES,
      water_per_area: WATER_OVER_AREA,
    },
    headline: 'Water the {plant_name}',
    card_body:
      'Give {container_label} about {water_depth} of water. Steady watering prevents {fault_names}.',
    instructions: [
      '{connective_weather_clause}',
      'Give {container_label} about {water_depth} of water.',
      "In a bed, that's {water_per_area}.",
      'Water the soil at the base of the plants, not the leaves.',
      "Keep it even from here on. Letting the soil dry out and then soaking it causes {fault_names}. It looks like a disease, but it isn't.",
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name}',
      note: 'About {water_depth} over {container_label}. Steady watering helps prevent {fault_names}.',
    },
    success_criterion:
      'The soil stays evenly damp between waterings instead of swinging from dry to soaked. That helps prevent {fault_names}.',
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: "There isn't enough rain in the forecast for this plant.",
    },
  },
  {
    id: 'water.outdoor.planter_dry_spell',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: 'Water the {plant_name}',
    card_body:
      'Water {container_label} until water runs from the bottom. Aim at the base of the plants, not the leaves.',
    instructions: [
      '{connective_weather_clause}',
      'Water the potting mix slowly until water runs out of the bottom of the planter.',
      'Water the mix at the base of the plants, not the leaves.',
      'A planter dries out faster than a bed, so check it again on the next dry day.',
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name}',
      note: 'Until water ran from the bottom of {container_label}.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and the planter feels heavy when you lift it.',
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: "There isn't enough rain in the forecast for this plant.",
    },
  },
  {
    id: 'water.outdoor.planter_keep_it_even',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: ['plant_name', 'container_label', 'fault_names'],
    measurement_slots: {},
    headline: 'Water the {plant_name}',
    card_body: 'Water {container_label} until it drains. Steady watering prevents {fault_names}.',
    instructions: [
      '{connective_weather_clause}',
      'Water the potting mix slowly until water runs out of the bottom of the planter.',
      'Water the mix at the base of the plants, not the leaves.',
      "Keep it even from here on. Letting the mix dry out and then soaking it causes {fault_names}. It looks like a disease, but it isn't.",
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name}',
      note: 'Until water ran from the bottom of {container_label}. Steady watering helps prevent {fault_names}.',
    },
    success_criterion:
      'The mix stays evenly damp between waterings instead of swinging from dry to soaked. That helps prevent {fault_names}.',
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: "There isn't enough rain in the forecast for this plant.",
    },
  },
  {
    id: 'thin.seedlings_planter',
    family: 'thin',
    work_group: 'thin.seedlings',
    required_slots: ['plant_name', 'container_label', 'plants_per_container'],
    measurement_slots: {},
    headline: 'Thin the {plant_name} seedlings',
    card_body:
      'In {container_label}, snip out the smaller seedlings so {plants_per_container} {plants_per_container:seedling|seedlings} {plants_per_container:is|are} left.',
    instructions:
      'In {container_label}, snip out the smaller seedlings so {plants_per_container} {plants_per_container:seedling|seedlings} {plants_per_container:is|are} left standing.',
    diary: {
      headline: 'Thinned the {plant_name} seedlings',
      note: '{plants_per_container} {plants_per_container:seedling|seedlings} {plants_per_container:is|are} left standing in {container_label}.',
    },
    success_criterion:
      "What's left standing has light and room on every side. It thickens up over the next week or two instead of stretching upward.",
    technique: THINNING,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'thin.seedlings',
    family: 'thin',
    work_group: 'thin.seedlings',
    required_slots: ['plant_name', 'spacing'],
    measurement_slots: { spacing: CENTIMETRES },
    headline: 'Thin the {plant_name} seedlings',
    card_body:
      'Snip out the smaller seedlings so the ones left standing are about {spacing} apart.',
    instructions:
      'Snip out the smaller seedlings so the ones left standing are about {spacing} apart.',
    diary: {
      headline: 'Thinned the {plant_name} seedlings',
      note: 'The ones left standing are about {spacing} apart.',
    },
    success_criterion:
      'The seedlings left standing have light and room on every side, and they thicken up over the next week or two instead of stretching upward.',
    technique: THINNING,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'pot_on.into_a_bigger_pot',
    family: 'pot_on',
    work_group: 'pot_on',
    required_slots: ['plant_name', 'plant_count'],
    measurement_slots: {},
    // No consulted source publishes the pot size a seedling steps through, so none is stated.
    headline: 'Move the {plant_name} to {plant_count:a bigger pot|bigger pots}',
    card_body:
      'Move the {plant_name} into {plant_count:a bigger pot|bigger pots}, as deep as {plant_count:it was|they were} growing before. Then water {plant_count:it|them} well.',
    instructions: [
      'The roots have filled the pot. Left there, they circle around it and the plant stops growing.',
      'Water {plant_count:it|them} an hour beforehand. Then tip {plant_count:it|each one} out instead of pulling it up by the stem, so the root ball comes out whole.',
      'Set it in the new pot as deep as it was growing before, and fill in around it. Then water it well so the potting mix settles against the roots.',
      'Moving {plant_count:it|them} to {plant_count:its|their} spot is a separate task later.',
    ].join('\n'),
    diary: {
      headline: 'Moved the {plant_name} to {plant_count:a bigger pot|bigger pots}',
      note: 'Into {plant_count:a bigger pot|bigger pots}, as deep as before.',
    },
    success_criterion: 'The {plant_name} keeps growing without a setback.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'support.stake',
    family: 'support',
    work_group: 'support.stake',
    required_slots: ['plant_name', 'container_label', 'support_kind'],
    measurement_slots: {},
    headline: 'Put a {support_kind} in for the {plant_name}',
    card_body:
      'Set the {support_kind} in {container_label} so it stands firm, a little clear of the stem, then tie the main stem to it loosely.',
    instructions: [
      // No consulted source publishes a stake depth for a home garden, so none is stated.
      'Set the {support_kind} in {container_label} until it stands firm when you pull on the top.',
      "Set it a little clear of the stem, so you don't drive it through the roots.",
      "Tie the main stem to it loosely, in a figure eight, so the tie doesn't cut in as the stem thickens.",
    ].join('\n'),
    diary: {
      headline: 'Put a {support_kind} in for the {plant_name}',
      note: 'In far enough to stand firm, set clear of the stem, with the main stem tied loosely to it.',
    },
    success_criterion:
      'The {support_kind} stays put when you pull on the top of it, and the plant stands upright in wind rather than hanging off the tie.',
    technique: STAKING,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'support.tie',
    family: 'support',
    work_group: 'support.stake',
    required_slots: ['plant_name'],
    measurement_slots: {},
    headline: 'Cage or tie the {plant_name}',
    card_body:
      'Put a cage around the {plant_name}, or tie it to a support that is already in place.',
    instructions: [
      'Put a cage around the {plant_name}, or tie it to a support that is already in place.',
      "Don't push in a new stake now. It can damage the roots.",
      "Tie the main stem loosely, in a figure eight, so the tie doesn't cut in as the stem thickens.",
    ].join('\n'),
    diary: {
      headline: 'Caged or tied the {plant_name}',
      note: 'Caged, or tied loosely to a support already in place.',
    },
    success_criterion: 'The plant stands upright in wind rather than hanging off its support.',
    technique: STAKING,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'prune.pinch.side_shoots',
    family: 'prune.pinch',
    work_group: 'prune.pinch.side_shoots',
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: 'Pinch out the {plant_name} side shoots',
    card_body:
      'Snap off the small shoot that grows in the V between each leaf and the main stem. Do it while the shoots are small.',
    instructions: [
      "A new shoot forms in the V where each leaf meets the main stem. It isn't a leaf, and left alone it becomes a main stem of its own.",
      "Take each one off while it's still small and soft. At that size it snaps off cleanly, with no tool.",
      'Check the plant every week. The shoots come back, and a plant that keeps them all outgrows its support.',
    ].join('\n'),
    diary: {
      headline: 'Pinched out the {plant_name} side shoots',
      note: 'In {container_label}. They come back, so this is a weekly task from here on.',
    },
    success_criterion:
      'The plant keeps one main stem, and the V where each leaf meets it stays empty. New shoots there next week mean this is working, not failing.',
    technique: PINCHING_SIDE_SHOOTS,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'prune.pinch.growing_tip',
    family: 'prune.pinch',
    work_group: 'prune.pinch.growing_tip',
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: 'Pinch out the {plant_name} tips',
    card_body: 'Cut the top off each stem just above a pair of leaves.',
    instructions: [
      'Cut the top off each stem just above a pair of leaves, leaving two to four leaves on the stem below the cut.',
      'Do it as the stems lengthen, and before any flowers open.',
    ].join('\n'),
    diary: {
      headline: 'Pinched out the {plant_name} tips',
      note: 'In {container_label}.',
    },
    success_criterion:
      'New shoots come away from the pair of leaves below the cut within a week or two, so one stem becomes several.',
    technique: PINCHING_TIPS,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'pollinate.by_insects',
    family: 'pollinate',
    work_group: 'pollinate.by_insects',
    required_slots: ['plant_name'],
    measurement_slots: {},
    headline: 'Watch for the female {plant_name} flowers',
    card_body:
      'The first flowers are male and fall off. Look for the female ones, with a small {plant_name} behind the petals.',
    instructions: [
      'The first flowers are male and fall off. Female flowers open later, each with a small {plant_name} behind the petals.',
      'Leave the open flowers to the bees.',
      'A small fruit that swells and then shrivels was not pollinated.',
    ].join('\n'),
    diary: {
      headline: 'Watched for the female {plant_name} flowers',
      note: 'The first flowers are male and fall off. A female flower has a small {plant_name} already formed behind the petals.',
    },
    success_criterion:
      'A small {plant_name} behind a spent flower keeps swelling instead of yellowing and dropping off. That one was pollinated.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'frost.protect.cover',
    family: 'frost.protect',
    work_group: 'frost.protect.cover',
    required_slots: [
      'plant_name',
      'container_label',
      'frost_night',
      'frost_probability_percent',
      'temperature_min',
    ],
    measurement_slots: { temperature_min: TEMPERATURE },
    headline: 'Cover the {plant_name}',
    card_body:
      'Frost is likely {frost_night}, with a low of about {temperature_min}. Cover {container_label} before dark.',
    instructions: [
      'Frost is likely {frost_night}, with a low of about {temperature_min}.',
      'Before dark, cover the plants with frost cloth, an old sheet or an upside-down pot.',
      'Take the cover off in the morning once the air has warmed up.',
    ].join('\n'),
    diary: {
      headline: 'Covered the {plant_name} against frost',
      note: 'Covered {container_label} before dark, with a low of about {temperature_min} forecast.',
    },
    success_criterion:
      "The plants look the same in the morning as they did at dusk. Blackened or glassy leaves mean the cover came off too early, or didn't reach the ground.",
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'frost.protect.bring_in',
    family: 'frost.protect',
    work_group: 'frost.protect.bring_in',
    required_slots: ['plant_name', 'frost_night', 'frost_probability_percent', 'temperature_min'],
    measurement_slots: { temperature_min: TEMPERATURE },
    headline: 'Bring {plant_name} in {frost_night}',
    card_body:
      'Frost is likely {frost_night}, with a low of about {temperature_min}. Bring the {plant_name} in before dark.',
    instructions: [
      'Frost is likely {frost_night}, with a low of about {temperature_min}.',
      'Carry the {plant_name} indoors or into a garage before dark.',
      'Put them back outside in the morning once the air has warmed up.',
    ].join('\n'),
    diary: {
      headline: 'Brought the {plant_name} in against frost',
      note: 'Brought the {plant_name} in before dark, with a low of about {temperature_min} forecast.',
    },
    success_criterion: 'The plants look the same in the morning as they did at dusk.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'frost.protect.last_picking',
    family: 'frost.protect',
    work_group: 'frost.protect.last_picking',
    required_slots: [
      'plant_names',
      'container_label',
      'frost_night',
      'frost_probability_percent',
      'temperature_min',
    ],
    measurement_slots: { temperature_min: TEMPERATURE },
    headline: 'Pick everything before the frost',
    card_body:
      "Frost is likely {frost_night}. It'll end the {plant_names} in {container_label}, so pick it all first.",
    instructions: [
      'Frost is likely {frost_night}, with a low of about {temperature_min}.',
      'A frost like that ends the {plant_names} for the year, so this is the last picking.',
      "Pick everything worth having from {container_label} before dark. Whatever the frost touches goes black and soft, and it won't keep.",
    ].join('\n'),
    diary: {
      headline: 'Picked the {plant_names} before the frost',
      note: 'The last picking from {container_label}, with a low of about {temperature_min} forecast.',
    },
    success_criterion: 'Everything worth keeping on the {plant_names} is picked by dark.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'heat.protect.bolt',
    family: 'heat.protect',
    work_group: 'heat.protect',
    required_slots: [
      'plant_name',
      'container_label',
      'run_days',
      'peak_temperature',
      'onset_temperature',
      'relief_steps',
    ],
    measurement_slots: { peak_temperature: TEMPERATURE, onset_temperature: TEMPERATURE },
    headline: 'Protect the {plant_name} from the heat',
    card_body:
      '{run_days} {run_days:day|days} up to {peak_temperature} are coming. Heat like that makes the {plant_name} in {container_label} flower and turn bitter.',
    instructions: [
      'The forecast has {run_days} {run_days:day|days} in a row at or above {onset_temperature}, reaching {peak_temperature}.',
      'Heat like that sends this plant to seed. It puts up a flower stalk and turns bitter.',
      '{relief_steps}',
    ].join('\n'),
    diary: {
      headline: 'Protected the {plant_name} from the heat',
      note: '{run_days} {run_days:day|days} reaching {peak_temperature} over {container_label}, which is what sends this plant to seed.',
    },
    success_criterion: 'No flower stalk comes up through the middle of the plant.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'heat.protect.flower_drop',
    family: 'heat.protect',
    work_group: 'heat.protect',
    required_slots: [
      'plant_name',
      'container_label',
      'run_days',
      'peak_temperature',
      'onset_temperature',
      'relief_steps',
    ],
    measurement_slots: { peak_temperature: TEMPERATURE, onset_temperature: TEMPERATURE },
    headline: 'Protect the {plant_name} from the heat',
    card_body:
      '{run_days} {run_days:day|days} reaching {peak_temperature} are coming. The {plant_name} in {container_label} will drop its open flowers.',
    instructions: [
      'The forecast has {run_days} {run_days:day|days} in a row at or above {onset_temperature}, reaching {peak_temperature}.',
      "Flowers that are open in that heat don't get pollinated. They yellow at the stem and fall, and the fruit they would have set never forms. The plant itself is fine and starts setting again once it cools.",
      '{relief_steps}',
    ].join('\n'),
    diary: {
      headline: 'Protected the {plant_name} from the heat',
      note: '{run_days} {run_days:day|days} reaching {peak_temperature} over {container_label}, which is what makes it drop its open flowers.',
    },
    success_criterion:
      'Open flowers stay on the plant instead of yellowing at the stem and falling, and small fruit forms behind them once the run breaks.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'heat.protect.poor_fruit_set',
    family: 'heat.protect',
    work_group: 'heat.protect',
    required_slots: [
      'plant_name',
      'container_label',
      'run_days',
      'peak_temperature',
      'onset_temperature',
      'relief_steps',
    ],
    measurement_slots: { peak_temperature: TEMPERATURE, onset_temperature: TEMPERATURE },
    headline: 'Protect the {plant_name} from the heat',
    card_body:
      "{run_days} {run_days:day|days} reaching {peak_temperature} are coming. The {plant_name} in {container_label} will open flowers that can't fruit.",
    instructions: [
      'The forecast has {run_days} {run_days:day|days} in a row at or above {onset_temperature}, reaching {peak_temperature}.',
      "This plant carries two kinds of flower. Heat pushes it toward the kind that never becomes fruit. You'll see plenty of flowers and very little behind them. Bees also stop working in that heat, so the few that could set often don't.",
      '{relief_steps}',
    ].join('\n'),
    diary: {
      headline: 'Protected the {plant_name} from the heat',
      note: "{run_days} {run_days:day|days} reaching {peak_temperature} over {container_label}, which pushes it toward flowers that can't fruit.",
    },
    success_criterion:
      'Fruit starts to swell behind the flowers, rather than the plant carrying plenty of flowers and almost nothing behind them.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'heat.protect.poor_pod_set',
    family: 'heat.protect',
    work_group: 'heat.protect',
    required_slots: [
      'plant_name',
      'container_label',
      'run_days',
      'peak_temperature',
      'onset_temperature',
      'relief_steps',
    ],
    measurement_slots: { peak_temperature: TEMPERATURE, onset_temperature: TEMPERATURE },
    headline: 'Protect the {plant_name} from the heat',
    card_body:
      '{run_days} {run_days:day|days} reaching {peak_temperature} are coming. The {plant_name} in {container_label} will set fewer, poorer pods.',
    instructions: [
      'The forecast has {run_days} {run_days:day|days} in a row at or above {onset_temperature}, reaching {peak_temperature}.',
      'Heat cuts the pods this plant sets. Fewer fill, and the ones that do are poorer.',
      '{relief_steps}',
    ].join('\n'),
    diary: {
      headline: 'Protected the {plant_name} from the heat',
      note: '{run_days} {run_days:day|days} reaching {peak_temperature} over {container_label}, which cuts its pods.',
    },
    success_criterion: 'Pods keep filling through the heat.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'heat.protect.mixed',
    family: 'heat.protect',
    work_group: 'heat.protect',
    required_slots: [
      'plant_names',
      'container_label',
      'run_days',
      'peak_temperature',
      'onset_temperature',
      'relief_steps',
    ],
    measurement_slots: { peak_temperature: TEMPERATURE, onset_temperature: TEMPERATURE },
    headline: 'Protect {plant_names} from heat',
    card_body:
      '{run_days} {run_days:day|days} up to {peak_temperature} are coming. The {plant_names} in {container_label} will suffer.',
    instructions: [
      'The forecast has {run_days} {run_days:day|days} in a row at or above {onset_temperature}, reaching {peak_temperature}.',
      '{relief_steps}',
    ].join('\n'),
    diary: {
      headline: 'Protected {plant_names} from heat',
      note: '{run_days} {run_days:day|days} reaching {peak_temperature} over {container_label}.',
    },
    success_criterion: 'The plants come through the heat without bolting or dropping flowers.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'greenhouse.condition.hold_band',
    family: 'greenhouse.condition',
    work_group: 'greenhouse.condition.hold_band',
    required_slots: [
      'plant_name',
      'day_temp_min',
      'day_temp_max',
      'night_temp_min',
      'night_temp_max',
      'damage_temp_min',
    ],
    measurement_slots: {
      day_temp_min: TEMPERATURE,
      day_temp_max: TEMPERATURE,
      night_temp_min: TEMPERATURE,
      night_temp_max: TEMPERATURE,
      damage_temp_min: TEMPERATURE,
    },
    headline: 'Keep the {plant_name} at the right warmth',
    card_body:
      '{day_temp_min} to {day_temp_max} by day and {night_temp_min} to {night_temp_max} at night. Below {damage_temp_min} it stops setting fruit.',
    instructions: [
      'This plant wants {day_temp_min} to {day_temp_max} by day and {night_temp_min} to {night_temp_max} at night.',
      "Below {damage_temp_min} it stops setting fruit, so that's the number to watch.",
      'Open a vent if it climbs above {day_temp_max}, and close up before dark.',
    ].join('\n'),
    diary: {
      headline: 'Kept the {plant_name} at the right warmth',
      note: '{day_temp_min} to {day_temp_max} by day and {night_temp_min} to {night_temp_max} at night.',
    },
    success_criterion:
      'The thermometer sits inside the band by day and by night, and the plant keeps setting fruit rather than flowering and dropping it.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'greenhouse.condition.vent_above',
    family: 'greenhouse.condition',
    work_group: 'greenhouse.condition.hold_band',
    required_slots: ['day_temp_max'],
    measurement_slots: { day_temp_max: TEMPERATURE },
    headline: 'Open the vents above {day_temp_max}',
    card_body: 'Close them before dark.',
    instructions: [
      'Open the vents when the greenhouse goes above {day_temp_max}.',
      "Close them before dark to hold the day's warmth.",
    ].join('\n'),
    diary: {
      headline: 'Vented the greenhouse',
      note: 'Opened above {day_temp_max}, closed before dark.',
    },
    success_criterion: 'The greenhouse stays at or below {day_temp_max} by day.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  ...ventTemplates({
    suffix: '',
    required: ['plant_name', 'outdoor_max', 'crop_ceiling'],
    body: "It'll reach {outdoor_max} outside {when}, with lots of sun. The {plant_name} suffers above {crop_ceiling}.",
    why: 'A closed greenhouse gets much hotter than that, and the {plant_name} starts to suffer above {crop_ceiling}.',
  }),
  ...ventTemplates({
    suffix: '_unread',
    required: ['plant_name', 'outdoor_max'],
    body: "It'll reach {outdoor_max} outside {when}, with lots of sun. A closed greenhouse gets much hotter.",
    why: 'A closed greenhouse gets much hotter than that, and a hot greenhouse wilts the {plant_name} by the afternoon.',
  }),
  {
    id: 'water.indoor.until_it_drains',
    family: 'water.indoor',
    work_group: 'water.indoor',
    required_slots: ['plant_name'],
    measurement_slots: {},
    headline: 'Water the {plant_name}',
    card_body:
      'Water the {plant_name} until water runs from the bottom of its pot or tray, then tip out what collects in the saucer.',
    instructions: [
      'Water the potting mix at the base of the {plant_name} until water runs out of the drainage holes.',
      "Empty the saucer after a few minutes so the roots don't sit in water.",
      'Feel the mix first. If it still feels damp, wait a day and water then.',
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name}',
      note: 'Until water ran from the bottom of its pot or tray.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and the container feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'transplant.plant_out_greenhouse_planter',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'container_label', 'plants_per_container'],
    measurement_slots: {},
    headline: 'Transplant the {plant_name}',
    card_body:
      'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label}, as deep as {plants_per_container:it was|they were} growing before. Then water {plants_per_container:it|them} well.',
    instructions: [
      '{connective_weather_clause}',
      "An unheated greenhouse loses most of its heat to a clear sky overnight, so its frosts end only about 2 weeks sooner than an open bed's. That's why this comes about 2 weeks earlier than it would in an open bed.",
      'Fill {container_label} with potting mix and set {plants_per_container} {plants_per_container:plant|plants} in it, as deep as {plants_per_container:it was|they were} growing before.',
      'Firm the mix around the roots.',
      'Water until water runs from the bottom.',
    ].join('\n'),
    diary: {
      headline: 'Transplanted the {plant_name}',
      note: 'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label}, as deep as {plants_per_container:it was|they were} growing before.',
    },
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    technique: TRANSPLANTING,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: 'The frosts have finished, so these can go in now.',
    },
  },
  {
    id: 'water.greenhouse.under_cover',
    family: 'water.greenhouse',
    work_group: 'water.greenhouse',
    required_slots: ['plant_name', 'container_label', 'water_depth', 'water_per_area'],
    measurement_slots: { water_depth: MILLIMETRES, water_per_area: WATER_OVER_AREA },
    headline: 'Water the {plant_name} in the greenhouse',
    card_body: 'Give {container_label} about {water_depth} of water.',
    instructions: [
      'Give {container_label} about {water_depth} of water.',
      "In a bed, that's {water_per_area}.",
      "Rain outside can't reach these plants, so a wet week outdoors doesn't water them.",
      'Water the soil at the base of the plants. Do it in the morning so the leaves dry by night.',
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name} in the greenhouse',
      note: 'About {water_depth} over {container_label}, at the base rather than the leaves.',
    },
    success_criterion:
      'The soil is damp right through rather than only on top, and the pots feel heavy when you lift a corner.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.greenhouse.planter',
    family: 'water.greenhouse',
    work_group: 'water.greenhouse',
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: 'Water the {plant_name} in the greenhouse',
    card_body: 'Water {container_label} until water runs from the bottom.',
    instructions: [
      'Water the potting mix slowly until water runs out of the bottom of the planter.',
      "Rain outside can't reach these plants, so a wet week outdoors doesn't water them.",
      'Water the mix at the base of the plants, not over the leaves. Do it in the morning so the leaves dry by night.',
    ].join('\n'),
    diary: {
      headline: 'Watered the {plant_name} in the greenhouse',
      note: 'Until water ran from the bottom of {container_label}.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and the planter feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.outdoor.bed_mixed',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: [
      'plant_names',
      'planting_ids',
      'container_label',
      'water_depth',
      'water_per_area',
    ],
    measurement_slots: { water_depth: MILLIMETRES, water_per_area: WATER_OVER_AREA },
    headline: 'Water {plant_names}',
    card_body:
      'Give {container_label} about {water_depth} of water. Water the soil at the base of the plants, not the leaves.',
    instructions: [
      'Give {container_label} about {water_depth} of water.',
      "In a bed, that's {water_per_area}.",
      'Water the soil at the base of the plants, not the leaves.',
    ].join('\n'),
    diary: {
      headline: 'Watered {plant_names}',
      note: 'About {water_depth} over {container_label}, at the base of the plants.',
    },
    success_criterion:
      'The soil is damp well below the surface rather than only on top, and the plants that wilted in the afternoon are standing up again by evening.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.outdoor.bed_mixed_keep_it_even',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: [
      'plant_names',
      'planting_ids',
      'container_label',
      'water_depth',
      'water_per_area',
      'fault_names',
    ],
    measurement_slots: { water_depth: MILLIMETRES, water_per_area: WATER_OVER_AREA },
    headline: 'Water {plant_names}',
    card_body:
      'Give {container_label} about {water_depth} of water. Steady watering prevents {fault_names}.',
    instructions: [
      'Give {container_label} about {water_depth} of water.',
      "In a bed, that's {water_per_area}.",
      'Water the soil at the base of the plants, not the leaves.',
      "Keep it even from here on. Letting the soil dry out and then soaking it causes {fault_names}. It looks like a disease, but it isn't.",
    ].join('\n'),
    diary: {
      headline: 'Watered {plant_names}',
      note: 'About {water_depth} over {container_label}. Steady watering helps prevent {fault_names}.',
    },
    success_criterion:
      'The soil stays evenly damp between waterings instead of swinging from dry to soaked. That helps prevent {fault_names}.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.greenhouse.bed_mixed',
    family: 'water.greenhouse',
    work_group: 'water.greenhouse',
    required_slots: [
      'plant_names',
      'planting_ids',
      'container_label',
      'water_depth',
      'water_per_area',
    ],
    measurement_slots: { water_depth: MILLIMETRES, water_per_area: WATER_OVER_AREA },
    headline: 'Water {plant_names}',
    card_body: 'Give {container_label} about {water_depth} of water.',
    instructions: [
      'Give {container_label} about {water_depth} of water.',
      "In a bed, that's {water_per_area}.",
      "Rain outside can't reach these plants, so a wet week outdoors doesn't water them.",
      'Water the soil at the base of the plants. Do it in the morning so the leaves dry by night.',
    ].join('\n'),
    diary: {
      headline: 'Watered {plant_names}',
      note: 'About {water_depth} over {container_label}, at the base rather than the leaves.',
    },
    success_criterion:
      'The soil is damp right through rather than only on top, and the plants stand up by evening.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.outdoor.planters',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: ['plant_names', 'planting_ids'],
    measurement_slots: {},
    headline: 'Water your planters',
    card_body: 'Water the {plant_names} planters until water runs from the bottom.',
    instructions: [
      'Water each planter that holds the {plant_names}.',
      'Water the potting mix slowly until water runs out of the bottom of each one.',
      'Water the mix at the base of the plants, not the leaves.',
      'A shallow or small planter dries out faster than a bed, so I ask for it more often.',
    ].join('\n'),
    diary: {
      headline: 'Watered your planters',
      note: 'Until water ran from the bottom of each one: the {plant_names}.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and each planter feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.indoor.planters',
    family: 'water.indoor',
    work_group: 'water.indoor',
    required_slots: ['plant_names', 'planting_ids'],
    measurement_slots: {},
    headline: 'Water your planters',
    card_body: 'Water the {plant_names} planters until water runs from the bottom.',
    instructions: [
      'Water each planter that holds the {plant_names}.',
      'Water the potting mix slowly until water runs out of the bottom of each one.',
      'Water the mix at the base of the plants, not the leaves.',
      'Empty any saucer after a few minutes so the roots do not sit in water.',
      'A shallow or small planter dries out faster than a bed, so I ask for it more often.',
    ].join('\n'),
    diary: {
      headline: 'Watered your planters',
      note: 'Until water ran from the bottom of each one: the {plant_names}.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and each planter feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'water.greenhouse.planters',
    family: 'water.greenhouse',
    work_group: 'water.greenhouse',
    required_slots: ['plant_names', 'planting_ids'],
    measurement_slots: {},
    headline: 'Water your planters',
    card_body: 'Water the {plant_names} planters until water runs from the bottom.',
    instructions: [
      'Water each planter that holds the {plant_names}.',
      'Water the potting mix slowly until water runs out of the bottom of each one.',
      'Water the mix at the base of the plants, not the leaves.',
      "Rain outside can't reach these plants, so they rely on you.",
      'A shallow or small planter dries out faster than a bed, so I ask for it more often.',
    ].join('\n'),
    diary: {
      headline: 'Watered your planters',
      note: 'Until water ran from the bottom of each one: the {plant_names}.',
    },
    success_criterion:
      'The mix is damp right through rather than only on top, and each planter feels heavy when you lift it.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'frost.protect.cover_greenhouse',
    family: 'frost.protect',
    work_group: 'frost.protect.cover',
    required_slots: [
      'plant_name',
      'container_label',
      'frost_night',
      'frost_probability_percent',
      'temperature_min',
    ],
    measurement_slots: { temperature_min: TEMPERATURE },
    headline: 'Cover the {plant_name} in the greenhouse',
    card_body:
      "Frost is likely {frost_night}, with a low of about {temperature_min}. An unheated greenhouse won't keep it out.",
    instructions: [
      'Frost is likely {frost_night}, with a low of about {temperature_min}.',
      'An unheated greenhouse gets almost as cold as outside on a clear night. On a frosty night, the glass gives almost no protection.',
      'Cover the plants in {container_label} with frost cloth before dark, or move them indoors for the night.',
      "Uncover them in the morning once the air has warmed up, or they'll cook as soon as the sun is on the glass.",
    ].join('\n'),
    diary: {
      headline: 'Covered the {plant_name} against frost',
      note: 'Covered in the greenhouse before dark, with a low of about {temperature_min} forecast outside.',
    },
    success_criterion:
      "The plants look the same in the morning as they did at dusk. Blackened or glassy leaves mean the cover came off too early, or didn't reach the plants.",
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'transplant.plant_out_greenhouse',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'container_label', 'spacing'],
    measurement_slots: { spacing: CENTIMETRES },
    headline: 'Transplant the {plant_name}',
    card_body:
      'Plant the {plant_name} in {container_label}, {spacing} apart and as deep as before. Then water well.',
    instructions: [
      '{connective_weather_clause}',
      "An unheated greenhouse loses most of its heat to a clear sky overnight, so its frosts end only about 2 weeks sooner than an open bed's. That's why this comes about 2 weeks earlier than it would in an open bed.",
      'Dig a hole a little wider than the pot and set the plant in as deep as it was growing before.',
      'Space the plants about {spacing} apart.',
      'Firm the soil around each one and water it well.',
    ].join('\n'),
    diary: {
      headline: 'Transplanted the {plant_name}',
      note: 'Into {container_label} in the greenhouse, about {spacing} apart and as deep as they were growing before.',
    },
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    technique: TRANSPLANTING,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: 'The frosts have finished, so these can go in now.',
    },
  },
  {
    id: 'transplant.indoors',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'container_label', 'spacing'],
    measurement_slots: { spacing: CENTIMETRES },
    headline: 'Transplant the {plant_name}',
    card_body:
      'Plant the {plant_name} in {container_label}, {spacing} apart and as deep as before. Then water well.',
    instructions: [
      "They're big enough to move to their spot now. Indoors there's no frost to wait for.",
      'Make a hole in the potting mix a little wider than the root ball, and set each plant in as deep as it was growing before.',
      'Space the plants about {spacing} apart.',
      'Firm the mix around each one and water it well.',
    ].join('\n'),
    diary: {
      headline: 'Transplanted the {plant_name}',
      note: 'Into {container_label}, about {spacing} apart and as deep as they were growing before.',
    },
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'transplant.indoors_planter',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'container_label', 'plants_per_container'],
    measurement_slots: {},
    headline: 'Transplant the {plant_name}',
    card_body:
      'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label}, as deep as {plants_per_container:it was|they were} growing before. Then water {plants_per_container:it|them} well.',
    instructions: [
      "They're big enough to move to their spot now. Indoors there's no frost to wait for.",
      'Fill {container_label} with potting mix and set {plants_per_container} {plants_per_container:plant|plants} in it, as deep as {plants_per_container:it was|they were} growing before.',
      'Firm the mix around each one and water it well.',
    ].join('\n'),
    diary: {
      headline: 'Transplanted the {plant_name}',
      note: 'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label}, as deep as {plants_per_container:it was|they were} growing before.',
    },
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'transplant.heated_greenhouse',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'container_label', 'spacing'],
    measurement_slots: { spacing: CENTIMETRES },
    headline: 'Transplant the {plant_name}',
    card_body:
      'Plant the {plant_name} in {container_label}, {spacing} apart and as deep as before. Then water well.',
    instructions: [
      "They're big enough to move to their spot now. Your greenhouse is heated, so there's no frost to wait for.",
      'Make a hole a little wider than the root ball, and set each plant in as deep as it was growing before.',
      'Space the plants about {spacing} apart.',
      'Firm the soil around each one and water it well.',
    ].join('\n'),
    diary: {
      headline: 'Transplanted the {plant_name}',
      note: 'Into {container_label} in the greenhouse, about {spacing} apart and as deep as they were growing before.',
    },
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'transplant.heated_greenhouse_planter',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'container_label', 'plants_per_container'],
    measurement_slots: {},
    headline: 'Transplant the {plant_name}',
    card_body:
      'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label}, as deep as {plants_per_container:it was|they were} growing before. Then water {plants_per_container:it|them} well.',
    instructions: [
      "They're big enough to move to their spot now. Your greenhouse is heated, so there's no frost to wait for.",
      'Fill {container_label} with potting mix and set {plants_per_container} {plants_per_container:plant|plants} in it, as deep as {plants_per_container:it was|they were} growing before.',
      'Firm the mix around each one and water it well.',
    ].join('\n'),
    diary: {
      headline: 'Transplanted the {plant_name}',
      note: 'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label} in the greenhouse, as deep as {plants_per_container:it was|they were} growing before.',
    },
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'graft.onto_rootstock',
    family: 'graft',
    work_group: 'graft',
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: 'Graft the {plant_name} onto the rootstock',
    card_body:
      'Onto the rootstock in {container_label}, then bind the join and keep it out of direct sun until it takes.',
    instructions: [
      'Cut the scion and the rootstock so the two cut faces meet along as much of their length as they can, and line up the green layer just under the bark on at least one side.',
      "Hold them together and bind the join firmly, then seal it so it can't dry out.",
      'The plant now lives where the rootstock is, so tell me which container that is and everything I plan for it follows it there.',
      'Keep it out of direct sun and out of the wind while the join knits, and leave the binding on until the two have grown together.',
    ].join('\n'),
    diary: {
      headline: 'Grafted the {plant_name}',
      note: 'Onto the rootstock in {container_label}, and the join bound and sealed.',
    },
    success_criterion:
      'The scion stays plump instead of shriveling, and within a few weeks it puts out new growth of its own. That new growth is what tells you the join has taken.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.seed',
    family: 'acquire',
    work_group: 'acquire.seed',
    required_slots: ['plant_name', 'plant_count', 'needed_by'],
    measurement_slots: {},
    headline: 'Get {plant_name} seeds',
    card_body:
      'Enough for {plant_count} {plant_count:plant|plants}. Order early if they come by mail.',
    instructions: [
      'Get enough {plant_name} seed for {plant_count} {plant_count:plant|plants}.',
      'Have it by {needed_by}, the first day you can sow.',
      'Tap Done when you have it.',
    ].join('\n'),
    diary: {
      headline: 'Got {plant_name} seeds',
      note: 'Enough for {plant_count} {plant_count:plant|plants}, and it was needed by {needed_by}.',
    },
    success_criterion: 'You have the seed by the first day you can sow, so you can sow that day.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.seed.sowing_open',
    family: 'acquire',
    work_group: 'acquire.seed',
    required_slots: ['plant_name', 'plant_count', 'needed_by'],
    measurement_slots: {},
    headline: 'Get {plant_name} seeds',
    card_body: 'Enough for {plant_count} {plant_count:plant|plants}. The sowing is on your list.',
    instructions: [
      'Get enough {plant_name} seed for {plant_count} {plant_count:plant|plants}.',
      'Have it by {needed_by}, the last day to sow it.',
      'Tap Done when you have it.',
    ].join('\n'),
    diary: {
      headline: 'Got {plant_name} seeds',
      note: 'Enough for {plant_count} {plant_count:plant|plants}.',
    },
    success_criterion:
      "You have the seed while there's still time to sow, so the sowing task on your list is one you can do.",
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.seed.sowing_open_indoors',
    family: 'acquire',
    work_group: 'acquire.seed',
    required_slots: ['plant_name', 'plant_count'],
    measurement_slots: {},
    headline: 'Get {plant_name} seeds',
    card_body:
      'Enough for {plant_count} {plant_count:plant|plants}. The sowing task is already on your list, and you can sow it any time.',
    instructions: [
      'Get enough {plant_name} seed for {plant_count} {plant_count:plant|plants}.',
      "The sowing task is already waiting on it. Where it grows there's no season to miss, so it'll wait for you.",
      'Tap Done when you have it.',
    ].join('\n'),
    diary: {
      headline: 'Got {plant_name} seeds',
      note: 'Enough for {plant_count} {plant_count:plant|plants}, to sow any time.',
    },
    success_criterion:
      'You have the seed, so the sowing task on your list is one you can do today.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.plant',
    family: 'acquire',
    work_group: 'acquire.plant',
    required_slots: ['plant_name', 'plant_count', 'needed_by', 'hardening_days'],
    measurement_slots: {},
    headline: 'Buy {plant_count} {plant_name} {plant_count:plant|plants}',
    card_body:
      '{plant_count:It|They} then {plant_count:needs|need} {hardening_days} {hardening_days:day|days} of getting used to outdoors before you plant {plant_count:it|them}.',
    instructions: [
      'Get {plant_count} {plant_name} {plant_count:plant|plants}.',
      'Have {plant_count:it|them} by {needed_by}. Getting used to outdoors takes {hardening_days} {hardening_days:day|days} before {plant_count:it|they} {plant_count:goes|go} in the ground.',
      'Tap Done when you have {plant_count:it|them}.',
    ].join('\n'),
    diary: {
      headline: 'Got {plant_count} {plant_name} {plant_count:plant|plants}',
      note: 'With {hardening_days} {hardening_days:day|days} outside still to come before planting.',
    },
    success_criterion:
      'You have the {plant_name} with time to spare, so getting used to the outdoors can start without a rush.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.plant.run_open',
    family: 'acquire',
    work_group: 'acquire.plant',
    required_slots: ['plant_name', 'plant_count', 'needed_by', 'hardening_days'],
    measurement_slots: {},
    headline: 'Buy {plant_count} {plant_name} {plant_count:plant|plants}',
    card_body:
      'If you miss this date, {needed_by} is the last day that leaves {hardening_days} {hardening_days:day|days} to get used to outdoors before the season ends.',
    instructions: [
      'Get {plant_count} {plant_name} {plant_count:plant|plants}.',
      'Have {plant_count:it|them} by {needed_by}. Getting used to outdoors takes {hardening_days} {hardening_days:day|days} before {plant_count:it|they} {plant_count:goes|go} in the ground.',
      'Tap Done when you have {plant_count:it|them}.',
    ].join('\n'),
    diary: {
      headline: 'Got {plant_count} {plant_name} {plant_count:plant|plants}',
      note: 'With {hardening_days} {hardening_days:day|days} outside still to come before planting.',
    },
    success_criterion:
      'You have the {plant_name} in time for the {hardening_days} {hardening_days:day|days} outside to finish before the season ends.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.plant.sowing_closed',
    family: 'acquire',
    work_group: 'acquire.plant',
    required_slots: ['plant_name', 'plant_count', 'needed_by', 'hardening_days'],
    measurement_slots: {},
    headline: 'Buy {plant_count} {plant_name} {plant_count:plant|plants}',
    card_body:
      "It's too late to sow seed, but a young plant still fits. {hardening_days} {hardening_days:day|days} outside come first.",
    instructions: [
      'Buy {plant_count} {plant_name} {plant_count:plant|plants} from a nursery or garden center.',
      'Have {plant_count:it|them} by {needed_by}. Getting used to outdoors takes {hardening_days} {hardening_days:day|days} before {plant_count:it|they} {plant_count:goes|go} in the ground.',
      'Tap Done when you have {plant_count:it|them}.',
    ].join('\n'),
    diary: {
      headline: 'Got {plant_count} {plant_name} {plant_count:plant|plants}',
      note: 'Bought because it was too late to sow seed.',
    },
    success_criterion:
      'You have the {plant_name} in time for the {hardening_days} {hardening_days:day|days} outside to finish before the season ends.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.plant.sowing_closed.run_open',
    family: 'acquire',
    work_group: 'acquire.plant',
    required_slots: ['plant_name', 'plant_count', 'needed_by', 'hardening_days'],
    measurement_slots: {},
    headline: 'Buy {plant_count} {plant_name} {plant_count:plant|plants}',
    card_body:
      "It's too late to sow seed, but a young plant still fits. If you miss this date, {needed_by} is the last day {hardening_days} {hardening_days:day|days} outside still fit.",
    instructions: [
      'Buy {plant_count} {plant_name} {plant_count:plant|plants} from a nursery or garden center.',
      'Have {plant_count:it|them} by {needed_by}. Getting used to outdoors takes {hardening_days} {hardening_days:day|days} before {plant_count:it|they} {plant_count:goes|go} in the ground.',
      'Tap Done when you have {plant_count:it|them}.',
    ].join('\n'),
    diary: {
      headline: 'Got {plant_count} {plant_name} {plant_count:plant|plants}',
      note: 'Bought because it was too late to sow seed.',
    },
    success_criterion:
      'You have the {plant_name} in time for the {hardening_days} {hardening_days:day|days} outside to finish before the season ends.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.plant.indoors',
    family: 'acquire',
    work_group: 'acquire.plant',
    required_slots: ['plant_name', 'plant_count'],
    measurement_slots: {},
    headline: 'Buy {plant_count} {plant_name} {plant_count:plant|plants}',
    card_body:
      "They aren't going outside, so they don't need days outside first. They can go in as soon as you have them.",
    instructions: [
      'Get {plant_count} {plant_name} {plant_count:plant|plants}.',
      "They aren't going outside, so they don't need days outside to get used to the weather first.",
      "They can go into their spot as soon as they're here.",
      'Tap Done when you have them.',
    ].join('\n'),
    diary: {
      headline: 'Got {plant_count} {plant_name} {plant_count:plant|plants}',
      note: 'Ready to go straight into their spot.',
    },
    success_criterion: 'The {plant_name} is here, and nothing about it has to wait on the weather.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.growing_medium',
    family: 'acquire',
    work_group: 'acquire.growing_medium',
    required_slots: [
      'plant_name',
      'medium_name',
      'medium_volume',
      'container_label',
      'container_name',
      'needed_by',
    ],
    measurement_slots: { medium_volume: LITRES_TO_BUY },
    headline: 'Get {medium_name} for {container_name}',
    card_body:
      'About {medium_volume} of {medium_name} to fill {container_label}. Have it before you sow.',
    instructions: [
      'It takes about {medium_volume} of {medium_name} to fill {container_label}.',
      'Have it by {needed_by}, before the first sowing.',
      "Don't use garden soil in a container.",
    ].join('\n'),
    diary: {
      headline: 'Got {medium_name}',
      note: 'About {medium_volume} for {container_label}, before sowing.',
    },
    success_criterion:
      'You have enough {medium_name} to fill {container_label} to the top, with no garden soil mixed in.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.growing_medium.sowing_open',
    family: 'acquire',
    work_group: 'acquire.growing_medium',
    required_slots: [
      'plant_name',
      'medium_name',
      'medium_volume',
      'container_label',
      'container_name',
      'needed_by',
    ],
    measurement_slots: { medium_volume: LITRES_TO_BUY },
    headline: 'Get {medium_name} for {container_name}',
    card_body: 'About {medium_volume} to fill {container_label}. The sowing is on your list.',
    instructions: [
      'It takes about {medium_volume} of {medium_name} to fill {container_label}.',
      "Have it by {needed_by}, the last day to sow. Nothing goes into {container_label} before it's filled.",
      "Don't use garden soil in a container.",
    ].join('\n'),
    diary: {
      headline: 'Got {medium_name}',
      note: 'About {medium_volume} for {container_label}, with the sowing still to go in.',
    },
    success_criterion:
      'You have enough {medium_name} to fill {container_label} to the top, with no garden soil mixed in.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.growing_medium.sowing_open_indoors',
    family: 'acquire',
    work_group: 'acquire.growing_medium',
    required_slots: [
      'plant_name',
      'medium_name',
      'medium_volume',
      'container_label',
      'container_name',
    ],
    measurement_slots: { medium_volume: LITRES_TO_BUY },
    headline: 'Get {medium_name} for {container_name}',
    card_body:
      'About {medium_volume} to fill {container_label}. The sowing task is waiting on it, and you can sow any time.',
    instructions: [
      'It takes about {medium_volume} of {medium_name} to fill {container_label}.',
      "Nothing goes into {container_label} before it's filled.",
      "Don't use garden soil in a container.",
    ].join('\n'),
    diary: {
      headline: 'Got {medium_name}',
      note: 'About {medium_volume} for {container_label}, with the sowing still to go in.',
    },
    success_criterion:
      'You have enough {medium_name} to fill {container_label} to the top, with no garden soil mixed in.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.support',
    family: 'acquire',
    work_group: 'acquire.support',
    required_slots: ['plant_name', 'support_kind', 'plant_count', 'needed_by'],
    measurement_slots: {},
    headline: 'Get a {support_kind} for the {plant_name}',
    card_body: 'One per plant. Put it in when you plant, not once the plant leans.',
    instructions: [
      "Get one for each plant. That's {plant_count} {plant_count:plant|plants} in this space.",
      'Have them by {needed_by}, before anything goes in the ground.',
      'Put each one in when you plant.',
    ].join('\n'),
    diary: {
      headline: 'Got {plant_name} supports',
      note: '{plant_count} {plant_count:plant|plants} to support, ahead of {needed_by}.',
    },
    success_criterion:
      'You have one support for every plant, ready on planting day instead of fetched afterwards.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.support.shared',
    family: 'acquire',
    work_group: 'acquire.support',
    required_slots: ['plant_name', 'support_kind', 'plant_count', 'needed_by'],
    measurement_slots: {},
    headline: 'Get a {support_kind} for the {plant_name}',
    card_body: 'One covers a row. Put it in when you plant.',
    instructions: [
      'Get one {support_kind} for each row. You have {plant_count} {plant_count:plant|plants} to support.',
      'Have them by {needed_by}, before anything goes in the ground.',
      'Put each one in when you plant.',
    ].join('\n'),
    diary: {
      headline: 'Got {plant_name} supports',
      note: 'For {plant_count} {plant_count:plant|plants}, ahead of {needed_by}.',
    },
    success_criterion:
      'Every row has its support, ready on planting day instead of fetched afterwards.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'harvest.pick',
    family: 'harvest',
    work_group: 'harvest',
    required_slots: ['plant_name', 'container_label', 'ripeness_cue', 'ripeness_detail'],
    measurement_slots: {},
    headline: 'Harvest the {plant_name}',
    card_body: '{ripeness_cue}',
    instructions: [
      'What to look for in the {plant_name} in {container_label}:',
      '{ripeness_detail}',
      "Take what's ready and leave the rest to keep growing.",
    ].join('\n'),
    diary: {
      headline: 'Picked the {plant_name}',
      note: 'From {container_label}.',
    },
    success_criterion:
      'What you picked matches the cues above rather than the calendar, and what you leave keeps growing for the next pick.',
    technique: JUDGING_RIPENESS,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'harvest.cut',
    family: 'harvest',
    work_group: 'harvest',
    required_slots: ['plant_name', 'container_label', 'ripeness_cue', 'ripeness_detail'],
    measurement_slots: {},
    headline: 'Cut the {plant_name}',
    card_body: '{ripeness_cue}',
    instructions: [
      'What to look for in the {plant_name} in {container_label}:',
      '{ripeness_detail}',
      "Cut what's ready and leave anything still in bud.",
    ].join('\n'),
    diary: {
      headline: 'Cut the {plant_name}',
      note: 'From {container_label}.',
    },
    success_criterion:
      'What you cut matches the cues above rather than a date on the packet, and anything still in bud is left standing.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'harvest.round',
    family: 'harvest',
    work_group: 'harvest',
    required_slots: ['plant_names', 'planting_ids', 'ripeness_details'],
    measurement_slots: {},
    headline: 'Harvest the {plant_names}',
    card_body: "Take what's ready and leave the rest to keep growing.",
    instructions: [
      'What to look for:',
      '{ripeness_details}',
      "Take what's ready and leave the rest to keep growing.",
    ].join('\n'),
    diary: {
      headline: 'Harvested the {plant_names}',
      note: 'What was ready.',
    },
    success_criterion:
      'What you picked matches the cues above rather than the calendar, and what you leave keeps growing for the next pick.',
    technique: JUDGING_RIPENESS,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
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
    success_criterion:
      'The task leaves your list either way. The diary shows it on the day you said, not the day you answered.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  ...STAGE_OBSERVATIONS.map(stageObservationTemplate),
  ...Object.keys(FINISHED_WORDING).map(finishedTemplate),
  tooLateTemplate(),
];

type LineSwap = readonly [from: string, to: string];

const RAIN_CLAUSE_SWAP: LineSwap = ['{connective_weather_clause}\n', ''];

const COVERED_WATERING_SWAPS: Readonly<Record<string, readonly LineSwap[]>> = {
  'water.outdoor.dry_spell': [RAIN_CLAUSE_SWAP],
  'water.outdoor.keep_it_even': [RAIN_CLAUSE_SWAP],
  'water.outdoor.planter_dry_spell': [
    RAIN_CLAUSE_SWAP,
    [
      'A planter dries out faster than a bed, so check it again on the next dry day.',
      'Check it again in a day or two.',
    ],
  ],
  'water.outdoor.planter_keep_it_even': [RAIN_CLAUSE_SWAP],
};

function swapLine(templateId: string, text: string, [from, to]: LineSwap): string {
  if (!text.includes(from)) {
    throw new Error(`Template ${templateId} no longer holds the line its covered copy replaces.`);
  }
  return text.replace(from, to);
}

function coveredWateringTemplate(template: TaskTemplate, swaps: readonly LineSwap[]): TaskTemplate {
  return {
    ...template,
    id: `${template.id}.covered`,
    instructions: swaps.reduce(
      (text, swap) => swapLine(template.id, text, swap),
      template.instructions,
    ),
    model_writable_slots: [],
    fallback_clauses: {},
  };
}

const LAST_DAY_BODIES: Readonly<Record<string, string>> = {
  'acquire.seed.sowing_open':
    'Enough for {plant_count} {plant_count:plant|plants}. Get it by the due date, the last day to sow it.',
  'acquire.growing_medium.sowing_open':
    'About {medium_volume} to fill {container_label}. Get it by the due date, the last day to sow.',
  'acquire.plant.run_open':
    'Have {plant_count:it|them} by the due date to leave {hardening_days} {hardening_days:day|days} to get used to outdoors before the season ends.',
  'acquire.plant.sowing_closed.run_open':
    "It's too late to sow seed, but a young plant still fits. Have {plant_count:it|them} by the due date to leave {hardening_days} {hardening_days:day|days} to get used to outdoors.",
};

export function lastDayTemplateOf(templateId: string): string | null {
  return LAST_DAY_BODIES[templateId] === undefined ? null : `${templateId}.last_day`;
}

export const TEMPLATES: readonly TaskTemplate[] = [
  ...AUTHORED_TEMPLATES,
  ...AUTHORED_TEMPLATES.flatMap((template) => {
    const swaps = COVERED_WATERING_SWAPS[template.id];
    return swaps === undefined ? [] : [coveredWateringTemplate(template, swaps)];
  }),
  ...AUTHORED_TEMPLATES.flatMap((template) => {
    const body = LAST_DAY_BODIES[template.id];
    return body === undefined
      ? []
      : [{ ...template, id: `${template.id}.last_day`, card_body: body }];
  }),
];

/** From Penn State Extension and the University of Minnesota, which publish no shade density. */
const HEAT_RELIEF_STEPS: Readonly<Record<HeatRelief, string>> = {
  shade:
    'Put shade over the plants through the afternoon. Use netting on a frame that stands clear of the leaves.',
  water_timing: 'Water early in the morning, before the heat arrives.',
  harvest_early: "Pick what's ready before the heat.",
};

const HEAT_RELIEF_ORDER: readonly HeatRelief[] = ['shade', 'water_timing', 'harvest_early'];

export function heatReliefSteps(relief: readonly HeatRelief[]): string {
  return HEAT_RELIEF_ORDER.filter((action) => relief.includes(action))
    .map((action) => HEAT_RELIEF_STEPS[action])
    .join('\n');
}

export const HEAT_TEMPLATE_BY_RESPONSE: Readonly<Record<HeatStressResponse, string>> = {
  bolt: 'heat.protect.bolt',
  flower_drop: 'heat.protect.flower_drop',
  poor_fruit_set: 'heat.protect.poor_fruit_set',
  poor_pod_set: 'heat.protect.poor_pod_set',
};

export const HARVEST_TEMPLATE_BY_CATEGORY: Partial<Readonly<Record<CropCategory, string>>> = {
  flowering_annual: 'harvest.cut',
};

export const DEFAULT_HARVEST_TEMPLATE = 'harvest.pick';

export const HARVEST_ROUND_TEMPLATE = 'harvest.round';

export const TEMPLATES_BY_ID: ReadonlyMap<string, TaskTemplate> = new Map(
  TEMPLATES.map((template) => [template.id, template]),
);

export function familyOf(templateId: string): TaskFamily {
  const template = TEMPLATES_BY_ID.get(templateId);
  if (template === undefined) {
    throw new Error(`Template ${templateId} is not in the catalogue.`);
  }
  return template.family;
}

export function workGroupOf(templateId: string): WorkGroup {
  const template = TEMPLATES_BY_ID.get(templateId);
  if (template === undefined) {
    throw new Error(`Template ${templateId} is not in the catalogue.`);
  }
  return template.work_group;
}

export function techniqueFor(templateId: string): TaskTechnique | null {
  const template = TEMPLATES_BY_ID.get(templateId);
  if (template === undefined) {
    throw new Error(`Template ${templateId} is not in the catalogue.`);
  }
  return template.technique ?? null;
}

export interface DiaryPair {
  readonly headline: string;
  readonly note: string;
}

export function diaryPairOf(template: TaskTemplate): DiaryPair | null {
  return template.diary ?? null;
}
