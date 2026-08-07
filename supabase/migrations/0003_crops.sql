-- The curated crop corpus, as Postgres sees it.
--
-- The source of truth is one YAML file per crop at data/crops/<slug>.yaml.
-- This is a validated copy, seeded from those files, and it exists so the
-- engine can join rather than because it is authoritative. Every change to a
-- record is a reviewable diff in git, citations travel in the same file as the
-- value they support, and history is free, which is what crop_revisions needs
-- so the diary can explain what the user was told at the time.
--
-- Every column below whose name appears in the enum catalogue uses a generated
-- Postgres type. That is the third of the four artefacts, and it is what makes
-- "nothing can drift" true rather than aspirational.

CREATE TABLE crops (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                        text UNIQUE NOT NULL,
  published_version           integer NOT NULL,
  common_name                 text NOT NULL,
  scientific_name             text NOT NULL,
  -- Validated against GBIF rather than against a local list. Re-enumerating a
  -- taxonomy that GBIF already maintains would be rebuilding something upstream
  -- already computed correctly.
  gbif_usage_key              integer,
  crop_family                 crop_family NOT NULL,
  crop_category               crop_category NOT NULL,
  lifecycle                   lifecycle NOT NULL,
  difficulty                  smallint NOT NULL CHECK (difficulty BETWEEN 1 AND 5),

  sun_requirement             sun_requirement NOT NULL,
  sun_hours_min               real NOT NULL,
  frost_tolerance             frost_tolerance NOT NULL,
  container_suitable          boolean NOT NULL,
  container_depth_min_cm      real,
  container_kinds             container_kind[] NOT NULL DEFAULT '{}',
  indoor_viable               indoor_viable NOT NULL,
  daylength_sensitivity       daylength_sensitivity NOT NULL,
  support_required            support_required NOT NULL,
  suitability_confidence      confidence NOT NULL,

  propagation_methods         propagation_method[] NOT NULL,
  -- Never "sow in March". Always an offset from a local frost date, so one
  -- record serves every temperate region and adding a country costs no crop
  -- data work at all.
  sow_outdoor_weeks_rel_last_frost_min  real,
  sow_outdoor_weeks_rel_last_frost_max  real,
  sow_indoor_weeks_before_last_frost_min real,
  sow_indoor_weeks_before_last_frost_max real,
  soil_temp_germination_min_c real,
  soil_temp_germination_optimal_c real,
  sow_depth_mm_min            real,
  sow_depth_mm_max            real,
  germination_days_min        real,
  germination_days_max        real,
  hardening_off_days_min      real,
  hardening_off_days_max      real,
  days_to_maturity_min        real,
  days_to_maturity_max        real,
  days_to_maturity_basis      days_to_maturity_basis NOT NULL,
  sowing_confidence           confidence NOT NULL,

  water_need                  water_need NOT NULL,
  water_mm_per_week           real,
  water_l_per_plant_per_watering real,
  water_confidence            confidence NOT NULL,

  harvest_method              harvest_method NOT NULL,
  harvest_window_days_min     real,
  harvest_window_days_max     real,
  harvest_confidence          confidence NOT NULL,

  -- The whole validated record, so a field group nothing joins on is still
  -- reachable and so a revision can be reconstructed exactly.
  document                    jsonb NOT NULL,
  last_reviewed               date NOT NULL,
  seeded_at                   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE crop_stages (
  crop_id                  uuid NOT NULL REFERENCES crops(id) ON DELETE CASCADE,
  ordinal                  smallint NOT NULL,
  stage_key                stage_key NOT NULL,
  duration_days_min        real,
  duration_days_max        real,
  water_mm_per_week        real,
  frost_tolerance_at_stage frost_tolerance NOT NULL,
  -- How task volume gets controlled by data rather than by a model's mood.
  task_cadence_days        real,
  actions                  stage_action[] NOT NULL DEFAULT '{}',
  -- The two columns that let a perennial cycle. An annual sets recurring false
  -- and year_index 1 on every stage and behaves exactly as it does today.
  recurring                boolean NOT NULL DEFAULT false,
  year_index               smallint,
  PRIMARY KEY (crop_id, ordinal)
);

CREATE TABLE crop_greenhouse_targets (
  crop_id                    uuid NOT NULL REFERENCES crops(id) ON DELETE CASCADE,
  stage_key                  stage_key NOT NULL,
  air_temp_day_min_c         real NOT NULL,
  air_temp_day_max_c         real NOT NULL,
  air_temp_night_min_c       real NOT NULL,
  air_temp_night_max_c       real NOT NULL,
  -- Below this, this crop at this stage suffers. The number a condition task
  -- states, and one of the reasons every greenhouse template is safety
  -- critical: a temperature is a number from this row, never a sentence from a
  -- model, because no provider's schema layer can constrain a number.
  damage_temp_min_c          real NOT NULL,
  humidity_band              humidity_band NOT NULL,
  light_requirement          sun_requirement NOT NULL,
  daily_light_hours_min      real NOT NULL,
  ventilation_trigger_temp_c real NOT NULL,
  confidence                 confidence NOT NULL,
  PRIMARY KEY (crop_id, stage_key),
  CONSTRAINT day_band_ordered CHECK (air_temp_day_min_c <= air_temp_day_max_c),
  CONSTRAINT night_band_ordered CHECK (air_temp_night_min_c <= air_temp_night_max_c),
  CONSTRAINT damage_below_night_band CHECK (damage_temp_min_c <= air_temp_night_min_c)
);

CREATE TABLE crop_problems (
  id                   bigserial PRIMARY KEY,
  crop_id              uuid NOT NULL REFERENCES crops(id) ON DELETE CASCADE,
  kind                 problem_kind NOT NULL,
  name                 text NOT NULL,
  -- EPPO owns that vocabulary and Trellis references it, the same way it
  -- references GBIF for taxonomy.
  eppo_code            text,
  -- Sentences describing what the user sees in their own garden. Deliberately
  -- not a closed vocabulary: a symptom taxonomy would be either uselessly
  -- coarse or one nobody will maintain.
  symptoms             text[] NOT NULL,
  stages_affected      stage_key[] NOT NULL DEFAULT '{}',
  conditions_that_favour_it text,
  response_template_id text,
  severity             problem_severity NOT NULL
);

-- Provenance. Three independent references per field group, at least one tier 1.
-- A locator, never a quotation: facts are not copyrightable and expression is,
-- so the record stores the number and where it came from and never the sentence.
CREATE TABLE crop_sources (
  id          bigserial PRIMARY KEY,
  crop_id     uuid NOT NULL REFERENCES crops(id) ON DELETE CASCADE,
  field_group text NOT NULL,
  tier        smallint NOT NULL CHECK (tier BETWEEN 1 AND 3),
  publisher   text NOT NULL,
  title       text NOT NULL,
  url         text NOT NULL,
  read_on     date NOT NULL,
  curator     text NOT NULL,
  locator     text NOT NULL
);

-- Conflicts are recorded rather than erased, so the next curation pass does not
-- re-litigate them and so a user asking why gets a real answer.
CREATE TABLE crop_conflicts (
  id          bigserial PRIMARY KEY,
  crop_id     uuid NOT NULL REFERENCES crops(id) ON DELETE CASCADE,
  field_group text NOT NULL,
  field       text NOT NULL,
  resolution  conflict_resolution NOT NULL,
  note        text NOT NULL
);

-- Append-only. Every task and diary entry pins the crop_version it was built
-- from, so the reference resolves forever and correcting a record cannot
-- retroactively change what the user was told.
CREATE TABLE crop_revisions (
  crop_id      uuid NOT NULL REFERENCES crops(id) ON DELETE CASCADE,
  version      integer NOT NULL,
  document     jsonb NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (crop_id, version)
);

-- The audit trail for the vocabulary itself, which is the same discipline
-- crop_revisions applies to the values. Adding an enum value is cheap;
-- removing one is not supported at all and needs the type rebuilt and every
-- dependent column rewritten. The asymmetry is real, so err toward not adding.
CREATE TABLE enum_extensions (
  id          bigserial PRIMARY KEY,
  enum_name   text NOT NULL,
  added_value text NOT NULL,
  rationale   text NOT NULL,
  -- At least one tier 1 source showing a real crop needs it. A value nobody can
  -- cite is a value nobody needs.
  sources     jsonb NOT NULL,
  -- Which existing value was considered and why it does not cover this case.
  -- Most proposals die here, which is the point.
  considered_instead text,
  proposed_by text NOT NULL,
  approved_at timestamptz,
  migration_id text,
  UNIQUE (enum_name, added_value)
);

CREATE TABLE plantings (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garden_space_id     uuid NOT NULL REFERENCES garden_spaces(id) ON DELETE CASCADE,
  container_id        uuid NOT NULL REFERENCES containers(id),
  crop_id             uuid NOT NULL REFERENCES crops(id),
  crop_version        integer NOT NULL,
  cultivar            text,
  quantity            smallint NOT NULL CHECK (quantity > 0),
  propagation_method  propagation_method NOT NULL,
  source              planting_source NOT NULL,
  started_at          timestamptz,
  current_stage_key   stage_key NOT NULL,
  stage_entered_at    timestamptz NOT NULL,
  -- Starts at 1 and increments each time a planting completes a dormancy, which
  -- is how the engine will know a raspberry is in its fruiting year rather than
  -- its cane-growing year. Always 1 for everything in v1.
  planting_year_index smallint NOT NULL DEFAULT 1,
  status              planting_status NOT NULL DEFAULT 'active',
  outcome_note        text
);

CREATE TABLE planting_stage_events (
  id           bigserial PRIMARY KEY,
  planting_id  uuid NOT NULL REFERENCES plantings(id) ON DELETE CASCADE,
  from_stage   stage_key,
  to_stage     stage_key NOT NULL,
  actor        status_actor NOT NULL,
  -- When the change happened, which is not when we heard about it.
  effective_at timestamptz NOT NULL,
  occurred_at  timestamptz NOT NULL DEFAULT now(),
  evidence     text
);

CREATE TABLE crop_corrections (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id   uuid REFERENCES profiles(id) ON DELETE SET NULL,
  crop_id      uuid NOT NULL REFERENCES crops(id),
  field_group  text NOT NULL,
  task_id      uuid,
  note         text NOT NULL,
  -- Triage is by blast radius and not by report count. One report of a wrong
  -- frost tolerance outranks twenty of a wrong mature height.
  blast_radius correction_blast_radius,
  status       crop_correction_status NOT NULL DEFAULT 'reported',
  created_at   timestamptz NOT NULL DEFAULT now()
);
