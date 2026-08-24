-- Whether the thing the plants go in is already full.
--
-- The captain settled it on 24 August 2026, in the list of what a garden space
-- carries that a gardener may change afterwards: "Whether a container is
-- already filled. Asked when the container is added, correctable afterwards.
-- Today this is a constant, which is why the app asks a gardener to fill a bed
-- that is already full."
--
-- It really was a constant, in the sense that nothing on either side could ever
-- say otherwise. `acquire.ts` reads a container that records `growing_medium` as
-- one that is filled, and 0007 added that column for the container spec card's
-- Fill row rather than for this: setting up asks nothing about the fill and
-- writes none, so every container every gardener has ever described arrived
-- carrying nothing, and the acquisition rule raised a job to go and buy compost
-- for a bed that had been full since March.
--
-- ---------------------------------------------------------------------------
-- Why this is not `growing_medium`.
-- ---------------------------------------------------------------------------
--
-- They answer two different questions. `growing_medium` says *what* is in the
-- container, out of a closed vocabulary the crop records are also held to, and
-- the container spec card draws it. This says *whether* there is anything in it.
--
-- A gardener knows perfectly well whether the bed is full and very often could
-- not name the mix, so asking for the value in order to learn the fact would be
-- asking the harder of two questions to answer the easier one, and a wrong
-- answer to it is the one field on the container where the mistake costs the
-- crop. So the fact gets a column of its own and the value keeps its meaning.
--
-- The engine reads both, in `fillVolume`: a container that records what is in it
-- is filled, and a container that says it is filled is filled.
--
-- ---------------------------------------------------------------------------
-- Nullable, and null is not false.
-- ---------------------------------------------------------------------------
--
-- Null means nobody has said, which is what every container written before this
-- file carries and what a document that does not mention the field writes. It
-- resolves to exactly the behaviour those gardens already had: the fill job is
-- raised, because a container the product has never been told about is a
-- container it cannot claim is full. A NOT NULL DEFAULT false would make a
-- default indistinguishable from an answer, which is the ambiguity
-- `0009_unit_preferences.sql` left behind and `0035` is still cleaning up.
--
-- It takes the same posture `growing_medium` takes in 0007 and the reach
-- columns take in 0012, and for the same reason.
--
-- ---------------------------------------------------------------------------
-- Three parts, and the second is a re-creation rather than a change.
-- ---------------------------------------------------------------------------
--
-- 1. The column.
-- 2. `add_space`, which is the only thing that writes a `containers` row, gains
--    the field in its document. Its signature and return type are unchanged, so
--    `CREATE OR REPLACE` is enough and nothing is dropped; `create_garden`
--    delegates to it and gains the field without being touched, exactly as it
--    did in 0022, 0024 and 0031.
-- 3. `set_container_already_filled`, which is how the answer is corrected
--    afterwards. One column, one row, parameters rather than a document, the
--    profile from the session: the shape `set_container_label` in 0025 already
--    takes, and the argument for it is made at length there.
--
-- Null is refused by the setter, for the reason `set_planting_raised_under_cover`
-- in 0024 refuses one: null is what the column already holds for a container
-- nobody has told, so a request carrying it would be the app un-answering a
-- question on the gardener's behalf. A caller with nothing to say makes no call.
--
-- Nothing here is idempotent and nothing needs to be. It sets a column to a
-- value, so a request that timed out and landed anyway costs nothing.
--
-- ---------------------------------------------------------------------------
-- What is deliberately absent.
-- ---------------------------------------------------------------------------
--
-- No new grant on any table. The signed-in role still holds SELECT and nothing
-- else, everywhere, and the read policies 0006 wrote already scope every row
-- this touches to the gardener who owns it.
--
-- Nothing removes a container and nothing adds one to a space that already
-- exists. Both are named in the same captain's decision and both are their own
-- piece of work: removing one is a question about the plantings, the tasks and
-- the diary entries behind it, which is what the design system's naming card
-- already says is not a naming question.

-- ---------------------------------------------------------------------------
-- 1. The column.
-- ---------------------------------------------------------------------------

ALTER TABLE containers ADD COLUMN already_filled boolean;

COMMENT ON COLUMN containers.already_filled IS
  'Whether the container already holds its fill, as the gardener answered when they added it. Null means nobody has said, which raises the fill job exactly as a container written before this column did. A different question from growing_medium, which says what is in it.';

-- ---------------------------------------------------------------------------
-- 2. The write that puts a container in the ground.
-- ---------------------------------------------------------------------------
--
-- One column added to the container insert and to the record it is read out of.
-- Everything else is 0031's own text, unchanged.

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
      garden_space_id, kind, label, depth_cm, volume_l, growing_medium,
      already_filled, quantity
    )
    SELECT v_space, c.kind, c.label, c.depth_cm, c.volume_l, c.growing_medium,
           c.already_filled, c.quantity
    FROM jsonb_to_record(v_item) AS c(
      kind           container_kind,
      label          text,
      depth_cm       real,
      volume_l       real,
      growing_medium growing_medium,
      already_filled boolean,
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


-- ---------------------------------------------------------------------------
-- 3. Correcting the answer afterwards.
-- ---------------------------------------------------------------------------
--
-- A bed is filled in March and a gardener who set the space up in February said
-- so then. The answer moves in both directions: a bed emptied and re-dug is a
-- bed that wants filling again, so this is a plain assignment rather than a
-- one-way move like `set_planting_shade_up`.
--
-- A container is reached through the space that holds it, because a container
-- carries no profile of its own. That is one join and still one predicate, so
-- there is no window in which ownership has been decided and the row has not,
-- and a request naming somebody else's container is refused in the same words a
-- request naming nothing at all gets.

CREATE FUNCTION set_container_already_filled(p_container uuid, p_filled boolean) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_container_already_filled needs a signed-in caller';
  END IF;
  IF p_filled IS NULL THEN
    RAISE EXCEPTION 'a container is filled or it is not, and nothing un-says either';
  END IF;

  UPDATE containers c
     SET already_filled = p_filled
    FROM garden_spaces s
   WHERE c.id = p_container
     AND s.id = c.garden_space_id
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no container with that identifier';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION set_container_already_filled(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_container_already_filled(uuid, boolean) TO authenticated;
