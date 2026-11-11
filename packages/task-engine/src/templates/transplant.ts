import { type TaskTemplate, type TaskTechnique } from './task-template.js';
import { CENTIMETRES } from './measurement-slots.js';
import { UNHEATED_GREENHOUSE_EXTENSION_DAYS } from '../frost-anchor.js';
import { DAYS_PER_WEEK } from '@trellis/domain';

const UNHEATED_GLASS_EXTENSION_WEEKS = UNHEATED_GREENHOUSE_EXTENSION_DAYS / DAYS_PER_WEEK;

const UNHEATED_GLASS_EXPLANATION = `An unheated greenhouse loses most of its heat to a clear sky overnight, so its frosts end only about ${UNHEATED_GLASS_EXTENSION_WEEKS} weeks sooner than an open bed's. That's why this comes about ${UNHEATED_GLASS_EXTENSION_WEEKS} weeks earlier than it would in an open bed.`;

const TRANSPLANTING: TaskTechnique = {
  question: 'How do I transplant one?',
  hide: 'Hide how to transplant one',
  method: [
    'Water the plant in its pot an hour beforehand, then tip the pot over and let the root ball slide out instead of pulling the plant up by its stem.',
    'Set it in the hole as deep as it was growing before. Press the soil back around it, then water it well right away so the soil settles against the roots.',
  ].join(' '),
};

const LIGHT_FROST_CLAUSE = 'It can take a light frost now.';

const PLANT_OUT_BED_STEPS = [
  'Dig a hole a little wider than the pot and set the plant in as deep as it was growing before.',
  'Space the plants about {spacing} apart.',
  'Firm the soil around each one and water it well.',
];

const PLANT_OUT_PLANTER_STEPS = [
  'Fill {container_label} with potting mix and set {plants_per_container} {plants_per_container:plant|plants} in it, as deep as {plants_per_container:it was|they were} growing before.',
  'Firm the mix around the roots.',
  'Water until water runs from the bottom.',
];

export const TRANSPLANT_TEMPLATES = [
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
    id: 'transplant.plant_out_light_frost',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'container_label', 'spacing'],
    measurement_slots: { spacing: CENTIMETRES },
    headline: 'Transplant the {plant_name}',
    card_body:
      'Plant the {plant_name} in {container_label}, {spacing} apart and as deep as before. Then water well.',
    instructions: ['{connective_weather_clause}', ...PLANT_OUT_BED_STEPS].join('\n'),
    diary: {
      headline: 'Transplanted the {plant_name}',
      note: 'Into {container_label}, about {spacing} apart and as deep as they were growing before.',
    },
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    technique: TRANSPLANTING,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: { connective_weather_clause: LIGHT_FROST_CLAUSE },
  },
  {
    id: 'transplant.plant_out_light_frost_planter',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'container_label', 'plants_per_container'],
    measurement_slots: {},
    headline: 'Transplant the {plant_name}',
    card_body:
      'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label}, as deep as {plants_per_container:it was|they were} growing before. Then water {plants_per_container:it|them} well.',
    instructions: ['{connective_weather_clause}', ...PLANT_OUT_PLANTER_STEPS].join('\n'),
    diary: {
      headline: 'Transplanted the {plant_name}',
      note: 'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label}, as deep as {plants_per_container:it was|they were} growing before.',
    },
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    technique: TRANSPLANTING,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: { connective_weather_clause: LIGHT_FROST_CLAUSE },
  },
  {
    id: 'transplant.plant_out_hardy',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'container_label', 'spacing'],
    measurement_slots: { spacing: CENTIMETRES },
    headline: 'Transplant the {plant_name}',
    card_body:
      'Plant the {plant_name} in {container_label}, {spacing} apart and as deep as before. Then water well.',
    instructions: PLANT_OUT_BED_STEPS.join('\n'),
    diary: {
      headline: 'Transplanted the {plant_name}',
      note: 'Into {container_label}, about {spacing} apart and as deep as they were growing before.',
    },
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    technique: TRANSPLANTING,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'transplant.plant_out_hardy_planter',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'container_label', 'plants_per_container'],
    measurement_slots: {},
    headline: 'Transplant the {plant_name}',
    card_body:
      'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label}, as deep as {plants_per_container:it was|they were} growing before. Then water {plants_per_container:it|them} well.',
    instructions: PLANT_OUT_PLANTER_STEPS.join('\n'),
    diary: {
      headline: 'Transplanted the {plant_name}',
      note: 'Put {plants_per_container} {plants_per_container:plant|plants} in {container_label}, as deep as {plants_per_container:it was|they were} growing before.',
    },
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    technique: TRANSPLANTING,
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
      UNHEATED_GLASS_EXPLANATION,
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
      UNHEATED_GLASS_EXPLANATION,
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
] as const satisfies readonly TaskTemplate[];
