import { type TemplateDraft, type MeasurementSlot } from './task-template.js';

export const PUT_IN_WHEN_PLANTING = 'when you plant';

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

const SEED = {
  family: 'acquire',
  work_group: 'acquire.seed',
  headline: 'Get {plant_name} seeds',
  success_criterion: 'You have the seed.',
  safety_critical: false,
} as const;

const PLANTS = {
  family: 'acquire',
  work_group: 'acquire.plant',
  headline: 'Buy {plant_count} {plant_name} {plant_count:plant|plants}',
  safety_critical: false,
} as const;

const GROWING_MEDIUM = {
  family: 'acquire',
  work_group: 'acquire.growing_medium',
  measurement_slots: { medium_volume: LITRES_TO_BUY },
  headline: 'Get {medium_name} for {container_name}',
  success_criterion: 'Enough {medium_name} to fill {container_label}.',
  safety_critical: false,
} as const;

const SUPPORTS = {
  family: 'acquire',
  work_group: 'acquire.support',
  required_slots: ['plant_name', 'support_kind', 'plant_count', 'needed_by', 'put_in_when'],
  headline: 'Get a {support_kind} for the {plant_name}',
  safety_critical: false,
} as const;

const SEED_FOR_EACH_PLANT =
  'Get enough {plant_name} seed for {plant_count} {plant_count:plant|plants}.';

const DONE_WHEN_YOU_HAVE_IT = 'Tap Done when you have it.';

const GOT_SEEDS = 'Got {plant_name} seeds';

const ENOUGH_SEED = 'Enough for {plant_count} {plant_count:plant|plants}.';

const GET_THE_PLANTS = 'Get {plant_count} {plant_name} {plant_count:plant|plants}.';

const BUY_FROM_A_NURSERY =
  'Buy {plant_count} {plant_name} {plant_count:plant|plants} from a nursery or garden center.';

const HAVE_THEM_BEFORE_HARDENING =
  'Have {plant_count:it|them} by {needed_by}. Getting used to outdoors takes {hardening_days} {hardening_days:day|days} before {plant_count:it|they} {plant_count:goes|go} in the ground.';

const GET_THEM_SOON_FOR_HARDENING =
  'Get {plant_count:it|them} as soon as you can. Getting used to outdoors starts the day after and takes {hardening_days} {hardening_days:day|days}.';

const DONE_WHEN_YOU_HAVE_THE_PLANTS = 'Tap Done when you have {plant_count:it|them}.';

const GOT_THE_PLANTS = 'Got {plant_count} {plant_name} {plant_count:plant|plants}';

const HARDENING_STILL_TO_COME =
  'With {hardening_days} {hardening_days:day|days} outside still to come before planting.';

const TOO_LATE_TO_SOW = 'Bought because it was too late to sow seed.';

const YOU_HAVE_THE_PLANTS = 'You have the {plant_name}.';

const THE_PLANTS_ARE_HERE = 'The {plant_name} is here.';

const MEDIUM_FOR_THE_CONTAINER = [
  'plant_name',
  'medium_name',
  'medium_volume',
  'container_label',
  'container_name',
] as const;

const MEDIUM_TO_FILL = 'It takes about {medium_volume} of {medium_name} to fill {container_label}.';

const NO_GARDEN_SOIL = "Don't use garden soil in a container.";

const GOT_THE_MEDIUM = 'Got {medium_name}';

const SOWING_STILL_TO_GO_IN =
  'About {medium_volume} for {container_label}, with the sowing still to go in.';

const HAVE_THE_SUPPORTS = 'Have them by {needed_by}.';

const PUT_EACH_SUPPORT_IN = 'Put each one in {put_in_when}.';

const GOT_THE_SUPPORTS = 'Got {plant_name} supports';

