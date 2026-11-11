import { type IdentifiedTemplate, type TaskTechnique, type TaskTemplate } from './task-template.js';
import { hardeningCheckInTemplateId } from '../hardening-check-in.js';
import { HARDENING_FIRST_DAY_HOURS } from '../hardening.js';

const HARDENING_OFF: TaskTechnique = {
  question: 'What does hardening off mean?',
  hide: 'Hide what hardening off means',
  method: [
    'A plant raised indoors has soft leaves and has never felt wind.',
    'Going outside for a little longer each day thickens the leaf surface and stiffens the stem, until it can stand a full day and then a night outside.',
    "Nothing looks wrong before you start. That's why it's easy to skip, and costly.",
  ].join(' '),
};

interface HardeningPlace<Suffix extends string = string> {
  readonly suffix: Suffix;
  readonly dated: boolean;
  readonly settles: string;
  readonly goesOut: string;
  readonly ready: string;
  readonly alreadyOut: string;
}

const SETTLES_OUTSIDE =
  '{plant_count:It can|They can} stay outside from around {planting_out_date}.';
const SETTLES_IN_THE_GROUND =
  '{plant_count:It goes|They go} in the ground around {planting_out_date}.';

const HARDENING_PLACES = [
  {
    suffix: '',
    dated: true,
    settles: SETTLES_OUTSIDE,
    goesOut: '{plant_count:it goes|they go} outside for good',
    ready: 'That plant is ready to stay outside.',
    alreadyOut: "{plant_count:it's|they're} already outside for good",
  },
  {
    suffix: '_bed',
    dated: true,
    settles: SETTLES_IN_THE_GROUND,
    goesOut: '{plant_count:it goes|they go} in the ground',
    ready: 'That plant is ready for the ground.',
    alreadyOut: "{plant_count:it's|they're} already in the ground",
  },
  {
    suffix: '_mixed',
    dated: false,
    settles: '',
    goesOut: '{plant_count:it goes|they go} outside for good',
    ready: 'That plant is ready to stay outside.',
    alreadyOut: "{plant_count:it's|they're} already outside for good",
  },
  {
    suffix: '_mixed_bed',
    dated: false,
    settles: '',
    goesOut: '{plant_count:it goes|they go} in the ground',
    ready: 'That plant is ready for the ground.',
    alreadyOut: "{plant_count:it's|they're} already in the ground",
  },
] as const satisfies readonly HardeningPlace[];

function datedSlots(place: HardeningPlace): readonly string[] {
  return place.dated ? ['planting_out_date'] : [];
}

function sentences(...parts: readonly string[]): string {
  return parts.filter((part) => part !== '').join(' ');
}

