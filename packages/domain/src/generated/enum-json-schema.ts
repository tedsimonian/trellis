// GENERATED FILE. DO NOT EDIT.
// Source of truth: data/enums/*.yaml
// Regenerate with: pnpm generate
// Adding a value is a change to the source of truth above, not an edit to this
// file, and a value that has shipped is never removed: the new one is added and
// the old one is left in place.

/**
 * JSON Schema `$defs` for every closed vocabulary, for use as structured-model
 * output constraints. Referenced as `{ "$ref": "#/$defs/<name>" }`.
 */
export const ENUM_JSON_SCHEMA_DEFS = {
  agent_key_owner: {
    description:
      'Who paid for a model call. One column, recorded from the first run, because it is the difference between "this call cost four tenths of a cent" and "this call cost four tenths of a cent and the user paid for it".',
    type: 'string',
    enum: ['platform', 'user'],
  },
  auth_provider: {
    description:
      'Which provider created the account. The first provider is sticky and the sign-in screen tells a returning user which one they used, so this is a column from the first user onward rather than a later feature.',
    type: 'string',
    enum: ['google', 'apple'],
  },
  capability_tier: {
    description:
      'The minimum capability contract a purpose needs. The routing key is the tier and never the model, so which model serves a tier is registry data.',
    type: 'string',
    enum: ['full', 'reduced'],
  },
  confidence: {
    description:
      'How well supported a field group is. This enumeration has teeth: `low` blocks task generation outright. It is the mechanism behind the rule that silence is always safe and invention never is.',
    type: 'string',
    enum: ['high', 'medium', 'low'],
  },
  conflict_resolution: {
    description:
      'How a disagreement between sources was settled. Recorded rather than erased, so the next curation pass does not re-litigate it and so a user asking why gets a real answer.',
    type: 'string',
    enum: ['higher_tier_won', 'widened_range', 'regional_override', 'unresolved'],
  },
  container_depth_band: {
    description:
      'How deep a gardener said a container is, as the banded answers the soil depth question offers. It is the answer itself, and the centimetre figure on the container is derived from it, so a correction to the derivation re-derives every row rather than guessing which band produced a stored number. Each unit system has its own five, declared shallowest first, because the boundaries are chosen per system rather than converted; the two runs are not comparable with each other, which is why the whole vocabulary is unordered. The figure each band means lives with the boundaries, in DEPTH_BANDS in @trellis/domain.',
    type: 'string',
    enum: [
      'under-10cm',
      '10cm-20cm',
      '20cm-30cm',
      '30cm-60cm',
      'over-60cm',
      'under-4in',
      '4in-8in',
      '8in-12in',
      '12in-24in',
      'over-24in',
    ],
  },
  container_kind: {
    description:
      "What the plants are growing in, at the only grain a gardener can answer without being taught the vocabulary first. Shared between the crop record's `container_kinds` allow-list and the `containers.kind` column, so a crop cannot declare suitability for something a user cannot own.",
    type: 'string',
    enum: ['container', 'plot'],
  },
  container_length_band: {
    description:
      'How long or how wide a gardener said a bed is, as the banded answers both questions offer. One vocabulary rather than two, because the two questions are asked from the same table: a bed narrower than a metre and a bed shorter than a metre are the same answer about a different side. It is the answer itself, and the centimetre figure on the container is derived from it, so a correction to the derivation re-derives every row rather than guessing which band produced a stored number. Each unit system has its own four, declared shortest first, because the boundaries are whole feet rather than the metric ones converted; the two runs are not comparable with each other, which is why the whole vocabulary is unordered. The figure each band means lives with the boundaries, in LENGTH_BANDS in @trellis/domain.',
    type: 'string',
    enum: [
      'under-1m',
      '1m-2m',
      '2m-4m',
      'over-4m',
      'under-3ft',
      '3ft-6ft',
      '6ft-12ft',
      'over-12ft',
    ],
  },
  container_material: {
    description:
      'What a container is made of, asked once the gardener has said they have a container rather than a plot. Null is a real answer and means nobody has said, which is not a default: the question offers a way to skip it and a skipped answer is recorded as skipped.',
    type: 'string',
    enum: ['terracotta', 'plastic', 'wood', 'fabric', 'metal'],
  },
  container_type: {
    description:
      'What the gardener would call the thing they grow in, asked once they have said which kind it is. A label and nothing more: nothing branches on it, nothing filters on it and no task reads it, so the kind, the depth, the material and the fill still carry every difference. Null means nobody has said, which is not a default. `decisions/0031` says what this rules out.',
    type: 'string',
    enum: ['pot', 'tub', 'tray', 'grow_bag', 'ground', 'raised_bed'],
  },
  correction_blast_radius: {
    description:
      'How far a wrong crop fact reaches. This is what triage sorts on, because one report of a wrong frost tolerance outranks twenty reports of a wrong mature height.',
    type: 'string',
    enum: ['cosmetic', 'single_planting', 'single_space', 'zone_wide', 'all_users'],
  },
  crop_category: {
    description:
      'What the plant is grown for. This is the axis that lets the recommendation balance a first garden, and the axis that keeps fruit and ornamentals a data change rather than a rewrite.',
    type: 'string',
    enum: [
      'vegetable_leaf',
      'vegetable_root',
      'vegetable_fruit',
      'legume',
      'herb',
      'flowering_annual',
      'soft_fruit',
      'tree_fruit',
      'ornamental',
    ],
  },
  crop_correction_status: {
    description:
      'Where a reported data problem has got to. Triage is by blast radius, not by report count.',
    type: 'string',
    enum: ['reported', 'triaged', 'fixed', 'declined'],
  },
  crop_family: {
    description:
      'The practical rotation and pest family, which is the botanical family where the two agree. It drives the cross-crop consistency linter.',
    type: 'string',
    enum: [
      'brassica',
      'solanaceae',
      'fabaceae',
      'apiaceae',
      'asteraceae',
      'amaranthaceae',
      'cucurbit',
      'allium',
      'lamiaceae',
      'poaceae',
      'rosaceae',
      'ericaceae',
      'other',
    ],
  },
  daylength_sensitivity: {
    description:
      "Whether the crop's development is triggered by photoperiod, which is the one case where a frost-anchored calendar is not enough and a latitude rule is needed as well.",
    type: 'string',
    enum: ['day_neutral', 'long_day', 'short_day', 'intermediate'],
  },
  days_to_maturity_basis: {
    description:
      'What `days_to_maturity` is counted from. Seed houses and extension services count from different events for the same crop, so recording the basis is the difference between a usable number and a misleading one.',
    type: 'string',
    enum: ['sowing', 'transplant', 'last_frost', 'bud_break', 'planting_year'],
  },
  diary_entry_kind: {
    description:
      'What a diary entry is about. The diary is written rather than derived, so that correcting a crop record cannot retroactively change what the user was told.',
    type: 'string',
    enum: [
      'task_released',
      'task_completed',
      'task_cancelled',
      'task_expired',
      'stage_change',
      'weather_event',
      'engine_assumption',
      'crop_correction',
      'user_note',
    ],
  },
  difficulty: {
    description:
      'How hard the crop is for someone who has never gardened, on a fixed five-point scale. An integer enumeration rather than a free scale, so a 6 is a bug rather than a harder crop.',
    type: 'integer',
    enum: [1, 2, 3, 4, 5],
  },
  exposure: {
    description:
      'What the growing space is exposed to. This value gates which task families fire at all, so the three exposures share one pipeline rather than forking it.',
    type: 'string',
    enum: ['outdoor', 'greenhouse', 'indoor'],
  },
  flower_sex: {
    description:
      "What a single flower carries. The crop record lists every kind of flower the plant opens, in the order a gardener first sees them, which is why the vocabulary describes one flower rather than the whole plant. A crop that opens one kind lists one value and a crop that opens both lists both. The failure it exists to prevent is a beginner watching a cucurbit's opening flush of male flowers drop and concluding the plant has failed, when nothing is wrong and the female flowers have simply not opened yet.",
    type: 'string',
    enum: ['perfect', 'male', 'female'],
  },
  frost_band: {
    description:
      'How likely frost is, as a band rather than a raw probability. Both frost providers produce a probability and this band is derived from it in exactly one place, so moving from the multi-model fallback to the 50-member ensemble changes a threshold table here. It takes more than that elsewhere: the ensemble reading needs a fetch nobody has written, and changing the table without it grades the four-model reading down and withholds the frost card. decisions/0006.',
    type: 'string',
    enum: ['none', 'watch', 'elevated', 'high'],
  },
  frost_probability_resolution: {
    description:
      'How a frost probability was computed, which is what selects the band threshold table. Recorded on every forecast day so the engine can never compare a quantised share against a threshold meant for a continuous one.',
    type: 'string',
    enum: ['multi_model', 'ensemble', 'observed'],
  },
  frost_tolerance: {
    description:
      'How much frost the plant survives during a growing season. Ordered from most to least tolerant so the consistency linter can compare within a family. This is not winter hardiness: that question lives in the `perennial` group and is a different field with different data.',
    type: 'string',
    enum: ['very_hardy', 'hardy', 'half_hardy', 'tender', 'very_tender'],
  },
  greenhouse_heating: {
    description:
      'What heating the greenhouse has. This is the single most safety-relevant greenhouse field: it decides whether the frost rule applies an offset at all.',
    type: 'string',
    enum: ['none', 'frost_free_heater', 'thermostatic_heater'],
  },
  greenhouse_reading_kind: {
    description:
      'What quantity a greenhouse reading carries. One row per quantity, so a min-max thermometer produces two rows.',
    type: 'string',
    enum: ['air_temp_min', 'air_temp_max', 'air_temp_current', 'relative_humidity'],
  },
  greenhouse_reading_source: {
    description:
      'Who supplied a greenhouse reading. Both doors exist from record one so that adding sensors changes nothing downstream.',
    type: 'string',
    enum: ['user_reported', 'sensor'],
  },
  greenhouse_shading: {
    description:
      'What reduces incoming solar gain, which raises the outdoor temperature at which an excursion becomes likely.',
    type: 'string',
    enum: ['none', 'shade_paint', 'shade_cloth', 'automatic'],
  },
  greenhouse_structure: {
    description:
      'What kind of structure the greenhouse is. User-supplied at space creation, which is deterministic context the vision explicitly permits.',
    type: 'string',
    enum: [
      'freestanding_glass',
      'freestanding_polycarbonate',
      'polytunnel',
      'lean_to',
      'cold_frame',
      'window_greenhouse',
    ],
  },
  greenhouse_thermometer: {
    description:
      'What instrument is in the greenhouse. The interior temperature is the one quantity the app cannot derive from anything, so this field decides whether the engine can ever know it.',
    type: 'string',
    enum: ['none', 'min_max_thermometer', 'digital_hygrometer', 'connected_sensor'],
  },
  greenhouse_ventilation: {
    description:
      'How the greenhouse sheds heat, which decides whether a ventilation task is an instruction to the user or a note that it will happen by itself.',
    type: 'string',
    enum: ['none', 'manual_vents_only', 'automatic_vent_openers', 'powered_fan'],
  },
  grow_light: {
    description:
      'What artificial light the space has, which decides whether a `yes_with_grow_light` crop is viable in it.',
    type: 'string',
    enum: ['none', 'supplemental', 'primary'],
  },
  growing_medium: {
    description:
      "What a container is filled with, which is a different question from what the container is. Shared between the crop record's `medium.media` allow-list and the `containers.growing_medium` column, so a crop cannot declare suitability for a fill a gardener cannot record. The container spec card reads it for the Fill row, and the failure it exists to prevent is a gardener filling a pot with garden soil and losing the crop to compaction.",
    type: 'string',
    enum: ['garden_soil', 'raised_bed_mix', 'soilless_potting_mix'],
  },
  growth_habit: {
    description:
      'Whether a fruiting crop keeps extending from its growing tip or stops at a set size. It is the fact that decides whether side shoots are pinched and how much support the plant needs, and it is the reason pinching cannot be a rule about tomatoes in general. Absent on every crop the distinction does not describe, which is every crop that is not trained.',
    type: 'string',
    enum: ['indeterminate', 'determinate'],
  },
  harvest_method: {
    description:
      'How the crop is taken, which decides whether `harvest` is one task or a repeating one and therefore how the task volume for the crop behaves.',
    type: 'string',
    enum: ['single_cut', 'cut_and_come_again', 'successive_pick', 'lift_whole', 'dig'],
  },
  heat_relief: {
    description:
      'What the gardener can actually do about a run of hot days, per crop. An interrupt with no action is bad news and nothing else, so a curated heat response has to name at least one of these. A closed vocabulary because each value is one written instruction in the task, and an action nothing publishes for this crop must not be offered for it.',
    type: 'string',
    enum: ['shade', 'water_timing', 'harvest_early'],
  },
  heat_stress_response: {
    description:
      'What a run of hot days does to a crop. A closed vocabulary because each value is a different sentence the product says and a different thing the gardener does about it, so a crop that fails a fourth way needs a fourth template rather than the nearest existing one. A crop with no curated heat response carries no `heat` group at all, which is why there is no `none` value here.',
    type: 'string',
    enum: ['bolt', 'flower_drop', 'poor_fruit_set'],
  },
  humidity_band: {
    description:
      'The relative-humidity band a crop wants under cover, as a band rather than a percentage. A percentage is refused deliberately: no reference agrees to that resolution and nobody without a hygrometer can observe it.',
    type: 'string',
    enum: ['dry', 'moderate', 'humid', 'avoid_high'],
  },
  indoor_viable: {
    description:
      'Whether the crop can be grown indoors, and on what terms. This enumeration also closes a real YAML footgun: unquoted `no` parses as boolean false, and a downstream truth test then reads it correctly by accident. Typed as a closed string vocabulary, the parse fails loudly instead.',
    type: 'string',
    enum: ['no', 'yes', 'yes_with_grow_light'],
  },
  late_sowing_habit: {
    description:
      "Whether the crop has a second sowing late in the year, after its curated spring band has shut, and how that sowing is dated. The curated band opens on an offset every extension service publishes and closes on a bound ten of the thirteen conflict notes on that field call the curator's own, so a gardener who set a garden up in August was offered nothing at all. The engine answered that by deriving a late window for every crop alike. This field is where the answer belongs instead, because when a crop may be sown is agronomic advice and a beginner given the wrong one loses their first crop.",
    type: 'string',
    enum: ['counted_back_from_frost', 'overwinters_from_autumn_sowing', 'none', 'not_curated'],
  },
  leaf_tone: {
    description:
      "Which step of the design system's four-step leaf ramp a crop's foliage sits on. The garden draws nine silhouettes rather than one drawing per crop, so colour is the only thing that tells two crops on the same silhouette apart, and this is the half of it that answers for the leaves. The values are the earth palette's own leaf tokens and nothing else: a crop chooses a step of a ramp the design system already publishes, and never a colour of its own. The order is declared, from the lightest tone to the darkest, and the drawing reads it as an order rather than as a set of names. Like `plant_archetype` it is uncited, because no extension source publishes how green a plant is.",
    type: 'string',
    enum: ['leaf1', 'leaf2', 'leaf3', 'leaf4'],
  },
  lifecycle: {
    description:
      'How long the plant lives and therefore what shape its calendar has. This is the field that decides whether a record needs the `perennial` group.',
    type: 'string',
    enum: [
      'annual',
      'biennial',
      'tender_perennial',
      'herbaceous_perennial',
      'woody_perennial',
      'bulb',
    ],
  },
  location_source: {
    description:
      'Where the coordinates came from. Recorded because location must be a first-class editable field rather than implicitly the device, which is both a documented category-wide complaint and the thing that makes testing a North American garden from another continent work.',
    type: 'string',
    enum: ['gps', 'manual'],
  },
  notification_channel: {
    description:
      'Which channel a notification was sent on. Three, and no fourth: two importance levels for the daily digest and one for the frost interrupt. A single digest that fires loudly on a day with nothing to do is muted within a fortnight, and muting it takes the interrupt down with it, so which level is used is decided by whether there is work rather than by how much attention the product wants. Closed because the phone creates one Android channel per value at first launch and the sender names one on every push, so a fourth has to break the compile at both ends.',
    type: 'string',
    enum: ['digest.quiet', 'digest.active', 'frost.interrupt'],
  },
  notification_kind: {
    description:
      'A kind of message the product sends, as a gardener would name it, and the unit the gardener turns on and off. It is one level above `notification_channel`, which is how a message is posted rather than what it is about: the daily message is one kind on two channels, because a quiet day and a busy one are the same message posted at two importance levels. Ordered, because the order declared here is the order the rows are drawn in on the notification settings view. Closed because every kind has to declare its own label and its own default before it can be sent, so a fourth has to break the compile at both ends rather than arriving as a row nobody can answer.',
    type: 'string',
    enum: ['daily_message', 'frost_warning'],
  },
  pinch_style: {
    description:
      'What is taken off when a crop is pinched. The `pinch` stage action says the job happens and this says which job it is, because the two kinds are opposite instructions: one removes a shoot the gardener must learn to recognise and leaves the tip alone, and the other removes the tip itself. A record carrying neither is a crop that is never pinched, which is most of them.',
    type: 'string',
    enum: ['side_shoot', 'growing_tip'],
  },
  plant_archetype: {
    description:
      'Which drawn silhouette stands for this crop in the garden plot. The design system draws eleven shapes at four growth stages rather than one drawing per crop, so a crop names the shape it is drawn as and the fortieth crop costs no drawing at all. It is a fact about how the plant looks from above, which is why it sits beside `crop_family` on the record rather than inside a cited field group: no extension source publishes a silhouette.',
    type: 'string',
    enum: [
      'rosette',
      'root',
      'tuber',
      'fruiting',
      'vine',
      'herb',
      'allium',
      'brassica',
      'flower',
      'tree',
      'micro',
    ],
  },
  planting_source: {
    description:
      'Whether the user started from seed or bought a plant, which decides where on the stage spine the planting begins.',
    type: 'string',
    enum: ['seed', 'seedling'],
  },
  planting_status: {
    description:
      'What state a planting is in. The last two values exist for the perennial work and are unused in v1.',
    type: 'string',
    enum: ['planned', 'active', 'harvested', 'failed', 'removed', 'overwintering', 'dormant'],
  },
  problem_kind: {
    description: 'What kind of thing is going wrong, which decides the shape of the response.',
    type: 'string',
    enum: ['pest', 'disease', 'disorder'],
  },
  problem_severity: {
    description:
      'How much a problem costs if it is left alone, which is how the correction queue triages.',
    type: 'string',
    enum: ['low', 'moderate', 'high'],
  },
  propagation_method: {
    description:
      'How a planting is started. An array field on the crop record: a crop may legitimately support several. Six values exist for the perennial, soft-fruit and tree-fruit work and are unused in v1.',
    type: 'string',
    enum: [
      'direct_sow',
      'sow_indoor_transplant',
      'seedling_purchase',
      'division',
      'cutting',
      'tuber',
      'set',
      'bulb',
      'crown',
      'bare_root',
      'runner',
      'grafted',
    ],
  },
  readiness_mark: {
    description:
      'What the gardener has said about already owning one kind of supply. The have-or-need mark the design system puts on the container spec card, in the vocabulary the engine reads: a specification nobody has confirmed is a document, and the mark is what turns it into a job. Three states, because unknown is not the same as fine. Stored a row at a time in `planting_supply_marks`, keyed on the plant and the supply together.',
    type: 'string',
    enum: ['have_it', 'need_it', 'not_said'],
  },
  region_scope: {
    description:
      'What a regional override is keyed on. Every override list is empty at launch and the shape exists so adding one later touches no record.',
    type: 'string',
    enum: ['country', 'admin1', 'hardiness_zone', 'climate_cell'],
  },
  shade_level: {
    description:
      'How much the space is shaded by things the sun-hours estimate does not already capture, such as a wall, a fence or a tree. The vision asks for it explicitly as user-supplied context.',
    type: 'string',
    enum: ['none', 'light', 'partial', 'heavy'],
  },
  source_tier: {
    description:
      'How authoritative a reference is. Lower is stronger. The reconciliation rule resolves a conflict by tier before anything else.',
    type: 'integer',
    enum: [1, 2, 3],
  },
  space_placement: {
    description:
      'Where the space physically sits. The vision names these directly: balcony, backyard, front yard, greenhouse or indoors, and indoors means a windowsill, a room or a rooftop.',
    type: 'string',
    enum: [
      'balcony',
      'backyard',
      'front_yard',
      'rooftop',
      'patio',
      'windowsill',
      'room',
      'greenhouse_interior',
    ],
  },
  space_purpose: {
    description:
      'What the gardener says a space is for. Nothing in the product asks it now, and the stored answer decides nothing: setting up dropped the question on 7 September 2026, and on 12 September 2026 the Garden tab dropped the last surface that read it to decide anything, so a space written since is left with no purpose at all and no surface in the product calls `set_space_purpose`. The vocabulary is kept because the design system still publishes the rule that a purpose narrows and orders the crop shortlist alongside `crop_category`, and `shortlistFor` still takes one, with both callers passing `trying_it`, which excludes no category. Nothing else could derive it either: a south-facing bed suits food and flowers equally well, and the place says nothing about which one this person wants.',
    type: 'string',
    enum: ['food', 'flowers', 'both', 'trying_it'],
  },
  stage_action: {
    description:
      'What the gardener does during a stage. An array field. This is the vocabulary the generator maps onto task families, so a value with no family is a crop that carries an instruction nothing will ever say.',
    type: 'string',
    enum: [
      'water',
      'feed',
      'thin',
      'pot_on',
      'harden_off',
      'transplant',
      'support',
      'prune',
      'pinch',
      'pollinate',
      'harvest',
      'protect',
      'vent',
      'observe',
      'mulch',
      'divide',
    ],
  },
  stage_entry_condition_kind: {
    description:
      'What causes a planting to move into a stage. Each kind carries its own extra fields.',
    type: 'string',
    enum: [
      'task_completed',
      'user_observation',
      'elapsed_days',
      'date_relative_to_frost',
      'soil_temp_reached',
      'photoperiod_reached',
    ],
  },
  stage_key: {
    description:
      'The growth stage spine. Ordered, because the engine advances a planting along it and the linter checks that stage durations sum consistently with `days_to_maturity`. The last three values exist for the recurring perennial cycle.',
    type: 'string',
    enum: [
      'sown',
      'germinated',
      'seedling',
      'vegetative',
      'flowering',
      'fruiting',
      'harvest',
      'senescence',
      'establishment',
      'dormant',
      'bud_break',
    ],
  },
  status_actor: {
    description:
      'Who caused a status change. A closed vocabulary because an unknown actor is a bug rather than a new kind of actor. This is what makes the difference between a fact and an assumption legible in the diary.',
    type: 'string',
    enum: ['user', 'engine', 'agent', 'curator', 'system'],
  },
  status_reason: {
    description:
      'Why a status changed. Enumerated rather than free text because the cancel rate is a tracked metric with a threshold, and a string reason cannot be counted. The human sentence lives beside it in `reason_detail`, which nothing branches on.',
    type: 'string',
    enum: [
      'user_completed',
      'user_declined',
      'rain_satisfied',
      'hard_freeze_in_window',
      'frost_risk_cleared',
      'precondition_false',
      'window_elapsed_no_response',
      'superseded_by_new_task',
      'crop_record_corrected',
      'agent_vetoed',
      'planting_removed',
      'space_archived',
      'account_purged',
    ],
  },
  succession_habit: {
    description:
      'Whether a crop is sown once a season or sown again and again through its own window. Every record answers it, because "this crop is not sown in succession" is a fact about the plant and not a field somebody forgot to fill in. The failure it exists to prevent is a first season that ends in week six: a gardener sows radish once, lifts it once, and the product has nothing left to say until autumn.',
    type: 'string',
    enum: ['interval', 'single_sowing'],
  },
  sun_requirement: {
    description:
      'How much direct sun the crop needs, as the standard horticultural band. Shared with `greenhouse.targets[].light_requirement` so a crop cannot want one thing outdoors and a different thing under glass.',
    type: 'string',
    enum: ['full_sun', 'partial_sun', 'partial_shade', 'full_shade'],
  },
  supply_kind: {
    description:
      'The kinds of thing a gardener has to get hold of before a coming job can happen. Closed because the acquisition rule switches exhaustively on it: a value with no rule and no template would be a need the product knows about and never states. It is deliberately about supplies and never about where they come from.',
    type: 'string',
    enum: ['seed', 'plant', 'growing_medium', 'support', 'container'],
  },
  support_required: {
    description:
      'What physical support the crop needs, which is also a space-planning input at recommendation time.',
    type: 'string',
    enum: ['none', 'stake', 'cane', 'cage', 'trellis', 'netting', 'wires'],
  },
  task_candidate_status: {
    description:
      'How far a candidate got through the pipeline. Every drop is recorded rather than silently truncated, because silent truncation reads as "we covered everything" when it did not.',
    type: 'string',
    enum: ['proposed', 'rejected', 'validated', 'approved', 'vetoed'],
  },
  task_family: {
    description:
      'The kinds of task the deterministic generator can emit. A closed vocabulary because adding a family must break the compile at every site that has to handle it: the window table, the urgency ladder and the template catalogue all switch exhaustively on this value.',
    type: 'string',
    enum: [
      'sow.indoor',
      'sow.direct',
      'sow.succession',
      'pot_on',
      'harden_off',
      'transplant',
      'graft',
      'water.outdoor',
      'water.indoor',
      'water.greenhouse',
      'frost.protect',
      'heat.protect',
      'thin',
      'support',
      'prune.pinch',
      'pollinate',
      'light.adjust',
      'greenhouse.condition',
      'greenhouse.vent',
      'greenhouse.read',
      'harvest',
      'acquire',
      'observe.confirm',
      'end_of_life',
    ],
  },
  task_status: {
    description: 'The only mutable field on a task. Five values, of which the MVP writes four.',
    type: 'string',
    enum: ['pending', 'released', 'completed', 'cancelled', 'expired'],
  },
  task_window_state: {
    description:
      'Where a task sits relative to its own window at a supplied time. A pure function of the task and a clock, never of the wall clock, because a season that cannot be replayed cannot be tested. Nothing is written when a deadline passes: the state is derived.',
    type: 'string',
    enum: ['scheduled', 'open', 'approaching', 'overdue', 'inactive'],
  },
  temperature_source: {
    description:
      "Where one of a forecast day's two stated temperatures came from. Recorded once for the minimum and once for the maximum, because the two fall back on their own and the minimum is the figure the frost warning turns on, so no later reader can mistake a single-model aggregate reading for the median of the national models. They are different numbers and were measured 6 C apart at Seoul on 14 August 2026.",
    type: 'string',
    enum: ['multi_model_median', 'aggregate', 'reanalysis'],
  },
  temperature_unit: {
    description:
      'Which scale a temperature is shown in. Storage is always Celsius; this decides presentation only. Held apart from unit_system, which governs length, area and volume, because they are independent account settings: mixing feet with Celsius is the normal Canadian reading and one combined setting cannot express it.',
    type: 'string',
    enum: ['celsius', 'fahrenheit'],
  },
  time_period: {
    description:
      'How often the amount of time a gardener stated comes round. It is the third part of a time investment, beside the amount and the unit, and it is what turns thirty minutes into a rate the planner can reason with rather than a quantity with no span under it. Ordered, shortest span first, because the set runs from a day to a year and every surface that offers it draws them in that order.',
    type: 'string',
    enum: ['day', 'week', 'every_two_weeks', 'month', 'year'],
  },
  time_unit: {
    description:
      'The unit an amount of gardening time is stated in. It is one third of what a gardener says about their time investment, the other two being the amount itself and the period it comes round on, and it decides what the number dial counts rather than how long the whole span is. Ordered, shortest first, because the two are one quantity at two scales and every surface that offers both draws them in that order.',
    type: 'string',
    enum: ['minute', 'hour'],
  },
  unit_system: {
    description:
      'Which system a length, an area or a volume is shown in. Storage is always metric; this decides presentation only, which is why no curated record ever carries an imperial number. Temperature is a separate setting, temperature_unit, because the two are chosen independently: a Canadian gardener routinely reads feet and Celsius together.',
    type: 'string',
    enum: ['metric', 'imperial'],
  },
  urgency: {
    description:
      'How much it costs to miss the task. An integer enumeration on a fixed five-point scale, because urgency gates notification and a sixth level would silently escape the notification budget.',
    type: 'integer',
    enum: [1, 2, 3, 4, 5],
  },
  water_need: {
    description:
      'Coarse water demand, used for recommendation and for the container watering cadence. The actual volume is a number in the record and is range-checked, not enumerated, because a magnitude is not a vocabulary.',
    type: 'string',
    enum: ['low', 'moderate', 'high'],
  },
  weather_observation_source: {
    description:
      "Where an observation came from. The user's answer overrides the grid for their own space, which is how the product closes the micro-climate gap without turning the user into a data-entry clerk.",
    type: 'string',
    enum: ['grid', 'user_confirmed'],
  },
  weekly_time_budget: {
    description:
      'How much time the gardener has in a week, as a band. No screen asks it any more: setup and settings both ask the amount, the unit and the period with the same control, which is what a profile has held since 12 September 2026, and nothing downstream reads the band. It stays as the way in for a simulated season run from the command line, and for reading back a band a phone stored before the question changed. The minutes a week it comes to are the only input that governs how many jobs the generator may hand one person in a week, and it never decides what they can grow. Ordered, low to high, because an unanswered question falls to the lowest band.',
    type: 'string',
    enum: ['ten_minutes', 'thirty_minutes', 'one_hour', 'two_hours', 'hour_plus'],
  },
  zone_source: {
    description:
      'Where a hardiness zone came from. Ordered by authority. An official map beats a derived value wherever one exists, because a reanalysis grid cannot see an urban heat island and runs about half a zone cold.',
    type: 'string',
    enum: ['usda_phzm', 'nrcan', 'derived'],
  },
} as const;
