-- Two container kinds, and what one is made of.
--
-- `container_kind` held six labels: `ground`, `raised_bed`, `pot`,
-- `plastic_container`, `grow_bag` and `windowsill_tray`. It now holds two. A
-- `container` is anything a plant sits in; a `plot` is ground a plant goes
-- into. `decisions/0001` and
-- https://github.com/tedsimonian/trellis/issues/514 hold why: `pot` and
-- `plastic_container` were one thing under two names, sharing a growing medium
-- with nothing in the task engine branching on either, and a gardener asked to
-- choose between them is being asked about a label rather than about their
-- garden. What differs between a terracotta pot and a repurposed tub is the
-- material, which is a column of its own below.
--
-- ---------------------------------------------------------------------------
-- Why this one is written by hand.
-- ---------------------------------------------------------------------------
--
-- `tools/codegen` writes `0001_enums.sql` and a numbered `_enum_catchup.sql`
-- beside it, and both are additive: they add a label and never remove one,
-- because Postgres cannot remove a label from an enum at all. The type has to
-- be rebuilt and every dependent column rewritten, which is what this file
-- does. `tools/codegen/src/catch-up.ts` says so in the error it raises, and
-- `tools/codegen/src/generated/shipped-enums.ts` is the ledger of what a
-- migration has put in front of a deployed database, so it records the two
-- labels this file leaves behind.
--
-- Two columns use the type. `containers.kind` is one value and
-- `crops.container_kinds` is an array of them. Both are migrated; nothing is
-- wiped.
--
-- `crops.document` holds the whole curated record and is not touched here. It
-- still names the old kinds, and `pnpm crops:rebuild` is what rewrites it from
-- `data/crops/`: the stored record is read back through the schema that
-- validates its source, that schema now refuses the old labels, and rebuilding
-- is the only honest way to move it. No gate step can run that command,
-- because it needs the secret key.

ALTER TYPE container_kind RENAME TO container_kind_before_the_collapse;

CREATE TYPE container_kind AS ENUM (
  'container',
  'plot'
);

-- Text in, so nothing here names the old type, and written after the new type
-- exists: a function body resolves `container_kind` once, when it is created,
-- and one written above would hand back the old type and refuse every cast.
CREATE FUNCTION trellis_kind_after(p_stated text) RETURNS container_kind
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_stated IN ('ground', 'raised_bed') THEN 'plot'
    ELSE 'container'
  END::container_kind;
$$;

-- A whole array at once, because an ALTER COLUMN transform may not hold a
-- subquery and the crop's allow-list is an array of these.
CREATE FUNCTION trellis_kinds_after(p_stated text[]) RETURNS container_kind[]
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT coalesce(
    array_agg(DISTINCT trellis_kind_after(stated) ORDER BY trellis_kind_after(stated)),
    '{}'::container_kind[])
  FROM unnest(p_stated) AS stated;
$$;

ALTER TABLE containers
  ALTER COLUMN kind TYPE container_kind USING trellis_kind_after(kind::text);

-- The default is dropped and put back because it is written in the old type.
ALTER TABLE crops
  ALTER COLUMN container_kinds DROP DEFAULT;

ALTER TABLE crops
  ALTER COLUMN container_kinds TYPE container_kind[]
  USING trellis_kinds_after(container_kinds::text[]);

ALTER TABLE crops
  ALTER COLUMN container_kinds SET DEFAULT '{}';

DROP TYPE container_kind_before_the_collapse;

DROP FUNCTION trellis_kinds_after(text[]);

DROP FUNCTION trellis_kind_after(text);

-- ---------------------------------------------------------------------------
-- What the container is made of.
-- ---------------------------------------------------------------------------
--
-- Nullable, and a null says nobody has answered. It is not a default and it is
-- not "unknown, so assume plastic": the setup question offers a way to say
-- nothing and a gardener who takes it is recorded as having taken it. A plot is
-- ground and is never asked, so its material is null too.
--
-- Nothing reads it yet. Material feeding the watering cadence is engine work
-- and is its own ticket; this column is where that answer will be read from.