function hardeningCheckInTemplate<const Suffix extends string>(
  place: HardeningPlace<Suffix>,
  slid: boolean,
): IdentifiedTemplate<ReturnType<typeof hardeningCheckInTemplateId<Suffix>>> {
  return {
    id: hardeningCheckInTemplateId(slid, place.suffix),
    family: 'harden_off',
    work_group: 'harden_off.run',
    required_slots: [
      'hardening_names',
      'hardening_crops',
      'plant_count',
      'missed_days',
      ...(slid ? datedSlots(place) : []),
    ],
    measurement_slots: {},
    headline: 'Did you harden off the {hardening_names}?',
    card_body:
      "I haven't heard about the last {missed_days} {missed_days:day|days}. If you kept going, I'll count those days. If not, we start again at day 1.",
    instructions: [
      '{hardening_crops}',
      "You haven't told me about the last {missed_days} {missed_days:day|days} of hardening off the {hardening_names}.",
      "If you kept putting {plant_count:it|them} outside, say so and I'll count those days.",
      "If you didn't, say so and I'll start again at day 1, so the plants get used to the sun and wind a little at a time.",
      ...(slid
        ? [
            place.dated
              ? `Planting out was meant for around {planting_out_date}. If ${place.alreadyOut}, say so and I'll stop asking about hardening off.`
              : `If ${place.alreadyOut}, say so and I'll stop asking about hardening off.`,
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

export type HardeningSuffix = (typeof HARDENING_PLACES)[number]['suffix'];

type HardeningTemplateId<Suffix extends string> =
  | ReturnType<typeof hardeningCheckInTemplateId<Suffix>>
  | `harden_off.${'first_day' | 'sheltered' | 'open_sun' | 'overnight'}${Suffix}`;

function hardeningTemplates<const Suffix extends string>(
  place: HardeningPlace<Suffix>,
): readonly IdentifiedTemplate<HardeningTemplateId<Suffix>>[] {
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
        ...datedSlots(place),
      ],
      measurement_slots: {},
      headline: 'Start hardening off the {hardening_names}',
      card_body: `Put the {hardening_names} outside for ${HARDENING_FIRST_DAY_HOURS} hour today, in shade and out of the wind. Then bring {plant_count:it|them} in. Add time each day for {hardening_days} {hardening_days:day|days}.`,
      instructions: [
        '{hardening_crops}',
        '{connective_weather_clause}',
        `Put {plant_count:the plant|the plants} outside for ${HARDENING_FIRST_DAY_HOURS} hour today, in shade and out of the wind. Then bring {plant_count:it|them} in.`,
        'Leave {plant_count:it|them} out a little longer each day, for {hardening_days} {hardening_days:day|days} in all.',
        ...(place.dated ? [place.settles] : []),
      ].join('\n'),
      diary: {
        headline: 'Started hardening off the {hardening_names}',
        note: `${HARDENING_FIRST_DAY_HOURS} hour outside, in shade and out of the wind. {hardening_days} {hardening_days:day|days} of this before ${place.goesOut}.`,
      },
      success_criterion:
        'The plants look just as they did when they went out. Wilted or bleached leaves mean the spot was too bright or windy for a first day.',
      technique: HARDENING_OFF,
      model_writable_slots: ['connective_weather_clause'],
      safety_critical: false,
      fallback_clauses: {
        connective_weather_clause: 'Do this before planting out.',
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
        ...datedSlots(place),
      ],
      measurement_slots: {},
      headline: 'Harden off the {hardening_names}, day {hardening_day}',
      card_body: sentences(
        '{outdoor_hours} {outdoor_hours:hour|hours} outside today, in shade and out of the wind. Then bring the {hardening_names} in.',
        place.settles,
      ),
      instructions: [
        '{hardening_crops}',
        '{connective_weather_clause}',
        'Put {plant_count:the plant|the plants} outside for {outdoor_hours} {outdoor_hours:hour|hours} today, in the same shaded, sheltered spot. Then bring {plant_count:it|them} in.',
        "If you can't get to it today, do this day tomorrow instead. You'll pick up where you left off.",
      ].join('\n'),
      diary: {
        headline: 'Hardened off the {hardening_names}, day {hardening_day}',
        note: sentences(
          '{outdoor_hours} {outdoor_hours:hour|hours} outside, still in shade and out of the wind.',
          place.settles,
        ),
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
        ...datedSlots(place),
      ],
      measurement_slots: {},
      headline: 'Harden off the {hardening_names}, day {hardening_day}',
      card_body: sentences(
        '{outdoor_hours} {outdoor_hours:hour|hours} outside in full sun today. Bring the {hardening_names} in for the night.',
        place.settles,
      ),
      instructions: [
        '{hardening_crops}',
        '{connective_weather_clause}',
        'Put {plant_count:the plant|the plants} outside in full sun today for {outdoor_hours} {outdoor_hours:hour|hours}.',
        'Bring {plant_count:the plant|the plants} in for the night.',
        "Keep the potting mix just damp. {plant_count:It'll|They'll} dry out faster outside than indoors.",
      ].join('\n'),
      diary: {
        headline: 'Hardened off the {hardening_names}, day {hardening_day}',
        note: sentences(
          '{outdoor_hours} {outdoor_hours:hour|hours} outside in full sun, then in for the night.',
          place.settles,
        ),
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
        ...datedSlots(place),
      ],
      measurement_slots: {},
      headline: 'Leave the {hardening_names} out overnight',
      card_body: sentences(
        'Leave the {hardening_names} outside tonight. This is the last step.',
        place.settles,
      ),
      instructions: [
        '{hardening_crops}',
        '{connective_weather_clause}',
        'Leave {plant_count:the plant|the plants} outside tonight.',
        'This is the last step.',
        ...(place.dated ? [place.settles] : []),
      ].join('\n'),
      diary: {
        headline: 'Left the {hardening_names} out overnight',
        note: sentences('Day {hardening_day}, the last step.', place.settles),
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

export const HARDEN_OFF_TEMPLATES = HARDENING_PLACES.flatMap(
  hardeningTemplates,
) satisfies readonly TaskTemplate[];
