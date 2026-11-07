import { type IdentifiedTemplate, type TaskTemplate } from './task-template.js';
import { TEMPERATURE } from './measurement-slots.js';

interface VentPlace<Suffix extends string = string> {
  readonly suffix: Suffix;
  readonly required: readonly string[];
  readonly body: string;
  readonly why: string;
}

interface VentSpan<Id extends string = string> {
  readonly id: Id;
  readonly when: string;
  readonly note: string;
}

const VENT_SPANS = [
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
] as const satisfies readonly VentSpan[];

function ventTemplates<const Suffix extends string>(place: VentPlace<Suffix>) {
  return VENT_SPANS.map((span) => ventTemplate(place, span));
}

function ventTemplate<const Suffix extends string, const Id extends string>(
  place: VentPlace<Suffix>,
  span: VentSpan<Id>,
): IdentifiedTemplate<`${Id}${Suffix}`> {
  const when = (line: string): string => line.replace('{when}', span.when);
  return {
    id: `${span.id}${place.suffix}` as const,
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

export const GREENHOUSE_VENT_TEMPLATES = [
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
] as const satisfies readonly TaskTemplate[];
