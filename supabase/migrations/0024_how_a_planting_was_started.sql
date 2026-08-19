-- Where a seed was sown, which nothing on a planting could say.
--
-- `isUnderCover` in `packages/task-engine/src/generate.ts` decides whether a
-- planting is standing in a tray or in the bed, and three weather rules turn on
-- it: rain does not land on a plant indoors, a heat run is not the week that
-- plant is having, and a frost does not reach it. Until now it could only ask
-- the crop record, through `sowing.propagation_methods`. That settles a crop
-- with one route and says nothing about a crop with two, so basil, broccoli,
-- cabbage and cauliflower sown under cover were read as standing outdoors and
-- could be told to cover themselves against a frost they were never in.
--
-- `plantings.propagation_method` is not that answer and was never written as
-- one. `@trellis/db/garden` derives it from the crop record when a planting is
-- written, its own comment says so, and nothing reads it. Changing what it
-- means would rewrite the reading of every row already in the table, which is
-- the one thing this must not do.
--
-- ---------------------------------------------------------------------------
-- Why the column is nullable, and why that is the whole point.
-- ---------------------------------------------------------------------------
--
-- Null is a genuine third answer: nobody has said. It is what every planting
-- written before this file carries, and `isUnderCover` falls back to the crop
-- record for one, so an old row keeps exactly the reading it has today. A
-- default would have taken that away, since a value nobody chose is
-- indistinguishable from an answer once it is in the column.
--
-- The two flows that create a planting fill it in where they know, which is
-- every crop the record settles and every bought plant. A crop that can be
-- started either way is left null at creation and answered when the gardener
-- presses Done on one of the two sowing jobs the product offers them, which is
-- the only moment anything honestly knows.
--
-- ---------------------------------------------------------------------------
-- What moves here.
-- ---------------------------------------------------------------------------
--
-- The column, then the two functions that write a planting, then the function
-- that changes the answer afterwards.
--
-- `add_space` and `add_planting` name every column in a `jsonb_to_record` list,
-- so a key they do not name is ignored rather than written; both therefore have
-- to be replaced to carry a new one. `create_garden` calls `add_space` and is
-- untouched. Both signatures and both return types are unchanged, so
-- `CREATE OR REPLACE` is enough and nothing is dropped.

ALTER TABLE plantings
  ADD COLUMN raised_under_cover boolean;

COMMENT ON COLUMN plantings.raised_under_cover IS
  'True where this planting was raised under cover, false where the seed was sown where it grows, null where nobody has said. Read by isUnderCover in the task engine.';

-- ---------------------------------------------------------------------------
-- 1. The two writes that create a planting.
-- ---------------------------------------------------------------------------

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
      stage_entered_at, planting_year_index, status, raised_under_cover
    )
    SELECT
      v_space, v_container, v_crop, v_crop_version, p.cultivar, p.quantity,
      p.propagation_method, p.source, p.started_at, p.current_stage_key,
      p.stage_entered_at, p.planting_year_index, p.status, p.raised_under_cover
    FROM jsonb_to_record(v_item) AS p(
      cultivar            text,
      quantity            smallint,
      propagation_method  propagation_method,
      source              planting_source,
      started_at          timestamptz,
      current_stage_key   stage_key,
      stage_entered_at    timestamptz,
      planting_year_index smallint,
      status              planting_status,
      raised_under_cover  boolean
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
    stage_entered_at, planting_year_index, status, raised_under_cover
  )
  SELECT
    v_space, v_container, v_crop, v_crop_version, p.cultivar, p.quantity,
    p.propagation_method, p.source, p.started_at, p.current_stage_key,
    p.stage_entered_at, p.planting_year_index, p.status, p.raised_under_cover
  FROM jsonb_to_record(p_planting) AS p(
    cultivar            text,
    quantity            smallint,
    propagation_method  propagation_method,
    source              planting_source,
    started_at          timestamptz,
    current_stage_key   stage_key,
    stage_entered_at    timestamptz,
    planting_year_index smallint,
    status              planting_status,
    raised_under_cover  boolean
  )
  RETURNING id INTO v_planting;

  RETURN v_planting;
END;
$$;

REVOKE ALL ON FUNCTION add_planting(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION add_planting(jsonb) TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. The answer a sowing job gives, afterwards.
-- ---------------------------------------------------------------------------
--
-- A planting of a crop that can be started either way is created knowing
-- nothing, and learns the answer when the gardener presses Done on the sowing
-- job they actually did. That happens on the day, long after the row was
-- written, so it is a change to a row that is already there and takes the shape
-- `set_space_purpose` and `set_planting_quantity` already take: one column, one
-- row, parameters rather than a document, and the profile from the session.
--
-- Null is refused. It is what the column already holds for a planting nobody
-- has told, so a request carrying it would be the app un-answering a question
-- on the gardener's behalf; a caller with nothing to say makes no call. That is
-- the same refusal `set_space_purpose` makes and for the same reason.
--
-- Nothing here is idempotent and nothing needs to be. It sets a column to a
-- value, so a request that timed out and landed anyway costs nothing and a
-- later run carrying the same answer costs nothing either.

CREATE FUNCTION set_planting_raised_under_cover(p_planting uuid, p_raised boolean) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_planting_raised_under_cover needs a signed-in caller';
  END IF;
  IF p_raised IS NULL THEN
    RAISE EXCEPTION 'a plant was raised under cover or it was not, and nothing un-says either';
  END IF;

  UPDATE plantings p
     SET raised_under_cover = p_raised
    FROM garden_spaces s
   WHERE p.id = p_planting
     AND s.id = p.garden_space_id
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION set_planting_raised_under_cover(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_planting_raised_under_cover(uuid, boolean) TO authenticated;

-- ---------------------------------------------------------------------------
-- What is deliberately absent.
-- ---------------------------------------------------------------------------
--
-- No new grant on any table. The signed-in role still holds SELECT and nothing
-- else, everywhere, and the read policies 0006 wrote already scope a planting
-- to the gardener who owns the space it sits in.
--
-- No backfill. Every row already in the table was written before anything knew
-- the answer, and a value derived from the crop record now would be
-- indistinguishable from one the gardener gave. Null says the true thing, and
-- `isUnderCover` reads the crop record for it anyway.
--
-- Nothing is done to `plantings.propagation_method`. It stays what it has always
-- been, the crop record's own first listed route, written because the column is
-- NOT NULL and read by nothing.
