import {
  type IdentifiedTemplate,
  type MeasurementSlot,
  type TaskTemplate,
} from './task-template.js';
import { MILLIMETRES, CENTIMETRES, TEMPERATURE } from './measurement-slots.js';
import { THINNING } from './thin.js';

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

const SOW_DIRECT_PLACES = [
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
] as const satisfies readonly SowDirectPlace[];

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

function sowDirectTemplate<const Id extends string>(
  place: SowDirectPlace,
  id: Id,
  soil: SoilMinimum,
  clause: WeatherClause,
): IdentifiedTemplate<Id> {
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

type SowDirectTemplatesOf<Place extends SowDirectPlace> = Place extends { readonly timing: null }
  ? readonly [IdentifiedTemplate<Place['id']>]
  : Place extends { readonly timing: { readonly minimumStated: null } }
    ? readonly [IdentifiedTemplate<`${Place['id']}_unread`>]
    : readonly [IdentifiedTemplate<Place['id']>, IdentifiedTemplate<`${Place['id']}_unread`>];

function sowDirectTemplates<const Place extends SowDirectPlace>(
  place: Place,
): SowDirectTemplatesOf<Place>;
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

export const SOW_DIRECT_TEMPLATES = SOW_DIRECT_PLACES.map((place) =>
  sowDirectTemplates(place),
).flat() satisfies readonly TaskTemplate[];
