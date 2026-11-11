import { type DiaryPair, type IdentifiedTemplate, type TaskTemplate } from './task-template.js';
import { MILLIMETRES } from './measurement-slots.js';

const SOW_INDOOR_DIARY: DiaryPair = {
  headline: 'Sowed the {plant_name} indoors',
  note: 'About {sow_depth} deep in seed-starting mix, somewhere warm and bright.',
};

const SOW_INDOOR_SUCCESS =
  'Green shoots come up evenly across the tray. If nothing comes up, the mix probably dried out on top.';

interface SowIndoorPlace<Id extends string = string> {
  readonly id: Id;
  readonly moves: string;
  readonly clause: string | null;
}

const TOO_COLD_OUTSIDE = "It's too cold outside for this one yet, so it starts indoors.";

const TOO_HOT_OUTSIDE = "It's too hot outside to sow this, so it starts indoors.";

function sowIndoorTemplate<const Id extends string>(
  place: SowIndoorPlace<Id>,
): IdentifiedTemplate<Id> {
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

export const SOW_INDOOR_TEMPLATES = [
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
    id: 'sow.indoor.autumn',
    moves:
      'In about {weeks_to_planting_out} {weeks_to_planting_out:week|weeks}, they move outside.',
    clause: TOO_HOT_OUTSIDE,
  }),
  sowIndoorTemplate({
    id: 'sow.indoor.autumn_greenhouse',
    moves:
      'In about {weeks_to_planting_out} {weeks_to_planting_out:week|weeks}, they move into the greenhouse.',
    clause: TOO_HOT_OUTSIDE,
  }),
  sowIndoorTemplate({
    id: 'sow.indoor.indoors',
    moves:
      "In about {weeks_to_planting_out} {weeks_to_planting_out:week|weeks}, they'll be big enough to move to their spot.",
    clause: null,
  }),
] as const satisfies readonly TaskTemplate[];