ALTER TABLE containers
  ADD COLUMN material container_material;

COMMENT ON COLUMN containers.material IS
  'What the container is made of, or null where nobody has said. Never defaulted: absent is an answer.';

-- ---------------------------------------------------------------------------
-- What an unanswered fill question is worth, now that the kinds are two.
-- ---------------------------------------------------------------------------
--
-- `0036` gave this column a null that raises the fill job, and the kind carried
-- the rest of the answer: open ground was the one kind whose growing medium
-- could not be bought, so it never raised one. A plot is open ground and a
-- raised bed together, so that null would now buy hundreds of litres of raised
-- bed mix for a gardener whose ground is already soil. So a null is read by the
-- kind. On a plot nothing is bought until the gardener answers, because the
-- plot they have not described may be soil already. On a container a null is
-- still read as empty and still raises the job, which is what `0036` states and
-- what the kind already says a pot is filled with.
--
-- Setting up asks a plot the question and does not ask a container. The
-- container card asks either, and a corrected answer moves the job.

COMMENT ON COLUMN containers.already_filled IS
  'Whether the container already holds its fill, as the gardener answered. Null means nobody has said: on a plot nothing is bought until they do, and on a container it raises the fill job exactly as `0036` states. A different question from growing_medium, which says what is in it.';

-- ---------------------------------------------------------------------------
-- The two functions that write a container, carrying the new column.
-- ---------------------------------------------------------------------------
--
-- Both bodies are reproduced from
-- `0056_what_the_gardener_said_about_a_container.sql` with `material` added to
-- the column list, the select list and the record definition. Nothing else in
-- either body moves.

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
      garden_space_id, kind, material, label, depth_cm, depth_band, length_cm, length_band,
      width_cm, width_band, volume_l, growing_medium, already_filled, quantity
    )
    SELECT v_space, c.kind, c.material, c.label, c.depth_cm, c.depth_band, c.length_cm, c.length_band,
           c.width_cm, c.width_band, c.volume_l, c.growing_medium,
           c.already_filled, c.quantity
    FROM jsonb_to_record(v_item) AS c(
      kind           container_kind,
      material       container_material,
      label          text,
      depth_cm       real,
      depth_band     container_depth_band,
      length_cm      real,
      length_band    container_length_band,
      width_cm       real,
      width_band     container_length_band,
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

CREATE OR REPLACE FUNCTION add_container(p_space uuid, p_container jsonb) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller    uuid := current_profile_id();
  v_owned     uuid;
  v_container uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'add_container needs a signed-in caller';
  END IF;

  SELECT s.id INTO v_owned
    FROM garden_spaces s
   WHERE s.id = p_space
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no garden space with that identifier';
  END IF;

  INSERT INTO containers (
    garden_space_id, kind, material, label, depth_cm, depth_band, length_cm, length_band,
    width_cm, width_band, volume_l, growing_medium, already_filled, quantity
  )
  SELECT v_owned, c.kind, c.material, c.label, c.depth_cm, c.depth_band, c.length_cm, c.length_band,
         c.width_cm, c.width_band, c.volume_l, c.growing_medium,
         c.already_filled, c.quantity
  FROM jsonb_to_record(p_container) AS c(
    kind           container_kind,
    material       container_material,
    label          text,
    depth_cm       real,
    depth_band     container_depth_band,
    length_cm      real,
    length_band    container_length_band,
    width_cm       real,
    width_band     container_length_band,
    volume_l       real,
    growing_medium growing_medium,
    already_filled boolean,
    quantity       smallint
  )
  RETURNING id INTO v_container;

  RETURN v_container;
END;
$$;

REVOKE ALL ON FUNCTION add_container(uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION add_container(uuid, jsonb) TO authenticated;
