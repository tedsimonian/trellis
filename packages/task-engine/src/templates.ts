import type { TaskFamily } from '@trellis/domain';

/**
 * One written template.
 *
 * The captain chose the hybrid: a template per plant and task type, with
 * validated data in named slots, plus at most one connective weather sentence
 * the model may write. Every other slot is a value from a crop record or a
 * forecast, and no model ever touches one.
 */
export interface TaskTemplate {
  readonly id: string;
  readonly family: TaskFamily;
  /** Slots the template needs. A missing one is a rejection, not an empty string. */
  readonly required_slots: readonly string[];
  readonly headline: string;
  readonly body: string;
  /**
   * Slots a model may write, and only those.
   *
   * A `safety_critical` template has none, and the validator enforces it. No
   * model-written text anywhere touches edibility, toxicity or chemical use,
   * and every greenhouse condition template is safety critical because a
   * temperature target is a number from a record, never a sentence from a model.
   */
  readonly model_writable_slots: readonly string[];
  readonly safety_critical: boolean;
  /**
   * The deterministic clause used in place of the model-written one.
   *
   * Every template has one, so a model failure produces flatter copy rather
   * than no task. In this slice it is the only path, because there is no model.
   */
  readonly fallback_clauses: Readonly<Record<string, string>>;
}

/**
 * The template catalogue.
 *
 * Written in the same plain register the product speaks in. No dash longer than
 * a hyphen, no jargon, and every instruction is something a person who has
 * never gardened can carry out without looking anything up.
 */
