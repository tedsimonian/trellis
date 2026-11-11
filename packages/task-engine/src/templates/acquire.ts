import { type TaskTemplate, type MeasurementSlot } from './task-template.js';

const LAST_DAY_BODIES = {
  'acquire.seed.sowing_open':
    'Enough for {plant_count} {plant_count:plant|plants}. Get them by {needed_by}, when this sowing window closes.',
  'acquire.growing_medium.sowing_open':
    'About {medium_volume} to fill {container_label}. Get it by {needed_by}, when this sowing window closes.',
  'acquire.growing_medium.transplant':
    'About {medium_volume} to fill {container_label}. Get it by {needed_by}, before the {plant_name} moves in.',
} as const satisfies Readonly<Record<string, string>>;

const BUY_TODAY_BODIES = {
  'acquire.plant': 'Get {plant_count:it|them} today. Hardening starts tomorrow.',
  'acquire.plant.sowing_closed':
    "It's too late to sow seed, but a young plant still fits. Get {plant_count:it|them} today. Hardening starts tomorrow.",
} as const satisfies Readonly<Record<string, string>>;

const LITRES_TO_BUY: MeasurementSlot = { unit: 'l', rendering: 'amount_to_buy' };

export const ACQUIRE_TEMPLATES = [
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
      note: 'Enough for {plant_count} {plant_count:plant|plants}.',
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
      'Have it by {needed_by}, when this sowing window closes.',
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
    required_slots: ['plant_name', 'plant_count', 'hardening_days'],
    measurement_slots: {},
    headline: 'Buy {plant_count} {plant_name} {plant_count:plant|plants}',
    card_body:
      '{plant_count:It|They} then {plant_count:needs|need} {hardening_days} {hardening_days:day|days} of getting used to outdoors.',
    instructions: [
      'Get {plant_count} {plant_name} {plant_count:plant|plants}.',
      'Get {plant_count:it|them} as soon as you can. Getting used to outdoors starts the day after and takes {hardening_days} {hardening_days:day|days}.',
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
    required_slots: ['plant_name', 'plant_count', 'hardening_days'],
    measurement_slots: {},
    headline: 'Buy {plant_count} {plant_name} {plant_count:plant|plants}',
    card_body:
      "It's too late to sow seed, but a young plant still fits. {plant_count:It|They} then {plant_count:needs|need} {hardening_days} {hardening_days:day|days} of getting used to outdoors.",
    instructions: [
      'Buy {plant_count} {plant_name} {plant_count:plant|plants} from a nursery or garden center.',
      'Get {plant_count:it|them} as soon as you can. Getting used to outdoors starts the day after and takes {hardening_days} {hardening_days:day|days}.',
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
    id: 'acquire.plant.greenhouse',
    family: 'acquire',
    work_group: 'acquire.plant',
    required_slots: ['plant_name', 'plant_count', 'needed_by'],
    measurement_slots: {},
    headline: 'Buy {plant_count} {plant_name} {plant_count:plant|plants}',
    card_body:
      'Have {plant_count:it|them} by {needed_by}, the day {plant_count:it goes|they go} in.',
    instructions: [
      'Get {plant_count} {plant_name} {plant_count:plant|plants}.',
      'Have {plant_count:it|them} by {needed_by}, the day {plant_count:it goes|they go} into the greenhouse.',
      'Tap Done when you have {plant_count:it|them}.',
    ].join('\n'),
    diary: {
      headline: 'Got {plant_count} {plant_name} {plant_count:plant|plants}',
      note: 'Ready to go into the greenhouse.',
    },
    success_criterion: 'The {plant_name} is here by the day it goes into the greenhouse.',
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
      "Have it by {needed_by}, when this sowing window closes. Nothing goes into {container_label} before it's filled.",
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
    id: 'acquire.growing_medium.transplant',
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
    card_body: 'About {medium_volume} to fill {container_label}. The {plant_name} moves in later.',
    instructions: [
      'It takes about {medium_volume} of {medium_name} to fill {container_label}.',
      'Have it by {needed_by}, before the {plant_name} moves into {container_label}.',
      "Don't use garden soil in a container.",
    ].join('\n'),
    diary: {
      headline: 'Got {medium_name}',
      note: 'About {medium_volume} for {container_label}, before the {plant_name} moves in.',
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
] as const satisfies readonly TaskTemplate[];

type AcquireTemplate = (typeof ACQUIRE_TEMPLATES)[number];

function hasLastDayCopy(
  template: AcquireTemplate,
): template is Extract<AcquireTemplate, { readonly id: keyof typeof LAST_DAY_BODIES }> {
  return template.id in LAST_DAY_BODIES;
}

export const LAST_DAY_TEMPLATES = ACQUIRE_TEMPLATES.filter(hasLastDayCopy).map((template) => ({
  ...template,
  id: `${template.id}.last_day` as const,
  card_body: LAST_DAY_BODIES[template.id],
}));

function hasBuyTodayCopy(
  template: AcquireTemplate,
): template is Extract<AcquireTemplate, { readonly id: keyof typeof BUY_TODAY_BODIES }> {
  return template.id in BUY_TODAY_BODIES;
}

export const BUY_TODAY_TEMPLATES = ACQUIRE_TEMPLATES.filter(hasBuyTodayCopy).map((template) => ({
  ...template,
  id: `${template.id}.today` as const,
  card_body: BUY_TODAY_BODIES[template.id],
}));

const RETIRED_LAST_DAY_OF = [
  'acquire.plant.run_open',
  'acquire.plant.sowing_closed.run_open',
] as const;

function hadLastDayCopy(
  template: AcquireTemplate,
): template is Extract<AcquireTemplate, { readonly id: (typeof RETIRED_LAST_DAY_OF)[number] }> {
  return (RETIRED_LAST_DAY_OF as readonly string[]).includes(template.id);
}

export const RETIRED_LAST_DAY_TEMPLATES = ACQUIRE_TEMPLATES.filter(hadLastDayCopy).map(
  (template) => ({ ...template, id: `${template.id}.last_day` as const }),
);

export type LastDayTemplateId = (typeof LAST_DAY_TEMPLATES)[number]['id'];

export function lastDayTemplateOf(templateId: string): LastDayTemplateId | null {
  return (
    LAST_DAY_TEMPLATES.find((template) => template.id === `${templateId}.last_day`)?.id ?? null
  );
}
