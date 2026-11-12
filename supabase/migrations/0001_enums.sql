-- GENERATED FILE. DO NOT EDIT.
-- Source of truth: data/enums/*.yaml
-- Regenerate with: pnpm generate
-- Adding a value is a change to the source of truth above, not an edit to this
-- file, and a value that has shipped is never removed: the new one is added and
-- the old one is left in place.

-- Who paid for a model call. One column, recorded from the first run, because it is the difference
-- between "this call cost four tenths of a cent" and "this call cost four tenths of a cent and the
-- user paid for it".
CREATE TYPE agent_key_owner AS ENUM (
  'platform',
  'user'
);

-- Which provider created the account. The first provider is sticky and the sign-in screen tells a
-- returning user which one they used, so this is a column from the first user onward rather than a
-- later feature.
CREATE TYPE auth_provider AS ENUM (
  'google',
  'apple'
);

-- The minimum capability contract a purpose needs. The routing key is the tier and never the model,
-- so which model serves a tier is registry data.
CREATE TYPE capability_tier AS ENUM (
  'full',
  'reduced'
);

-- How well supported a field group is. This enumeration has teeth: no task ever cites a `low`
-- field. Watering a `low` crop falls back to the general vegetable band instead. It is the
-- mechanism behind the rule that silence is always safe and invention never is.
CREATE TYPE confidence AS ENUM (
  'high',
  'medium',
  'low'
);

-- How a disagreement between sources was settled. Recorded rather than erased, so the next curation
-- pass does not re-litigate it and so a user asking why gets a real answer.
CREATE TYPE conflict_resolution AS ENUM (
  'higher_tier_won',
  'widened_range',
  'regional_override',
  'unresolved'
);

-- How deep a gardener said a container is, as the banded answers the soil depth question offers. It
-- is the answer itself, and the centimetre figure on the container is derived from it, so a
-- correction to the derivation re-derives every row rather than guessing which band produced a
-- stored number. Each unit system has its own five, declared shallowest first, because the
-- boundaries are chosen per system rather than converted; the two runs are not comparable with each
-- other, which is why the whole vocabulary is unordered. The figure each band means lives with the
-- boundaries, in DEPTH_BANDS in @trellis/domain.
CREATE TYPE container_depth_band AS ENUM (
  'under-10cm',
  '10cm-20cm',
  '20cm-30cm',
  '30cm-60cm',
  'over-60cm',
  'under-4in',
  '4in-8in',
  '8in-12in',
  '12in-24in',
  'over-24in'
);

-- What the plants are growing in, at the only grain a gardener can answer without being taught the
-- vocabulary first. Shared between the crop record's `container_kinds` allow-list and the
-- `containers.kind` column, so a crop cannot declare suitability for something a user cannot own.
CREATE TYPE container_kind AS ENUM (
  'container',
  'plot'
);

-- How long or how wide a gardener said a bed is, as the banded answers both questions offer. One
-- vocabulary rather than two, because the two questions are asked from the same table: a bed
-- narrower than a metre and a bed shorter than a metre are the same answer about a different side.
-- It is the answer itself, and the centimetre figure on the container is derived from it, so a
-- correction to the derivation re-derives every row rather than guessing which band produced a
-- stored number. Each unit system has its own four, declared shortest first, because the boundaries
-- are whole feet rather than the metric ones converted; the two runs are not comparable with each
-- other, which is why the whole vocabulary is unordered. The figure each band means lives with the
-- boundaries, in LENGTH_BANDS in @trellis/domain.
CREATE TYPE container_length_band AS ENUM (
  'under-1m',
  '1m-2m',
  '2m-4m',
  'over-4m',
  'under-3ft',
  '3ft-6ft',
  '6ft-12ft',
  'over-12ft'
);

-- What a container is made of, asked once the gardener has said they have a container rather than a
-- plot. Null is a real answer and means nobody has said, which is not a default: the question
-- offers a way to skip it and a skipped answer is recorded as skipped.
CREATE TYPE container_material AS ENUM (
  'terracotta',
  'plastic',
  'wood',
  'fabric',
  'metal'
);

-- What the gardener would call the thing they grow in, asked once they have said which kind it is.
-- A label and nothing more: nothing branches on it, nothing filters on it and no task reads it, so
-- the kind, the depth, the material and the fill still carry every difference. Null means nobody
-- has said, which is not a default. `decisions/0031` says what this rules out.
CREATE TYPE container_type AS ENUM (
  'pot',
  'tub',
  'tray',
  'grow_bag',
  'ground',
  'raised_bed'
);

-- How far a wrong crop fact reaches. This is what triage sorts on, because one report of a wrong
-- frost tolerance outranks twenty reports of a wrong mature height.
CREATE TYPE correction_blast_radius AS ENUM (
  'cosmetic',
  'single_planting',
  'single_space',
  'zone_wide',
  'all_users'
);

-- What the plant is grown for. This is the axis that lets the recommendation balance a first
-- garden, and the axis that keeps fruit and ornamentals a data change rather than a rewrite.
CREATE TYPE crop_category AS ENUM (
  'vegetable_leaf',
  'vegetable_root',
  'vegetable_fruit',
  'legume',
  'herb',
  'flowering_annual',
  'soft_fruit',
  'tree_fruit',
  'ornamental'
);

-- Where a reported data problem has got to. Triage is by blast radius, not by report count.
CREATE TYPE crop_correction_status AS ENUM (
  'reported',
  'triaged',
  'fixed',
  'declined'
);

-- The practical rotation and pest family, which is the botanical family where the two agree. It
-- drives the cross-crop consistency linter.
CREATE TYPE crop_family AS ENUM (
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
  'other'
);

-- Whether the crop's development is triggered by photoperiod, which is the one case where a
-- frost-anchored calendar is not enough and a latitude rule is needed as well.
CREATE TYPE daylength_sensitivity AS ENUM (
  'day_neutral',
  'long_day',
  'short_day',
  'intermediate'
);

-- What `days_to_maturity` is counted from. Seed houses and extension services count from different
-- events for the same crop, so recording the basis is the difference between a usable number and a
-- misleading one.
CREATE TYPE days_to_maturity_basis AS ENUM (
  'sowing',
  'transplant',
  'last_frost',
  'bud_break',
  'planting_year'
);

-- What a diary entry is about. The diary is written rather than derived, so that correcting a crop
-- record cannot retroactively change what the user was told.
CREATE TYPE diary_entry_kind AS ENUM (
  'task_released',
  'task_completed',
  'task_cancelled',
  'task_expired',
  'stage_change',
  'weather_event',
  'engine_assumption',
  'crop_correction',
  'user_note'
);

-- What the growing space is exposed to. This value gates which task families fire at all, so the
-- three exposures share one pipeline rather than forking it.
CREATE TYPE exposure AS ENUM (
  'outdoor',
  'greenhouse',
  'indoor'
);

-- What a single flower carries. The crop record lists every kind of flower the plant opens, in the
-- order a gardener first sees them, which is why the vocabulary describes one flower rather than
-- the whole plant. A crop that opens one kind lists one value and a crop that opens both lists
-- both. The failure it exists to prevent is a beginner watching a cucurbit's opening flush of male
-- flowers drop and concluding the plant has failed, when nothing is wrong and the female flowers
-- have simply not opened yet.
CREATE TYPE flower_sex AS ENUM (
  'perfect',
  'male',
  'female'
);

-- How a frost probability was computed, which is what selects the band threshold table. Recorded on
-- every forecast day so the engine can never compare a quantised share against a threshold meant
-- for a continuous one.
CREATE TYPE frost_probability_resolution AS ENUM (
  'multi_model',
  'ensemble',
  'observed'
);

-- How much frost the plant survives during a growing season. Ordered from most to least tolerant so
-- the consistency linter can compare within a family. This is not winter hardiness: that question
-- lives in the `perennial` group and is a different field with different data.
CREATE TYPE frost_tolerance AS ENUM (
  'very_hardy',
  'hardy',
  'half_hardy',
  'tender',
  'very_tender'
);

-- What heating the greenhouse has. It decides which calendar the greenhouse keeps: decisions/0042.
CREATE TYPE greenhouse_heating AS ENUM (
  'none',
  'frost_free_heater',
  'thermostatic_heater'
);

-- What quantity a greenhouse reading carries. One row per quantity, so a min-max thermometer
-- produces two rows.
CREATE TYPE greenhouse_reading_kind AS ENUM (
  'air_temp_min',
  'air_temp_max',
  'air_temp_current',
  'relative_humidity'
);

-- Who supplied a greenhouse reading. Both doors exist from record one so that adding sensors
-- changes nothing downstream.
CREATE TYPE greenhouse_reading_source AS ENUM (
  'user_reported',
  'sensor'
);

-- What reduces incoming solar gain, which raises the outdoor temperature at which an excursion
-- becomes likely.
CREATE TYPE greenhouse_shading AS ENUM (
  'none',
  'shade_paint',
  'shade_cloth',
  'automatic'
);

-- What kind of structure the greenhouse is. User-supplied at space creation, which is deterministic
-- context the vision explicitly permits.
CREATE TYPE greenhouse_structure AS ENUM (
  'freestanding_glass',
  'freestanding_polycarbonate',
  'polytunnel',
  'lean_to',
  'cold_frame',
  'window_greenhouse'
);

-- What instrument is in the greenhouse. The interior temperature is the one quantity the app cannot
-- derive from anything, so this field decides whether the engine can ever know it.
CREATE TYPE greenhouse_thermometer AS ENUM (
  'none',
  'min_max_thermometer',
  'digital_hygrometer',
  'connected_sensor'
);

-- How the greenhouse sheds heat, which decides whether a ventilation task is an instruction to the
-- user or a note that it will happen by itself.
CREATE TYPE greenhouse_ventilation AS ENUM (
  'none',
  'manual_vents_only',
  'automatic_vent_openers',
  'powered_fan'
);

-- What artificial light the space has, which decides whether a `yes_with_grow_light` crop is viable
-- in it.
CREATE TYPE grow_light AS ENUM (
  'none',
  'supplemental',
  'primary'
);

-- What a container is filled with, which is a different question from what the container is. Shared
-- between the crop record's `medium.media` allow-list and the `containers.growing_medium` column,
-- so a crop cannot declare suitability for a fill a gardener cannot record. The container spec card
-- reads it for the Fill row, and the failure it exists to prevent is a gardener filling a pot with
-- garden soil and losing the crop to compaction.
CREATE TYPE growing_medium AS ENUM (
  'garden_soil',
  'raised_bed_mix',
  'soilless_potting_mix'
);

-- Whether a fruiting crop keeps extending from its growing tip or stops at a set size. It is the
-- fact that decides whether side shoots are pinched and how much support the plant needs, and it is
-- the reason pinching cannot be a rule about tomatoes in general. Absent on every crop the
-- distinction does not describe, which is every crop that is not trained.
CREATE TYPE growth_habit AS ENUM (
  'indeterminate',
  'determinate'
);

-- How the crop is taken, which decides whether `harvest` is one task or a repeating one and
-- therefore how the task volume for the crop behaves.
CREATE TYPE harvest_method AS ENUM (
  'single_cut',
  'cut_and_come_again',
  'successive_pick',
  'lift_whole',
  'dig'
);

-- What the gardener can actually do about a run of hot days, per crop. An interrupt with no action
-- is bad news and nothing else, so a curated heat response has to name at least one of these. A
-- closed vocabulary because each value is one written instruction in the task, and an action
-- nothing publishes for this crop must not be offered for it.
CREATE TYPE heat_relief AS ENUM (
  'shade',
  'water_timing',
  'harvest_early'
);

-- What a run of hot days does to a crop. A closed vocabulary because each value is a different
-- sentence the product says and a different thing the gardener does about it, so a crop that fails
-- a new way needs a new template rather than the nearest existing one. A crop with no curated heat
-- response carries no `heat` group at all, which is why there is no `none` value here.
CREATE TYPE heat_stress_response AS ENUM (
  'bolt',
  'flower_drop',
  'poor_fruit_set',
  'poor_pod_set'
);

-- The relative-humidity band a crop wants under cover, as a band rather than a percentage. A
-- percentage is refused deliberately: no reference agrees to that resolution and nobody without a
-- hygrometer can observe it.
CREATE TYPE humidity_band AS ENUM (
  'dry',
  'moderate',
  'humid',
  'avoid_high'
);

-- Whether the crop can be grown indoors, and on what terms. This enumeration also closes a real
-- YAML footgun: unquoted `no` parses as boolean false, and a downstream truth test then reads it
-- correctly by accident. Typed as a closed string vocabulary, the parse fails loudly instead.
CREATE TYPE indoor_viable AS ENUM (
  'no',
  'yes',
  'yes_with_grow_light'
);

-- Whether the crop has a second sowing late in the year, after its curated spring band has shut,
-- and how that sowing is dated. The curated band opens on an offset every extension service
-- publishes and closes on a bound ten of the thirteen conflict notes on that field call the
-- curator's own, so a gardener who set a garden up in August was offered nothing at all. The engine
-- answered that by deriving a late window for every crop alike. This field is where the answer
-- belongs instead, because when a crop may be sown is agronomic advice and a beginner given the
-- wrong one loses their first crop.
CREATE TYPE late_sowing_habit AS ENUM (
  'counted_back_from_frost',
  'overwinters_from_autumn_sowing',
  'none',
  'not_curated'
);

-- Which step of the design system's four-step leaf ramp a crop's foliage sits on. The garden draws
-- nine silhouettes rather than one drawing per crop, so colour is the only thing that tells two
-- crops on the same silhouette apart, and this is the half of it that answers for the leaves. The
-- values are the earth palette's own leaf tokens and nothing else: a crop chooses a step of a ramp
-- the design system already publishes, and never a colour of its own. The order is declared, from
-- the lightest tone to the darkest, and the drawing reads it as an order rather than as a set of
-- names. Like `plant_archetype` it is uncited, because no extension source publishes how green a
-- plant is.
CREATE TYPE leaf_tone AS ENUM (
  'leaf1',
  'leaf2',
  'leaf3',
  'leaf4'
);

-- How long the plant lives and therefore what shape its calendar has. This is the field that
-- decides whether a record needs the `perennial` group.
CREATE TYPE lifecycle AS ENUM (
  'annual',
  'biennial',
  'tender_perennial',
  'herbaceous_perennial',
  'woody_perennial',
  'bulb'
);

-- Where the coordinates came from. Recorded because location must be a first-class editable field
-- rather than implicitly the device, which is both a documented category-wide complaint and the
-- thing that makes testing a North American garden from another continent work.
CREATE TYPE location_source AS ENUM (
  'gps',
  'manual'
);

-- Which channel a notification was sent on. Three, and no fourth: two importance levels for the
-- daily digest and one for the frost interrupt. A single digest that fires loudly on a day with
-- nothing to do is muted within a fortnight, and muting it takes the interrupt down with it, so
-- which level is used is decided by whether there is work rather than by how much attention the
-- product wants. Closed because the phone creates one Android channel per value at first launch and
-- the sender names one on every push, so a fourth has to break the compile at both ends.
CREATE TYPE notification_channel AS ENUM (
  'digest.quiet',
  'digest.active',
  'frost.interrupt'
);

-- A kind of message the product sends, as a gardener would name it, and the unit the gardener turns
-- on and off. It is one level above `notification_channel`, which is how a message is posted rather
-- than what it is about: the daily message is one kind on two channels, because a quiet day and a
-- busy one are the same message posted at two importance levels. Ordered, because the order
-- declared here is the order the rows are drawn in on the notification settings view. Closed
-- because every kind has to declare its own label and its own default before it can be sent, so a
-- fourth has to break the compile at both ends rather than arriving as a row nobody can answer.
CREATE TYPE notification_kind AS ENUM (
  'daily_message',
  'frost_warning'
);

-- What is taken off when a crop is pinched. The `pinch` stage action says the job happens and this
-- says which job it is, because the two kinds are opposite instructions: one removes a shoot the
-- gardener must learn to recognise and leaves the tip alone, and the other removes the tip itself.
-- A record carrying neither is a crop that is never pinched, which is most of them.
CREATE TYPE pinch_style AS ENUM (
  'side_shoot',
  'growing_tip'
);

-- Which drawn silhouette stands for this crop in the garden plot. The design system draws eleven
-- shapes at four growth stages rather than one drawing per crop, so a crop names the shape it is
-- drawn as and the fortieth crop costs no drawing at all. It is a fact about how the plant looks
-- from above, which is why it sits beside `crop_family` on the record rather than inside a cited
-- field group: no extension source publishes a silhouette.
CREATE TYPE plant_archetype AS ENUM (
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
  'micro'
);

-- Whether the user started from seed or bought a plant, which decides where on the stage spine the
-- planting begins.
CREATE TYPE planting_source AS ENUM (
  'seed',
  'seedling'
);

-- What state a planting is in. The last two values exist for the perennial work and are unused in
-- v1.
CREATE TYPE planting_status AS ENUM (
  'planned',
  'active',
  'harvested',
  'failed',
  'removed',
  'overwintering',
  'dormant'
);

-- What kind of thing is going wrong, which decides the shape of the response.
CREATE TYPE problem_kind AS ENUM (
  'pest',
  'disease',
  'disorder'
);

-- How much a problem costs if it is left alone, which is how the correction queue triages.
CREATE TYPE problem_severity AS ENUM (
  'low',
  'moderate',
  'high'
);

-- How a planting is started. An array field on the crop record: a crop may legitimately support
-- several. Six values exist for the perennial, soft-fruit and tree-fruit work and are unused in v1.
CREATE TYPE propagation_method AS ENUM (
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
  'grafted'
);

-- What the gardener has said about already owning one kind of supply. The have-or-need mark the
-- design system puts on the container spec card, in the vocabulary the engine reads: a
-- specification nobody has confirmed is a document, and the mark is what turns it into a job. Three
-- states, because unknown is not the same as fine. Stored a row at a time in
-- `planting_supply_marks`, keyed on the plant and the supply together.
CREATE TYPE readiness_mark AS ENUM (
  'have_it',
  'need_it',
  'not_said'
);

-- What a regional override is keyed on. Every override list is empty at launch and the shape exists
-- so adding one later touches no record.
CREATE TYPE region_scope AS ENUM (
  'country',
  'admin1',
  'hardiness_zone',
  'climate_cell'
);

-- What a sensor measures. Each value names its unit, so a stored number never needs a second column
-- to say what it is: metric on disk, converted for the gardener's chosen unit system only when it
-- is shown.
CREATE TYPE sensor_quantity AS ENUM (
  'rain_mm',
  'air_temp_min_c',
  'air_temp_max_c',
  'soil_moisture_pct',
  'soil_temp_c',
  'relative_humidity'
);

-- Which brand or route a sensor's numbers come from. It decides how the engine gets the readings:
-- Ecowitt and Ambient Weather are pulled with the gardener's own keys, and a web push is sent by
-- the gardener's own hub.
CREATE TYPE sensor_source AS ENUM (
  'ecowitt',
  'ambient_weather',
  'web_push'
);

-- How much the space is shaded by things the sun-hours estimate does not already capture, such as a
-- wall, a fence or a tree. The vision asks for it explicitly as user-supplied context.
CREATE TYPE shade_level AS ENUM (
  'none',
  'light',
  'partial',
  'heavy'
);

-- Where the space physically sits. The vision names these directly: balcony, backyard, front yard,
-- greenhouse or indoors, and indoors means a windowsill, a room or a rooftop.
CREATE TYPE space_placement AS ENUM (
  'balcony',
  'backyard',
  'front_yard',
  'rooftop',
  'patio',
  'windowsill',
  'room',
  'greenhouse_interior'
);

-- What the gardener says a space is for. Setting up asks it as food, flowers or both, and records
-- an indoor space as food without asking, because no flower in the catalogue grows indoors. The
-- crop shortlist narrows and orders by it alongside `crop_category`. A space with no stated
-- purpose, which is every space written before the question existed, is read as `trying_it`, which
-- excludes no category. Nothing else could derive it: a south-facing bed suits food and flowers
-- equally well, and the place says nothing about which one this person wants.
CREATE TYPE space_purpose AS ENUM (
  'food',
  'flowers',
  'both',
  'trying_it'
);

-- What the gardener does during a stage. An array field. This is the vocabulary the generator maps
-- onto task families, so a value with no family is a crop that carries an instruction nothing will
-- ever say.
CREATE TYPE stage_action AS ENUM (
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
  'divide'
);

-- What causes a planting to move into a stage. Each kind carries its own extra fields.
CREATE TYPE stage_entry_condition_kind AS ENUM (
  'task_completed',
  'user_observation',
  'elapsed_days',
  'date_relative_to_frost',
  'soil_temp_reached',
  'photoperiod_reached'
);

-- The growth stage spine. Ordered, because the engine advances a planting along it and the linter
-- checks that stage durations sum consistently with `days_to_maturity`. The last three values exist
-- for the recurring perennial cycle.
CREATE TYPE stage_key AS ENUM (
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
  'bud_break'
);

-- Who caused a status change. A closed vocabulary because an unknown actor is a bug rather than a
-- new kind of actor. This is what makes the difference between a fact and an assumption legible in
-- the diary.
CREATE TYPE status_actor AS ENUM (
  'user',
  'engine',
  'agent',
  'curator',
  'system'
);

-- Why a status changed. Enumerated rather than free text because the cancel rate is a tracked
-- metric with a threshold, and a string reason cannot be counted. The human sentence lives beside
-- it in `reason_detail`, which nothing branches on.
CREATE TYPE status_reason AS ENUM (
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
  'space_rested',
  'account_purged'
);

-- Whether a crop is sown once a season or sown again and again through its own window. Every record
-- answers it, because "this crop is not sown in succession" is a fact about the plant and not a
-- field somebody forgot to fill in. The failure it exists to prevent is a first season that ends in
-- week six: a gardener sows radish once, lifts it once, and the product has nothing left to say
-- until autumn.
CREATE TYPE succession_habit AS ENUM (
  'interval',
  'single_sowing'
);

-- How much direct sun the crop needs, as the standard horticultural band. Shared with
-- `greenhouse.targets[].light_requirement` so a crop cannot want one thing outdoors and a different
-- thing under glass.
CREATE TYPE sun_requirement AS ENUM (
  'full_sun',
  'partial_sun',
  'partial_shade',
  'full_shade'
);

-- The kinds of thing a gardener has to get hold of before a coming job can happen. Closed because
-- the acquisition rule switches exhaustively on it: a value with no rule and no template would be a
-- need the product knows about and never states. It is deliberately about supplies and never about
-- where they come from.
CREATE TYPE supply_kind AS ENUM (
  'seed',
  'plant',
  'growing_medium',
  'support',
  'container'
);

-- What physical support the crop needs, which is also a space-planning input at recommendation
-- time.
CREATE TYPE support_required AS ENUM (
  'none',
  'stake',
  'cane',
  'cage',
  'trellis',
  'netting',
  'wires'
);

-- How far a candidate got through the pipeline. Every drop is recorded rather than silently
-- truncated, because silent truncation reads as "we covered everything" when it did not.
CREATE TYPE task_candidate_status AS ENUM (
  'proposed',
  'rejected',
  'validated',
  'approved',
  'vetoed'
);

-- The only mutable field on a task. Five values, of which the MVP writes four.
CREATE TYPE task_status AS ENUM (
  'pending',
  'released',
  'completed',
  'cancelled',
  'expired'
);

-- Where one of a forecast day's two stated temperatures came from. Recorded once for the minimum
-- and once for the maximum, because the two fall back on their own and the minimum is the figure
-- the frost warning turns on, so no later reader can mistake a single-model aggregate reading for
-- the median of the national models. They are different numbers and were measured 6 C apart at
-- Seoul on 14 August 2026.
CREATE TYPE temperature_source AS ENUM (
  'multi_model_median',
  'aggregate',
  'reanalysis'
);

-- Which scale a temperature is shown in. Storage is always Celsius; this decides presentation only.
-- Held apart from unit_system, which governs length, area and volume, because they are independent
-- account settings: mixing feet with Celsius is the normal Canadian reading and one combined
-- setting cannot express it.
CREATE TYPE temperature_unit AS ENUM (
  'celsius',
  'fahrenheit'
);

-- How often the amount of time a gardener stated comes round. It is the third part of a time
-- investment, beside the amount and the unit, and it is what turns thirty minutes into a rate the
-- planner can reason with rather than a quantity with no span under it. Ordered, shortest span
-- first, because the set runs from a day to a year and every surface that offers it draws them in
-- that order.
CREATE TYPE time_period AS ENUM (
  'day',
  'week',
  'every_two_weeks',
  'month',
  'year'
);

-- The unit an amount of gardening time is stated in. It is one third of what a gardener says about
-- their time investment, the other two being the amount itself and the period it comes round on,
-- and it decides what the number dial counts rather than how long the whole span is. Ordered,
-- shortest first, because the two are one quantity at two scales and every surface that offers both
-- draws them in that order.
CREATE TYPE time_unit AS ENUM (
  'minute',
  'hour'
);

-- Which system a length, an area or a volume is shown in. Storage is always metric; this decides
-- presentation only, which is why no curated record ever carries an imperial number. Temperature is
-- a separate setting, temperature_unit, because the two are chosen independently: a Canadian
-- gardener routinely reads feet and Celsius together.
CREATE TYPE unit_system AS ENUM (
  'metric',
  'imperial'
);

-- Coarse water demand, used for recommendation and for the container watering cadence. The actual
-- volume is a number in the record and is range-checked, not enumerated, because a magnitude is not
-- a vocabulary.
CREATE TYPE water_need AS ENUM (
  'low',
  'moderate',
  'high'
);

-- Where an observation came from. The user's answer overrides the grid for their own space, which
-- is how the product closes the micro-climate gap without turning the user into a data-entry clerk.
CREATE TYPE weather_observation_source AS ENUM (
  'grid',
  'user_confirmed'
);

-- How much time the gardener has in a week, as a band. No screen asks it any more: setup and
-- settings both ask the amount, the unit and the period with the same control, which is what a
-- profile has held since 12 September 2026, and nothing downstream reads the band. It stays as the
-- way in for a simulated season run from the command line, and for reading back a band a phone
-- stored before the question changed. The minutes a week it comes to are the only input that
-- governs how many jobs the generator may hand one person in a week, and it never decides what they
-- can grow. Ordered, low to high, because an unanswered question falls to the lowest band.
CREATE TYPE weekly_time_budget AS ENUM (
  'ten_minutes',
  'thirty_minutes',
  'one_hour',
  'two_hours',
  'hour_plus'
);

-- Where a hardiness zone came from. Ordered by authority. An official map beats a derived value
-- wherever one exists, because a reanalysis grid cannot see an urban heat island and runs about
-- half a zone cold.
CREATE TYPE zone_source AS ENUM (
  'usda_phzm',
  'nrcan',
  'derived'
);
