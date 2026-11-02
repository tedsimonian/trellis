-- What the gardener did on the day, and the three columns that keep it.
--
-- `last_watered_on`, `hardening_off_days_done` and `last_hardened_off_on` are
-- the three fields `plantingSchema` states and no column held. Each is an answer
-- the gardener gives standing over the plant, each is folded into the season on
-- the device the moment it is given, and each died with the handset:
-- `packages/db/src/garden-write.ts` said so in as many words, and a read after a real
-- reinstall came back `last_watered_on: [null]` and
-- `hardening_off_days_done: [0]` however much work had been done.
--
-- This is the same gap `planting_supply_marks` closed on 20 August 2026 and
-- `planting_jobs_done` closed on 21 August, in the three fields left behind.
--
-- ---------------------------------------------------------------------------
-- What a lost answer costs.
-- ---------------------------------------------------------------------------
--
-- Watering is the largest family in the product. `waterOutdoorHold` holds the
-- card back while the plant was watered fewer days ago than its own stage's
-- `task_cadence_days`, and `ruleWaterGreenhouse` does the same under glass; both
-- read `last_watered_on` and nothing else. A bush bean walked alone from 15
-- April to 31 August with the record lost was handed a card on the morning after
-- one was answered twenty-six times, on a record asking for water every three
-- days. So a gardener who reinstalls mid-season is asked to water everything on
-- the first morning back, whatever they did yesterday, and the cadence restarts
-- from there.
--
-- The hardening-off run costs more than a morning. It is a graduated fortnight,
-- `hardeningChain` reads the count and the day off the plant, and
-- `plantOutDayFor` dates the move into the ground from what is left of the run.
-- A count that came back zero is a fortnight of daily cards asked for again and
-- a planting-out date up to fourteen days later than the garden is really on,
-- which is a season-shaped loss rather than a noisy morning.
--
-- ---------------------------------------------------------------------------
-- Why columns and not tables.
-- ---------------------------------------------------------------------------
--
-- `planting_supply_marks` and `planting_jobs_done` are tables because a plant
-- carries an answer per supply and per job, and those two sets are open to
-- growth: a column per job would make every new one-time family a migration on
-- the widest table in the schema. None of that is true here. A plant was last
-- watered on one day, and its run has got as far as one day. Each is a single
-- fact about the plant, so each is a column on it, which is the shape
-- `started_at`, `current_stage_key` and `raised_under_cover` already have.
--
-- ---------------------------------------------------------------------------
-- Why the count and the day are one answer.
-- ---------------------------------------------------------------------------
--
-- The count says how far along the plant is and the day says whether today's
-- session has already happened, and `plantingAfterHardeningDay` writes both or
-- neither. Without the day the same day could be confirmed twice and the plant
-- would be credited with conditioning it never got; without the count the run
-- could not resume. So the pair moves together and the check constraint below
-- says so: a run that has begun has a day on it, and a run that has not has
-- neither.
--
-- `plantingSchema` states the two fields independently and this is stricter than
-- it is, deliberately. Nothing in the product writes one without the other, and
-- a row that carried a count nothing could date would let `hardeningChain`
-- answer with no last step and the same day be counted twice, which is the exact
-- failure the day exists to stop. A writer that wants the half pair is doing
-- something the domain's own note argues against, and a loud refusal here is a
-- better answer than a run that silently double counts.
--
-- ---------------------------------------------------------------------------
-- Who may write them.
-- ---------------------------------------------------------------------------
--
-- Nobody directly. `authenticated` already holds SELECT on `plantings` under row
-- level security and gains EXECUTE on two `SECURITY DEFINER` functions, which is
-- the shape every client-writable thing in this schema has. No new grant on any
-- table.

ALTER TABLE plantings
  ADD COLUMN last_watered_on         date,
  ADD COLUMN hardening_off_days_done smallint NOT NULL DEFAULT 0,
  ADD COLUMN last_hardened_off_on    date;

COMMENT ON COLUMN plantings.last_watered_on IS
  'The day this planting was last watered, or null where it never has been. Read by waterOutdoorHold and ruleWaterGreenhouse in @trellis/task-engine, which hold the next card back until the stage cadence has passed.';