export const ACQUIRE_TEMPLATES = [
  {
    id: 'acquire.seed',
    ...SEED,
    required_slots: ['plant_name', 'plant_count', 'needed_by'],
    card_body:
      'Enough for {plant_count} {plant_count:plant|plants}. Order early if they come by mail.',
    instructions: [
      SEED_FOR_EACH_PLANT,
      'Have it by {needed_by}, the first day you can sow.',
      DONE_WHEN_YOU_HAVE_IT,
    ].join('\n'),
    diary: { headline: GOT_SEEDS, note: ENOUGH_SEED },
  },
  {
    id: 'acquire.seed.sowing_open',
    ...SEED,
    required_slots: ['plant_name', 'plant_count', 'needed_by'],
    card_body: 'Enough for {plant_count} {plant_count:plant|plants}. The sowing is on your list.',
    instructions: [
      SEED_FOR_EACH_PLANT,
      'Have it by {needed_by}, when this sowing window closes.',
      DONE_WHEN_YOU_HAVE_IT,
    ].join('\n'),
    diary: { headline: GOT_SEEDS, note: ENOUGH_SEED },
  },
  {
    id: 'acquire.seed.sowing_open_indoors',
    ...SEED,
    required_slots: ['plant_name', 'plant_count'],
    card_body:
      'Enough for {plant_count} {plant_count:plant|plants}. The sowing task is already on your list, and you can sow it any time.',
    instructions: [
      SEED_FOR_EACH_PLANT,
      "The sowing task is already waiting on it. Where it grows there's no season to miss, so it'll wait for you.",
      DONE_WHEN_YOU_HAVE_IT,
    ].join('\n'),
    diary: {
      headline: GOT_SEEDS,
      note: 'Enough for {plant_count} {plant_count:plant|plants}, to sow any time.',
    },
  },
  {
    id: 'acquire.plant',
    ...PLANTS,
    required_slots: ['plant_name', 'plant_count', 'needed_by', 'hardening_days'],
    card_body:
      '{plant_count:It|They} then {plant_count:needs|need} {hardening_days} {hardening_days:day|days} of getting used to outdoors before you plant {plant_count:it|them}.',
    instructions: [GET_THE_PLANTS, HAVE_THEM_BEFORE_HARDENING, DONE_WHEN_YOU_HAVE_THE_PLANTS].join(
      '\n',
    ),
    diary: { headline: GOT_THE_PLANTS, note: HARDENING_STILL_TO_COME },
    success_criterion: YOU_HAVE_THE_PLANTS,
  },
  {
    id: 'acquire.plant.run_open',
    ...PLANTS,
    required_slots: ['plant_name', 'plant_count', 'hardening_days'],
    card_body:
      '{plant_count:It|They} then {plant_count:needs|need} {hardening_days} {hardening_days:day|days} of getting used to outdoors.',
    instructions: [GET_THE_PLANTS, GET_THEM_SOON_FOR_HARDENING, DONE_WHEN_YOU_HAVE_THE_PLANTS].join(
      '\n',
    ),
    diary: { headline: GOT_THE_PLANTS, note: HARDENING_STILL_TO_COME },
    success_criterion: YOU_HAVE_THE_PLANTS,
  },
  {
    id: 'acquire.plant.sowing_closed',
    ...PLANTS,
    required_slots: ['plant_name', 'plant_count', 'needed_by', 'hardening_days'],
    card_body:
      "It's too late to sow seed, but a young plant still fits. {hardening_days} {hardening_days:day|days} outside come first.",
    instructions: [
      BUY_FROM_A_NURSERY,
      HAVE_THEM_BEFORE_HARDENING,
      DONE_WHEN_YOU_HAVE_THE_PLANTS,
    ].join('\n'),
    diary: { headline: GOT_THE_PLANTS, note: TOO_LATE_TO_SOW },
    success_criterion: YOU_HAVE_THE_PLANTS,
  },
  {
    id: 'acquire.plant.sowing_closed.run_open',
    ...PLANTS,
    required_slots: ['plant_name', 'plant_count', 'hardening_days'],
    card_body:
      "It's too late to sow seed, but a young plant still fits. {plant_count:It|They} then {plant_count:needs|need} {hardening_days} {hardening_days:day|days} of getting used to outdoors.",
    instructions: [
      BUY_FROM_A_NURSERY,
      GET_THEM_SOON_FOR_HARDENING,
      DONE_WHEN_YOU_HAVE_THE_PLANTS,
    ].join('\n'),
    diary: { headline: GOT_THE_PLANTS, note: TOO_LATE_TO_SOW },
    success_criterion: YOU_HAVE_THE_PLANTS,
  },
  {
    id: 'acquire.plant.indoors',
    ...PLANTS,
    required_slots: ['plant_name', 'plant_count'],
    card_body:
      "They aren't going outside, so they don't need days outside first. They can go in as soon as you have them.",
    instructions: [
      GET_THE_PLANTS,
      "They aren't going outside, so they don't need days outside to get used to the weather first.",
      "They can go into their spot as soon as they're here.",
      'Tap Done when you have them.',
    ].join('\n'),
    diary: { headline: GOT_THE_PLANTS, note: 'Ready to go straight into their spot.' },
    success_criterion: THE_PLANTS_ARE_HERE,
  },
  {
    id: 'acquire.plant.stock',
    family: 'acquire',
    work_group: 'acquire.plant',
    required_slots: ['plant_name', 'planting_piece', 'plant_count', 'needed_by'],
    headline: 'Get the {plant_name} {planting_piece}',
    card_body:
      'Have {plant_count:it|them} by {needed_by}, the day {plant_count:it goes|they go} in. They do not need days outside first.',
    instructions: [
      'Get {plant_count} {planting_piece} for the {plant_name}.',
      'Have them by {needed_by}, the day they go in.',
      'Tap Done when you have them.',
    ].join('\n'),
    diary: { headline: 'Got the {plant_name} {planting_piece}', note: 'Ready to plant.' },
    success_criterion: 'You have the {planting_piece}.',
    safety_critical: false,
  },
  {
    id: 'acquire.plant.greenhouse',
    ...PLANTS,
    required_slots: ['plant_name', 'plant_count', 'needed_by'],
    card_body:
      'Have {plant_count:it|them} by {needed_by}, the day {plant_count:it goes|they go} in.',
    instructions: [
      GET_THE_PLANTS,
      'Have {plant_count:it|them} by {needed_by}, the day {plant_count:it goes|they go} into the greenhouse.',
      DONE_WHEN_YOU_HAVE_THE_PLANTS,
    ].join('\n'),
    diary: { headline: GOT_THE_PLANTS, note: 'Ready to go into the greenhouse.' },
    success_criterion: THE_PLANTS_ARE_HERE,
  },
  {
    id: 'acquire.growing_medium',
    ...GROWING_MEDIUM,
    required_slots: [...MEDIUM_FOR_THE_CONTAINER, 'needed_by'],
    card_body:
      'About {medium_volume} of {medium_name} to fill {container_label}. Have it before you sow.',
    instructions: [
      MEDIUM_TO_FILL,
      'Have it by {needed_by}, before the first sowing.',
      NO_GARDEN_SOIL,
    ].join('\n'),
    diary: {
      headline: GOT_THE_MEDIUM,
      note: 'About {medium_volume} for {container_label}, before sowing.',
    },
  },
  {
    id: 'acquire.growing_medium.sowing_open',
    ...GROWING_MEDIUM,
    required_slots: [...MEDIUM_FOR_THE_CONTAINER, 'needed_by'],
    card_body: 'About {medium_volume} to fill {container_label}. The sowing is on your list.',
    instructions: [
      MEDIUM_TO_FILL,
      "Have it by {needed_by}, when this sowing window closes. Nothing goes into {container_label} before it's filled.",
      NO_GARDEN_SOIL,
    ].join('\n'),
    diary: { headline: GOT_THE_MEDIUM, note: SOWING_STILL_TO_GO_IN },
  },
  {
    id: 'acquire.growing_medium.transplant',
    ...GROWING_MEDIUM,
    required_slots: [...MEDIUM_FOR_THE_CONTAINER, 'needed_by'],
    card_body: 'About {medium_volume} to fill {container_label}. The {plant_name} moves in later.',
    instructions: [
      MEDIUM_TO_FILL,
      'Have it by {needed_by}, before the {plant_name} moves into {container_label}.',
      NO_GARDEN_SOIL,
    ].join('\n'),
    diary: {
      headline: GOT_THE_MEDIUM,
      note: 'About {medium_volume} for {container_label}, before the {plant_name} moves in.',
    },
  },
  {
    id: 'acquire.growing_medium.sowing_open_indoors',
    ...GROWING_MEDIUM,
    required_slots: MEDIUM_FOR_THE_CONTAINER,
    card_body:
      'About {medium_volume} to fill {container_label}. The sowing task is waiting on it, and you can sow any time.',
    instructions: [
      MEDIUM_TO_FILL,
      "Nothing goes into {container_label} before it's filled.",
      NO_GARDEN_SOIL,
    ].join('\n'),
    diary: { headline: GOT_THE_MEDIUM, note: SOWING_STILL_TO_GO_IN },
  },
  {
    id: 'acquire.support',
    ...SUPPORTS,
    card_body: 'One per plant. Put it in {put_in_when}, not once the plant leans.',
    instructions: [
      "Get one for each plant. That's {plant_count} {plant_count:plant|plants} in this space.",
      HAVE_THE_SUPPORTS,
      PUT_EACH_SUPPORT_IN,
    ].join('\n'),
    diary: {
      headline: GOT_THE_SUPPORTS,
      note: '{plant_count} {plant_count:plant|plants} to support, ahead of {needed_by}.',
    },
    success_criterion: 'One support for every plant.',
  },
  {
    id: 'acquire.support.shared',
    ...SUPPORTS,
    card_body: 'One covers a row. Put it in {put_in_when}.',
    instructions: [
      'Get one {support_kind} for each row. You have {plant_count} {plant_count:plant|plants} to support.',
      HAVE_THE_SUPPORTS,
      PUT_EACH_SUPPORT_IN,
    ].join('\n'),
    diary: {
      headline: GOT_THE_SUPPORTS,
      note: 'For {plant_count} {plant_count:plant|plants}, ahead of {needed_by}.',
    },
    success_criterion: 'One support for every row.',
  },
] as const satisfies readonly TemplateDraft[];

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
