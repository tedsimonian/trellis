import {
  CARD_BODY_MAX_CHARS,
  HEADLINE_MAX_CHARS,
  NAME_MAX_CHARS,
  WEATHER_CLAUSE_MAX_CHARS,
} from '@trellis/domain';
import {
  CONTAINER_NAME_MAX_CHARS,
  HARDENING_BODY_NAMES_MAX_CHARS,
  HARDENING_NAMES_MAX_CHARS,
  HARVEST_BODY_NAMES_MAX_CHARS,
  PUT_IN_WHEN_PLANTING,
  TEMPLATES,
  slotNamesIn,
  widestFill,
  type TaskTemplate,
} from '@trellis/task-engine';

export const SLOT_BUDGETS: Readonly<Record<string, number>> = {
  closed_on: 6,
  covered_on: 6,
  crop_name: 16,
  connective_weather_clause: WEATHER_CLAUSE_MAX_CHARS,
  container_label: 'your '.length + NAME_MAX_CHARS,
  container_name: CONTAINER_NAME_MAX_CHARS,
  crop_ceiling: 5,
  damage_temp_min: 5,
  day_temp_max: 5,
  day_temp_min: 5,
  days_since_last_sowing: 3,
  empty_handed_count: 3,
  fault_names: 40,
  frost_night: 18,
  frost_probability_percent: 3,
  hardening_asked: 'the '.length + HARDENING_NAMES_MAX_CHARS,
  hardening_day: 3,
  hardening_face: CARD_BODY_MAX_CHARS,
  hardening_names: HARDENING_NAMES_MAX_CHARS,
  hardening_names_body: HARDENING_BODY_NAMES_MAX_CHARS,
  hardening_days: 3,
  headline_names: HEADLINE_MAX_CHARS - 'Water the '.length,
  heat_from: 'Wednesday'.length,
  job: 26,
  medium_name: 16,
  medium_volume: 13,
  missed_days: 3,
  needed_by: 6,
  night_temp_max: 5,
  night_temp_min: 5,
  observation: CARD_BODY_MAX_CHARS,
  outdoor_hours: 3,
  outdoor_max: 5,
  peak_temperature: 5,
  picking_days: 3,
  picking_ran_out_on: 6,
  plant_count: 3,
  plant_depth: 8,
  plant_name: 18,
  planting_piece: 16,
  plant_names: 30,
  plant_names_body: HARVEST_BODY_NAMES_MAX_CHARS,
  plants_per_container: 3,
  planters_sown: 3,
  planting_out_date: 6,
  put_in_when: PUT_IN_WHEN_PLANTING.length,
  ripeness_cue: CARD_BODY_MAX_CHARS,
  run_days: 3,
  sow_depth: 8,
  spacing: 9,
  support_kind: 10,
  temperature_min: 5,
  water_depth: 8,
  weeks_to_planting_out: 3,
};

const COPY_CHARACTER_LIMITS = {
  headline: HEADLINE_MAX_CHARS,
  card_body: CARD_BODY_MAX_CHARS,
} as const;

type LimitedField = keyof typeof COPY_CHARACTER_LIMITS;

const LIMITED_FIELDS = Object.keys(COPY_CHARACTER_LIMITS) as readonly LimitedField[];

function undeclaredIn(text: string): readonly string[] {
  return [...new Set(slotNamesIn(text))].filter((name) => SLOT_BUDGETS[name] === undefined);
}

function faultIn(template: TaskTemplate, field: LimitedField): string | null {
  const text = template[field];
  const undeclared = undeclaredIn(text);
  if (undeclared.length > 0) {
    return `${template.id} ${field} fills {${undeclared.join('}, {')}}, which no slot budget covers.`;
  }
  const widest = widestFill(text, SLOT_BUDGETS).length;
  const cap = COPY_CHARACTER_LIMITS[field];
  if (widest <= cap) return null;
  return `${template.id} ${field} reads as ${String(widest)} at its widest against a cap of ${String(cap)}, which is ${String(widest - cap)} over.`;
}

export function copyOverBudget(): readonly string[] {
  return TEMPLATES.flatMap((template) =>
    LIMITED_FIELDS.map((field) => faultIn(template, field)).filter((fault) => fault !== null),
  );
}