COMMENT ON COLUMN plantings.hardening_off_days_done IS
  'How many days of the hardening-off run the gardener has confirmed. Zero is the normal state and means the run has not begun. Read by hardeningChain in @trellis/task-engine, which is what decides the next day offered and the day the plants can go out.';

COMMENT ON COLUMN plantings.last_hardened_off_on IS
  'The day the most recent hardening-off day was confirmed, or null where none has been. Paired with the count beside it, and it is what stops one day being counted twice.';

-- The pair, and the floor under the count. `plantingAfterHardeningDay` writes
-- both fields or neither, so a row carrying one without the other is a write
-- nothing in the product can make.
ALTER TABLE plantings
  ADD CONSTRAINT hardening_run_counts_only_days_it_can_date CHECK (
    hardening_off_days_done >= 0
    AND (hardening_off_days_done = 0) = (last_hardened_off_on IS NULL)
  );

-- ---------------------------------------------------------------------------
-- 1. The day a plant was last watered.
-- ---------------------------------------------------------------------------
--
-- The settled answer travels, never the press, which is the rule every write on
-- this road keeps. The device folds its own append-only answer log into one day
-- and states that day, so a request that timed out and landed anyway costs
-- nothing and a later run carrying the same answer costs nothing either.
--
-- **Forward only, and that is where this parts from `set_job_done`.** A stake
-- going in is one act and the first answer is the true one. Watering happens
-- again: the field answers "how long has it been", so a later watering is a new
-- answer to that question and replaces the old one. An answer given late about a
-- day already passed cannot pull the record backwards and hand the gardener a
-- card they have already dealt with. `withWatering` in `@trellis/domain` holds
-- exactly this rule on the device, and a log replayed in any order lands on one
-- day on both sides because of it.
--
-- A repeat is answered by saying nothing rather than by refusing, which is what
-- makes a phone that was out of signal safe to retry. Ownership is checked
-- first, so a request naming somebody else's plant is still refused in the same
-- words one naming nothing gets; `SECURITY DEFINER` bypasses row level security,
-- so that check is made by hand and `search_path` is pinned.
--
-- The future guard is a calendar day with one day of slack rather than `now()`,
-- for the reason `set_planting_sown` gives: a garden's own today is a day ahead
-- of `now()` for every garden east of UTC.
--
-- Nothing here reads `plantings.status`, and neither does `set_supply_mark` or
-- `set_job_done`. The device is what decides whether an answer counts, and it
-- has already decided by the time the settled value travels.

CREATE FUNCTION set_planting_watered(p_planting uuid, p_on date) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_planting_watered needs a signed-in caller';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'a plant was watered on a day, and this names none';
  END IF;
  IF p_on > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'a plant cannot have been watered after today';
  END IF;

  SELECT p.id INTO v_owned
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  UPDATE plantings
     SET last_watered_on = p_on
   WHERE id = v_owned
     AND (last_watered_on IS NULL OR p_on > last_watered_on);
END;
$$;

