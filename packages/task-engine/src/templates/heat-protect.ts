import type { HeatRelief, HeatStressResponse } from '@trellis/domain';
import { type TaskTemplate } from './task-template.js';
import { TEMPERATURE } from './measurement-slots.js';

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

type HeatTemplateId = (typeof HEAT_PROTECT_TEMPLATES)[number]['id'];

export const HEAT_TEMPLATE_BY_RESPONSE: Readonly<Record<HeatStressResponse, HeatTemplateId>> = {
  bolt: 'heat.protect.bolt',
  flower_drop: 'heat.protect.flower_drop',
  poor_fruit_set: 'heat.protect.poor_fruit_set',
  poor_pod_set: 'heat.protect.poor_pod_set',
};

export const HEAT_PROTECT_TEMPLATES = [
  {
    id: 'heat.protect.bolt',
    family: 'heat.protect',
    work_group: 'heat.protect',
    required_slots: [
      'plant_name',
      'container_label',
      'heat_from',
      'heat_starts_on',
      'run_days',
      'peak_temperature',
      'onset_temperature',
      'relief_steps',
    ],
    measurement_slots: { peak_temperature: TEMPERATURE, onset_temperature: TEMPERATURE },
    headline: 'Protect the {plant_name} from the heat',
    card_body:
      'Heat from {heat_from}: {run_days} {run_days:day|days} up to {peak_temperature}. It makes the {plant_name} in {container_label} flower and turn bitter.',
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
      'heat_from',
      'heat_starts_on',
      'run_days',
      'peak_temperature',
      'onset_temperature',
      'relief_steps',
    ],
    measurement_slots: { peak_temperature: TEMPERATURE, onset_temperature: TEMPERATURE },
    headline: 'Protect the {plant_name} from the heat',
    card_body:
      'Heat from {heat_from}: {run_days} {run_days:day|days} up to {peak_temperature}. The {plant_name} in {container_label} will drop its open flowers.',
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
      'heat_from',
      'heat_starts_on',
      'run_days',
      'peak_temperature',
      'onset_temperature',
      'relief_steps',
    ],
    measurement_slots: { peak_temperature: TEMPERATURE, onset_temperature: TEMPERATURE },
    headline: 'Protect the {plant_name} from the heat',
    card_body:
      "Heat from {heat_from}: {run_days} {run_days:day|days} up to {peak_temperature}. The {plant_name} in {container_label} will open flowers that can't fruit.",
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
      'heat_from',
      'heat_starts_on',
      'run_days',
      'peak_temperature',
      'onset_temperature',
      'relief_steps',
    ],
    measurement_slots: { peak_temperature: TEMPERATURE, onset_temperature: TEMPERATURE },
    headline: 'Protect the {plant_name} from the heat',
    card_body:
      'Heat from {heat_from}: {run_days} {run_days:day|days} up to {peak_temperature}. The {plant_name} in {container_label} will set fewer, poorer pods.',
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
      'heat_from',
      'heat_starts_on',
      'run_days',
      'peak_temperature',
      'onset_temperature',
      'relief_steps',
    ],
    measurement_slots: { peak_temperature: TEMPERATURE, onset_temperature: TEMPERATURE },
    headline: 'Protect {plant_names} from heat',
    card_body:
      'Heat from {heat_from}: {run_days} {run_days:day|days} up to {peak_temperature}. The {plant_names} in {container_label} will suffer.',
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
] as const satisfies readonly TaskTemplate[];
