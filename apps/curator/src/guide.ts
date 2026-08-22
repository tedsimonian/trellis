/**
 * What each field does downstream, in one sentence.
 *
 * Plan section 7.8 point 5: "This field decides the sowing window" next to
 * `sow_outdoor_weeks_relative_to_last_frost` turns abstract data entry into a
 * decision with a visible consequence. This matters most for the greenhouse
 * group, where the connection between a number and a sentence the user reads is
 * otherwise invisible.
 *
 * Keyed by the dotted path, falling back to the bare field name so a field that
 * means the same thing in several groups is explained once.
 */
const FIELD_GUIDE: Readonly<Record<string, string>> = {
  // Identity and classification.
  slug: 'Names the file and every task id. Changing it orphans existing tasks.',
  version: 'Every task records the version it was built from, so a wrong number stays traceable.',
  crop_family:
    'Groups the crop for the cross-crop consistency linter and for rotation advice later.',
  lifecycle: 'Decides whether the perennial group is required and whether stages may recur.',
  difficulty: 'Shown as a warning during recommendation, never as a filter.',
  flower_sexes:
    'Every kind of flower the plant opens, in the order they open. Two values means the first flowers drop without setting, and the linter then requires a problem on the flowering stage that says so.',

  // Suitability.
  'suitability.sun_requirement': 'Compared against the space sun estimate to warn before planting.',
  'suitability.sun_hours_min':
    'The hard number behind the sun warning. The linter checks it agrees with the band above.',
  'suitability.frost_tolerance':
    'Decides whether a frost protection task is ever generated, and whether the sowing date is held back to the late frost percentile instead of the average.',
  'suitability.container_depth_min_cm':
    'A hard gate at recommendation time: a container shallower than this is refused, not warned about.',
  'suitability.container_volume_min_l':
    'The second half of the container gate, for wide shallow beds.',
  'suitability.support_required':
    'Generates the staking task and decides how early it fires relative to the transplant.',
  'suitability.indoor_viable': 'Decides whether an indoor space may grow this crop at all.',

  // Medium.
  'medium.media':
    'The fill the container spec card names for each container. A medium the crop does not list is never offered, and which media a pot or a bed may hold is fixed by the container rather than by the crop.',
  'medium.ph':
    'Stated on the container spec card beside the fill. Leave it empty where no source publishes one for this crop.',

  // Sowing.
  'sowing.sow_outdoor_weeks_relative_to_last_frost':
    'Decides the direct sowing window. Negative is before the average last frost. A tender crop is additionally held to the ninetieth percentile date.',
  'sowing.late_sowing_habit':
    'Says whether there is a second sowing after the band above shuts, and it is the only thing that decides it. `counted_back_from_frost` dates that sowing by counting days to maturity back from the first autumn frost; `none` offers nothing once the band shuts; `not_curated` means nobody has read a source yet and the engine still derives one.',
  'sowing.sow_indoor_weeks_before_transplant':
    'Counted back from the planting-out date to open the indoor sowing window.',
  'sowing.transplant_weeks_relative_to_last_frost':
    'The planting-out date, which the indoor sowing window and the hardening-off task both count back from.',
  'sowing.soil_temp_germination_min_c':
    'Blocks the sowing task until the forecast soil temperature reaches it. This is the number the task quotes back to the gardener.',
  'sowing.soil_temp_germination_optimal_c': 'Reported in the task as the band to aim for.',
  'sowing.sow_depth_mm':
    'Stated in the sowing task in millimetres. The validator rejects any value outside it.',
  'sowing.hardening_off_days': 'Sets how long before planting out the hardening-off task starts.',
  'sowing.days_to_maturity':
    'Drives the harvest estimate. Read together with the basis field below.',
  'sowing.days_to_maturity_basis':
    'Says what day zero is. Getting this wrong shifts every harvest date by the length of the seedling phase.',
  'sowing.sow_spacing_cm':
    'The task detail card\'s "How far apart" row: the gap between one seed and the next, before anything is thinned. Leave it empty where the source gives a seeding rate rather than a distance, because a rate is not this field.',
  'sowing.spacing_in_row_cm':
    'The task detail card\'s "Thin to" row, and the container spec card\'s spacing. What the plants stand at, never what the seed goes in at.',

  // Water.
  'water.water_mm_per_week':
    'Compared directly against forecast rainfall, which is why the unit is millimetres and not litres.',
  'water.water_l_per_plant_per_watering':
    'Used instead of millimetres for containers, where a depth of rain means nothing.',

  // Harvest.
  'harvest.harvest_window_days':
    'Sets how long the harvest task stays open before it goes overdue.',

  // Heat.
  heat: 'Leave it empty where no source publishes a temperature for this crop. The heat interrupt then never fires for it, which is the safe outcome.',
  'heat.response':
    'Chooses which of the three heat templates the task is written from. A bolting crop, a crop that drops its open flowers and a crop that opens flowers which cannot fruit are three different sentences.',
  'heat.day_max_temp_c':
    'The daily maximum the forecast is compared against. A band where sources disagree, and the engine fires on the bottom of it.',
  'heat.night_min_temp_c':
    'Only where a source makes the response depend on the night as well. A day counts towards the run only when both are reached.',
  'heat.stages_at_risk':
    'The stages the interrupt may fire at. This is what stops the product warning a seedling about flowers it does not have.',
  'heat.relief':
    'What the task tells the gardener to do. Every value is one written line in the instructions, so an action no source publishes for this crop must not be listed.',

  // Stages.
  'stages.stage_key':
    'The spine the task engine walks. Stages must be in order and must not repeat.',
  'stages.entry_condition':
    'What moves a planting into this stage. This is what the status layer will ask about.',
  'stages.entry_condition_direct_sown':
    'Only where the condition above is a job a plant sown in place is never offered, such as a transplant. It is what moves a plant that was sown where it will grow, and without it that plant stands at the stage before this one all season.',
  'stages.frost_tolerance_at_stage':
    'Overrides the crop-level tolerance for this stage. A seedling is more fragile than the same plant in fruit.',
  'stages.task_cadence_days': 'Task volume as a property of the data rather than of the engine.',
  'stages.recurring':
    'False for every annual. True is what makes a perennial repeat a stage each year.',
  'stages.year_index': 'Which year of the plant life this stage belongs to. One for every annual.',

  // Greenhouse.
  'greenhouse.targets':
    'Empty is legal and means no greenhouse condition tasks for this crop. Silence is safe; invention is not.',
  'greenhouse.targets.air_temp_day_c':
    'Quoted verbatim in the greenhouse task. Nothing derives it from the forecast.',
  'greenhouse.targets.air_temp_night_c':
    'Quoted verbatim in the greenhouse task, alongside the day band.',
  'greenhouse.targets.damage_temp_min_c':
    'The number the task tells the gardener to watch. It must sit at or below the bottom of the night band.',
  'greenhouse.targets.ventilation_trigger_temp_c':
    'The temperature at which the task says to open a vent. Set it to the top of the day band.',

  // Provenance, on every group.
  confidence:
    'Low blocks every task that cites this group. That is the gate, so setting it honestly is the whole point.',
  field_confidence:
    'Narrows the confidence of one named field without dragging the rest of the group down with it. It may only narrow, never widen.',
  sources:
    'Three independent references, at least one of them tier 1. The record cannot be saved without them.',
  conflicts: 'Where two sources disagreed, what was recorded and why. Widen, never average.',
  last_reviewed:
    'The date a person last read the sources through. Nothing reads it yet; the correction queue will.',
};

/**
 * The downstream-effect sentence for a field, if there is one.
 *
 * @param path - The dotted path, with array indices already stripped.
 * @param name - The bare field name, used as the fallback key.
 * @returns The sentence, or null when the field has no note.
 */
export function guideFor(path: string, name: string): string | null {
  return FIELD_GUIDE[path] ?? FIELD_GUIDE[name] ?? null;
}