REVOKE ALL ON FUNCTION set_planting_watered(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_planting_watered(uuid, date) TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. How far the hardening-off run has got.
-- ---------------------------------------------------------------------------
--
-- The count that stands rather than a day to add on, which is the one thing that
-- tells this apart from every other write on this road. A day-at-a-time
-- increment would be a press travelling, and it would go wrong exactly where a
-- phone in a garden goes wrong: two days answered with no signal and one send
-- that lands leaves the account one day behind for the rest of the run, with
-- nothing able to notice. The device folds the whole answer log, so it knows the
-- settled pair and states it; that is the same reading `set_planting_quantity`
-- takes of a group the gardener recounted.
--
-- **Forward only, on the count.** The count and the day move together on the
-- device, so the count is the whole guard: a handset that is behind cannot pull
-- a run backwards, and a replayed answer for a day already counted writes
-- nothing. A run cannot be un-begun either, which is why zero is refused rather
-- than written: a caller with nothing to say makes no call, the same refusal
-- `set_space_purpose` and `set_planting_raised_under_cover` make.

CREATE FUNCTION set_hardening_progress(
  p_planting uuid,
  p_days smallint,
  p_on date
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_hardening_progress needs a signed-in caller';
  END IF;
  IF p_days IS NULL OR p_on IS NULL THEN
    RAISE EXCEPTION 'a day of the run was done on a day, and this names none';
  END IF;
  IF p_days < 1 THEN
    RAISE EXCEPTION 'a run that has not begun says nothing, and nothing un-begins one';
  END IF;
  IF p_on > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'a day of the run cannot have been done after today';
  END IF;

  SELECT p.id INTO v_owned
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  UPDATE plantings
     SET hardening_off_days_done = p_days,
         last_hardened_off_on    = p_on
   WHERE id = v_owned
     AND p_days > hardening_off_days_done;
END;
$$;

REVOKE ALL ON FUNCTION set_hardening_progress(uuid, smallint, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_hardening_progress(uuid, smallint, date) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. The two writes that create a planting.
-- ---------------------------------------------------------------------------
--
-- A garden the phone builds at setting up states neither answer, and both
-- defaults say exactly that. A garden written from anywhere else can state both,
-- and has to: `data/fixtures/minneapolis-app-seed.yaml` describes a bed in the
-- middle of August whose plants were watered three days ago, and
-- `minneapolis-bought-plants.yaml` describes two trays six and three days into
-- their hardening-off runs. A write that dropped those would be the database
-- losing part of the garden it was handed, which is exactly what the engine's
-- own round trip is there to refuse.
--
-- The claim is no larger than the ones these two functions already take. Both
-- carry `status`, `started_at`, `current_stage_key` and `stage_entered_at`, so a
-- caller can already describe a plant that has been in the ground for months;
-- describing when it was last watered says less than that.
--
-- `add_space` and `add_planting` name every column in a `jsonb_to_record` list,
-- so a key they do not name is ignored rather than written, and both therefore
-- have to be replaced to carry a new one. `create_garden` calls `add_space` and
-- is untouched. Both signatures and both return types are unchanged, so
-- `CREATE OR REPLACE` is enough and nothing is dropped.
--
-- The count is coalesced because the column is NOT NULL and a document that says
-- nothing about a run means the run has not begun. The two dates are not: null
-- is the answer there, and it is the answer the check constraint pairs with a
-- count of zero.

CREATE OR REPLACE FUNCTION add_space(p_space jsonb) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller       uuid := current_profile_id();
  v_location     uuid;
  v_space        uuid;
  v_greenhouse   jsonb    := p_space -> 'greenhouse';
  v_has_glass    boolean  := v_greenhouse IS NOT NULL AND v_greenhouse <> 'null'::jsonb;
  v_under_glass  boolean  := (p_space -> 'space' ->> 'exposure') = 'greenhouse';
  v_item         jsonb;
  v_container    uuid;
  -- The identity Postgres gave each container, under the name the document
  -- calls it by. Never stored: it exists so a planting can name its container
  -- inside one document, before either of them has a database identity at all,
  -- and it is handed back at the end so the caller can name the same rows again.
  v_containers   jsonb := '{}'::jsonb;
  -- The same, for the plantings. Handed back so a count can be changed on one
  -- afterwards; see `0022_changing_a_bed_and_its_plants.sql`.
  v_plantings    jsonb := '{}'::jsonb;
  v_planting     uuid;
  v_crop         uuid;
  v_crop_version integer;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'add_space needs a signed-in caller';
  END IF;

  -- The place, and the caller's ownership of it, in one predicate. An archived
  -- place is not a thing: `locations` carries no `archived_at`, because where a
  -- garden is is an account fact and a gardener does not retire their own town.
  SELECT id INTO v_location
    FROM locations
   WHERE id = (p_space ->> 'location_id')::uuid
     AND profile_id = v_caller;
  IF v_location IS NULL THEN
    RAISE EXCEPTION 'this gardener has no place with that identifier';
  END IF;

  INSERT INTO garden_spaces (
    profile_id, name, exposure, placement, purpose, location_id,
    aspect_degrees, sun_hours_estimate, shade_level, grow_light
  )
  SELECT
    v_caller, s.name, s.exposure, s.placement, s.purpose, v_location,
    s.aspect_degrees, s.sun_hours_estimate, s.shade_level, s.grow_light
  FROM jsonb_to_record(p_space -> 'space') AS s(
    name               text,
    exposure           exposure,
    placement          space_placement,
    purpose            space_purpose,
    aspect_degrees     smallint,
    sun_hours_estimate real,
    shade_level        shade_level,
    grow_light         grow_light
  )
  RETURNING id INTO v_space;

  -- A greenhouse space carries a profile and only a greenhouse space may, which
  -- is what the domain schema says and what the engine refuses to assemble a
  -- space without: with no profile nothing can tell whether a frost offset
  -- applies, and guessing is the failure that kills plants.
  IF v_has_glass <> coalesce(v_under_glass, false) THEN
    RAISE EXCEPTION 'a greenhouse carries a greenhouse profile, and nothing else may';
  END IF;

  IF v_has_glass THEN
    INSERT INTO greenhouse_profiles (
      garden_space_id, structure, heating, heater_set_point_c, ventilation,
      shading, thermometer, glazing_layers, floor_area_m2
    )
    SELECT
      v_space, g.structure, g.heating, g.heater_set_point_c, g.ventilation,
      g.shading, g.thermometer, g.glazing_layers, g.floor_area_m2
    FROM jsonb_to_record(v_greenhouse) AS g(
      structure          greenhouse_structure,
      heating            greenhouse_heating,
      heater_set_point_c real,
      ventilation        greenhouse_ventilation,
      shading            greenhouse_shading,
      thermometer        greenhouse_thermometer,
      glazing_layers     smallint,
      floor_area_m2      real
    );
  END IF;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(coalesce(p_space -> 'containers', '[]'::jsonb))
  LOOP
    IF coalesce(v_item ->> 'key', '') = '' THEN
      RAISE EXCEPTION 'every container needs the name its plantings call it by';
    END IF;
    INSERT INTO containers (
      garden_space_id, kind, label, depth_cm, volume_l, growing_medium, quantity
    )
    SELECT v_space, c.kind, c.label, c.depth_cm, c.volume_l, c.growing_medium, c.quantity
    FROM jsonb_to_record(v_item) AS c(
      kind           container_kind,
      label          text,
      depth_cm       real,
      volume_l       real,
      growing_medium growing_medium,
      quantity       smallint
    )
    RETURNING id INTO v_container;
    v_containers := v_containers || jsonb_build_object(v_item ->> 'key', v_container);
  END LOOP;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(coalesce(p_space -> 'plantings', '[]'::jsonb))
  LOOP
    v_container := (v_containers ->> (v_item ->> 'container_key'))::uuid;
    IF v_container IS NULL THEN
      RAISE EXCEPTION 'a planting names container %, which this space does not declare',
        coalesce(v_item ->> 'container_key', 'nothing');
    END IF;

    -- The crop is resolved here rather than sent, because which row a slug means
    -- and which version of it this project has published are both facts about
    -- the project being written to. A phone that sent them would be sending back
    -- what it read from somewhere else.
    SELECT id, published_version INTO v_crop, v_crop_version
      FROM crops WHERE slug = v_item ->> 'crop_slug';
    IF v_crop IS NULL THEN
      RAISE EXCEPTION 'this project has not published %, so nothing can be planted from it',
        coalesce(v_item ->> 'crop_slug', 'that crop');
    END IF;

    INSERT INTO plantings (
      garden_space_id, container_id, crop_id, crop_version, cultivar, quantity,
      propagation_method, source, started_at, current_stage_key,
      stage_entered_at, planting_year_index, status, raised_under_cover,
      last_watered_on, hardening_off_days_done, last_hardened_off_on
    )
    SELECT
      v_space, v_container, v_crop, v_crop_version, p.cultivar, p.quantity,
      p.propagation_method, p.source, p.started_at, p.current_stage_key,
      p.stage_entered_at, p.planting_year_index, p.status, p.raised_under_cover,
      p.last_watered_on, coalesce(p.hardening_off_days_done, 0), p.last_hardened_off_on
    FROM jsonb_to_record(v_item) AS p(
      cultivar            text,
      quantity            smallint,
      propagation_method  propagation_method,
      source              planting_source,
      started_at          timestamptz,
      current_stage_key   stage_key,
      stage_entered_at    timestamptz,
      planting_year_index smallint,
      status                  planting_status,
      raised_under_cover      boolean,
      last_watered_on         date,
      hardening_off_days_done smallint,
      last_hardened_off_on    date
    )
    RETURNING id INTO v_planting;

    IF coalesce(v_item ->> 'key', '') <> '' THEN
      v_plantings := v_plantings || jsonb_build_object(v_item ->> 'key', v_planting);
    END IF;
  END LOOP;

  -- The place is handed back although the caller supplied it, so that both
  -- writes answer with one shape and the ledger on the device records the same
  -- document whichever of them wrote the space.
  RETURN jsonb_build_object(
    'space', v_space, 'location', v_location,
    'containers', v_containers, 'plantings', v_plantings);
END;
$$;

REVOKE ALL ON FUNCTION add_space(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION add_space(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION add_planting(p_planting jsonb) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller       uuid := current_profile_id();
  v_space        uuid;
  v_container    uuid;
  v_crop         uuid;
  v_crop_version integer;
  v_planting     uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'add_planting needs a signed-in caller';
  END IF;

  -- The space, and the caller's ownership of it, in one predicate. An archived
  -- space is not one a plant can go into: it is a place the gardener has put
  -- behind them, and planting into it would put work back on a plan they
  -- stopped keeping.
  SELECT id INTO v_space
    FROM garden_spaces
   WHERE id = (p_planting ->> 'garden_space_id')::uuid
     AND profile_id = v_caller
     AND archived_at IS NULL;
  IF v_space IS NULL THEN
    RAISE EXCEPTION 'this gardener has no space with that identifier';
  END IF;

  SELECT id INTO v_container
    FROM containers
   WHERE id = (p_planting ->> 'container_id')::uuid
     AND garden_space_id = v_space;
  IF v_container IS NULL THEN
    RAISE EXCEPTION 'that space holds no container with that identifier';
  END IF;

  -- The crop is resolved here rather than sent, for the reason `create_garden`
  -- resolves it: which row a slug means and which version of it this project
  -- has published are both facts about the project being written to.
  SELECT id, published_version INTO v_crop, v_crop_version
    FROM crops WHERE slug = p_planting ->> 'crop_slug';
  IF v_crop IS NULL THEN
    RAISE EXCEPTION 'this project has not published %, so nothing can be planted from it',
      coalesce(p_planting ->> 'crop_slug', 'that crop');
  END IF;

  INSERT INTO plantings (
    garden_space_id, container_id, crop_id, crop_version, cultivar, quantity,
    propagation_method, source, started_at, current_stage_key,
    stage_entered_at, planting_year_index, status, raised_under_cover,
    last_watered_on, hardening_off_days_done, last_hardened_off_on
  )
  SELECT
    v_space, v_container, v_crop, v_crop_version, p.cultivar, p.quantity,
    p.propagation_method, p.source, p.started_at, p.current_stage_key,
    p.stage_entered_at, p.planting_year_index, p.status, p.raised_under_cover,
    p.last_watered_on, coalesce(p.hardening_off_days_done, 0), p.last_hardened_off_on
  FROM jsonb_to_record(p_planting) AS p(
    cultivar            text,
    quantity            smallint,
    propagation_method  propagation_method,
    source              planting_source,
    started_at          timestamptz,
    current_stage_key   stage_key,
    stage_entered_at    timestamptz,
    planting_year_index smallint,
    status                  planting_status,
    raised_under_cover      boolean,
    last_watered_on         date,
    hardening_off_days_done smallint,
    last_hardened_off_on    date
  )
  RETURNING id INTO v_planting;

  RETURN v_planting;
END;
$$;

REVOKE ALL ON FUNCTION add_planting(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION add_planting(jsonb) TO authenticated;

-- ---------------------------------------------------------------------------
-- What is deliberately absent.
-- ---------------------------------------------------------------------------
--
-- No backfill. Nothing in the database has ever recorded either answer for a
-- planting written before today, so any value put here now would be invented.
-- Null and zero say the true thing, which is that nobody told us.
--
-- No index. All three columns are read as part of the planting they sit on,
-- never searched across, which is the same reading `started_at` gets.