export const TEMPLATES: readonly TaskTemplate[] = [
  {
    id: 'sow.direct.open_window',
    family: 'sow.direct',
    required_slots: [
      'plant_name',
      'container_label',
      'sow_depth_mm',
      'spacing_cm',
      'soil_temp_c',
      'soil_temp_min_c',
    ],
    headline: 'Sow {plant_name} in the {container_label}',
    body: [
      '{connective_weather_clause}',
      'Make a shallow drill about {sow_depth_mm} mm deep and sow thinly along the row.',
      'Cover lightly and firm the soil down.',
      'Thin the seedlings to about {spacing_cm} cm apart once they have their first proper leaves.',
    ].join('\n'),
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause:
        'The ground is warm enough now, at {soil_temp_c} C against the {soil_temp_min_c} C this crop needs.',
    },
  },
  {
    id: 'sow.indoor.open_window',
    family: 'sow.indoor',
    required_slots: ['plant_name', 'sow_depth_mm', 'weeks_to_planting_out'],
    headline: 'Sow {plant_name} indoors',
    body: [
      '{connective_weather_clause}',
      'Fill a small pot or tray with damp compost and sow about {sow_depth_mm} mm deep.',
      'Keep it somewhere warm and bright, and keep the compost just damp.',
      'These plants go outside in about {weeks_to_planting_out} weeks, once the frosts have finished.',
    ].join('\n'),
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: 'It is too cold outside for this one yet, so it starts indoors.',
    },
  },
  {
    id: 'harden_off.start',
    family: 'harden_off',
    required_slots: ['plant_name', 'hardening_days', 'planting_out_date'],
    headline: 'Start hardening off the {plant_name}',
    body: [
      '{connective_weather_clause}',
      'Put the plants outside in a sheltered spot for an hour or two, then bring them back in.',
      'Add a little more time outdoors each day over the next {hardening_days} days.',
      'They go into the ground on about {planting_out_date}.',
    ].join('\n'),
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause:
        'A plant moved straight from a windowsill to open ground gets a check it may not recover from.',
    },
  },
  {
    id: 'transplant.plant_out',
    family: 'transplant',
    required_slots: ['plant_name', 'container_label', 'spacing_cm'],
    headline: 'Plant out the {plant_name} into the {container_label}',
    body: [
      '{connective_weather_clause}',
      'Dig a hole a little wider than the pot and set the plant in at the same depth it was growing.',
      'Space the plants about {spacing_cm} cm apart.',
      'Firm the soil around each one and water it in well.',
    ].join('\n'),
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: 'The frosts have finished, so these can go outside now.',
    },
  },
  {
    id: 'water.outdoor.dry_spell',
    family: 'water.outdoor',
    required_slots: ['plant_name', 'container_label', 'water_mm', 'rain_mm'],
    headline: 'Water the {plant_name} in the {container_label}',
    body: [
      '{connective_weather_clause}',
      // A depth of water over an area is a volume, exactly: 1 mm over 1 square
      // metre is 1 litre. The second sentence is that conversion and not a
      // second figure, which is why it reuses the same slot.
      'Give the bed about {water_mm} mm of water.',
      'Over every square metre of bed that is {water_mm} litres.',
      'Water the soil at the base of the plants and not the leaves.',
    ].join('\n'),
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause:
        'Only {rain_mm} mm of rain is forecast over the next few days, which is not enough for this crop.',
    },
  },
  {
    id: 'thin.seedlings',
    family: 'thin',
    required_slots: ['plant_name', 'spacing_cm'],
    headline: 'Thin the {plant_name} seedlings',
    body: [
      'Pull out the smaller seedlings so the ones left standing are about {spacing_cm} cm apart.',
      'It feels wasteful and it is the difference between a row of roots and a row of leaves.',
    ].join('\n'),
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'support.stake',
    family: 'support',
    required_slots: ['plant_name', 'support_kind'],
    headline: 'Put a {support_kind} in for the {plant_name}',
    body: [
      // No figure here, deliberately. The 45 cm depth this line used to state
      // was invented: no crop record carries a stake depth, and no consulted
      // source publishes one, so it was a synthesised number the product had no
      // right to state. The offset from the stem was "a hand span", which
      // amendment A5 bans outright. Both come back as numbers the day a curated
      // support field group exists with citations behind it, and not before.
      'Push the {support_kind} into the ground until it stands firm when you pull on the top.',
      'Set it a little clear of the stem, so you do not drive it through the roots.',
      'Tie the main stem to it loosely, in a figure of eight, so the tie does not cut in as the stem thickens.',
    ].join('\n'),
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'frost.protect.cover',
    family: 'frost.protect',
    required_slots: [
      'plant_name',
      'container_label',
      'frost_probability_percent',
      'temperature_min_c',
    ],
    headline: 'Cover the {plant_name} in the {container_label} tonight',
    body: [
      'Frost is likely tonight, at about {frost_probability_percent} percent, with a low around {temperature_min_c} C.',
      'Cover the plants with fleece, an old sheet or an upturned pot before dusk.',
      'Take the cover off in the morning once the air has warmed up.',
    ].join('\n'),
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'greenhouse.condition.hold_band',
    family: 'greenhouse.condition',
    required_slots: [
      'plant_name',
      'day_temp_min_c',
      'day_temp_max_c',
      'night_temp_min_c',
      'night_temp_max_c',
      'damage_temp_min_c',
    ],
    headline:
      'Hold the greenhouse between {night_temp_min_c} C and {day_temp_max_c} C for the {plant_name}',
    body: [
      'This crop wants {day_temp_min_c} to {day_temp_max_c} C by day and {night_temp_min_c} to {night_temp_max_c} C at night.',
      'Below {damage_temp_min_c} C it stops setting fruit, so that is the number to watch.',
      'Open a vent if it climbs above {day_temp_max_c} C, and close up before dusk.',
    ].join('\n'),
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'harvest.pick',
    family: 'harvest',
    required_slots: ['plant_name', 'container_label'],
    headline: 'Harvest the {plant_name} from the {container_label}',
    body: ['The crop is ready. Take what you want and leave the rest to carry on.'].join('\n'),
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
];

/** The catalogue as a lookup, which is how the validator and the writer reach it. */
export const TEMPLATES_BY_ID: ReadonlyMap<string, TaskTemplate> = new Map(
  TEMPLATES.map((template) => [template.id, template]),
);
