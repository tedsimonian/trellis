-- What the gardener said about how big a container is, kept beside the figure
-- it was turned into.
--
-- `containers` held three figures and none of the answers behind them.
-- `depth_cm`, `length_cm` and `width_cm` are derivations: a gardener presses a
-- band and `figureOf` in `@trellis/domain` turns it into centimetres, and the
-- band was thrown away at the write. So the day the derivation changed, every
-- row already written kept a figure the old rule produced and there was no
-- honest way to correct it.
--
-- That is not hypothetical. On 12 September 2026 a bottom-open band like
-- "30 cm and up" stopped being planned at an invented top end and started being
-- planned at its low figure, and a migration to move the old rows would have had
-- to work out which band produced a given number by recognising the constant the
-- old rule used. That is guessing provenance from a value, which is the one move
-- the no-fabrication rule exists to forbid, so the rows were left alone.
--
-- The captain settled it that day: "our database, the APIs we use are all
-- sources of truth and must be deterministic in nature. Same with how we
-- calculate our container sizes, all those are coming from the user itself, or
-- from what the user selects." The band the gardener pressed is the source of
-- truth. The centimetre figure is a derivation from it.
--
-- ---------------------------------------------------------------------------
-- Why this is not the shape `garden_spaces.sun_hours_estimate` takes.
-- ---------------------------------------------------------------------------
--
-- `0054_a_bed_nobody_has_watched.sql` left the sun as a figure and reads the
-- band back out of it, and that is defensible there: each sun band maps to a
-- distinct figure and that mapping has never changed, so the read-back is a
-- lookup rather than a guess. It is not defensible here, because the container
-- rule has already changed once and a read-back would have to recognise a
-- constant the product no longer uses.
--
-- ---------------------------------------------------------------------------
-- Three columns, and what a null one means.
-- ---------------------------------------------------------------------------
--
-- A band beside each figure. Nullable, and a null is a statement rather than a
-- silence: it says the figure beside it is what somebody stated outright, which
-- is what every garden in `data/fixtures` does and what a typed measurement
-- would do. It is never "a band we have forgotten", because the rows that could
-- not say which band they were answered as are cleared below rather than
-- guessed at.
--
-- The figure columns stay. Everything that plans against a container reads a
-- number, from the crop shortlist's depth gate to the derived plant count, and
-- the figure is what a correction re-derives rather than what it replaces.

ALTER TABLE containers
  ADD COLUMN depth_band  container_depth_band,
  ADD COLUMN length_band container_length_band,
  ADD COLUMN width_band  container_length_band;

COMMENT ON COLUMN containers.depth_band IS
  'The band the gardener pressed to say how deep it is, or null where the figure beside it is what somebody stated. depth_cm is derived from it.';
COMMENT ON COLUMN containers.length_band IS
  'The band the gardener pressed to say how long it is, or null where the figure beside it is what somebody stated, or where nobody was asked at all.';
COMMENT ON COLUMN containers.width_band IS
  'The band the gardener pressed to say how wide it is, on the same terms as the length. Both sides are answered from one table.';

-- A band with no figure beside it is half an answer: the figure is what every
-- rule in the product reads and the band is what a correction re-derives it
-- from, so a row carrying one without the other is a row no reader can use.
-- `depth_cm` is NOT NULL already, so only the two sides can come apart.
-- `containerSchema` in `@trellis/domain` refuses the same pair.
ALTER TABLE containers
  ADD CONSTRAINT a_band_states_its_own_figure CHECK (
    (length_band IS NULL OR length_cm IS NOT NULL)
    AND (width_band IS NULL OR width_cm IS NOT NULL)
  );

-- ---------------------------------------------------------------------------
-- Every garden written before today, cleared rather than guessed at.
-- ---------------------------------------------------------------------------
--
-- A container already in the table holds a figure whose band cannot be
-- recovered. Writing a band by recognising the constant the old rule used is
-- exactly the move this whole migration exists to stop, and leaving the band
-- null would say the gardener stated that figure themselves, which is a claim
-- about them that is not true. Neither is available, so the rows go.
--
-- A container cannot go alone: `plantings.container_id` is NOT NULL with no
-- cascade, and a garden space with nothing to plant in is not a space. So what
-- is cleared is the garden, which is every space, everything under it and the
-- places they stand in. The profile stays, with its units, its notification
-- answers and its time investment, because none of those is in question here:
-- a gardener signs in and describes their garden again.
--
-- The captain's standing word of 12 September 2026 is what authorises it: "This
-- product is not live. You do not have users... You will wipe the databases.
-- You'll do the database migrations."
--
-- `trellis.allow_purge` is lifted for the same reason `purge_profile` lifts it:
-- three logs in this schema are append-only, and a cascade from `tasks` reaches
-- `task_status_events` while a `SET NULL` from `garden_spaces` reaches
-- `agent_runs`. `tasks` is deleted first because its own reference to
-- `garden_spaces` does not cascade.
--
-- On a database built from these migrations in order there is nothing here to
-- delete, which is every run of `pnpm db:verify` and every fresh project.

DO $$
BEGIN
  PERFORM set_config('trellis.allow_purge', 'on', true);
  DELETE FROM tasks;
  DELETE FROM garden_spaces;
  DELETE FROM locations;
  PERFORM set_config('trellis.allow_purge', 'off', true);
END
$$;

-- ---------------------------------------------------------------------------
-- The one function that writes a `containers` row for a whole space.
-- ---------------------------------------------------------------------------
--
-- `create_garden` builds its document and calls this, so a container reaching
-- the account by either road takes this path and there is one column list to
-- keep in step.
--
-- **It carries `length_cm` and `width_cm` for the first time.**
-- `0040_what_a_space_lets_you_change.sql` added both columns and taught
-- `add_container` to write them, and this function was never updated, so a bed
-- described at setting up reached the account as a volume with no sides at all
-- and the container's own settings screen had nothing to state. The bands go in
-- beside them, which is what would have happened to them too.
--
-- Nothing else in the body moves. It is reproduced from
-- `0036_whether_a_container_is_already_filled.sql` unchanged.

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
      garden_space_id, kind, label, depth_cm, depth_band, length_cm, length_band,
      width_cm, width_band, volume_l, growing_medium, already_filled, quantity
    )
    SELECT v_space, c.kind, c.label, c.depth_cm, c.depth_band, c.length_cm, c.length_band,
           c.width_cm, c.width_band, c.volume_l, c.growing_medium,
           c.already_filled, c.quantity
    FROM jsonb_to_record(v_item) AS c(
      kind           container_kind,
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

-- ---------------------------------------------------------------------------
-- One more thing to plant in, described after the bed was.
-- ---------------------------------------------------------------------------
--
-- The same three keys added to the document `0040` declared. Nothing else in
-- the body moves.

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
    garden_space_id, kind, label, depth_cm, depth_band, length_cm, length_band,
    width_cm, width_band, volume_l, growing_medium, already_filled, quantity
  )
  SELECT v_owned, c.kind, c.label, c.depth_cm, c.depth_band, c.length_cm, c.length_band,
         c.width_cm, c.width_band, c.volume_l, c.growing_medium,
         c.already_filled, c.quantity
  FROM jsonb_to_record(p_container) AS c(
    kind           container_kind,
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

-- ---------------------------------------------------------------------------
-- The gardener measures the bed again.
-- ---------------------------------------------------------------------------
--
-- Three more parameters rather than an overload, so the five-argument version
-- goes. A caller reaching the old one would write a figure with no band beside
-- it, which the schema reads as the gardener having stated that figure
-- themselves; keeping it would leave the one write path that can still tell
-- that lie. Nothing has shipped, so no build in anybody's hand calls it.
--
-- The pairing is checked here as well as by the constraint, because a caller
-- that sends a band and no figure has made a mistake worth naming rather than a
-- row worth refusing in the words a check constraint uses.

DROP FUNCTION set_container_size(uuid, real, real, real, real);

CREATE FUNCTION set_container_size(
  p_container   uuid,
  p_depth_cm    real,
  p_depth_band  container_depth_band,
  p_length_cm   real,
  p_length_band container_length_band,
  p_width_cm    real,
  p_width_band  container_length_band,
  p_volume_l    real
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
    RAISE EXCEPTION 'set_container_size needs a signed-in caller';
  END IF;
  IF p_depth_cm IS NULL OR p_depth_cm <= 0 THEN
    RAISE EXCEPTION 'a container has a depth a plant can root in, and this names none';
  END IF;
  IF (p_length_band IS NOT NULL AND p_length_cm IS NULL)
     OR (p_width_band IS NOT NULL AND p_width_cm IS NULL) THEN
    RAISE EXCEPTION 'a container answered a band states the figure that band means';
  END IF;

  SELECT c.id INTO v_owned
    FROM containers c
    JOIN garden_spaces s ON s.id = c.garden_space_id
   WHERE c.id = p_container
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL
     AND c.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no container with that identifier';
  END IF;

  UPDATE containers
     SET depth_cm    = p_depth_cm,
         depth_band  = p_depth_band,
         length_cm   = p_length_cm,
         length_band = p_length_band,
         width_cm    = p_width_cm,
         width_band  = p_width_band,
         volume_l    = p_volume_l
   WHERE id = v_owned;
END;
$$;

-- Both statements stay on one line however long the signature runs, because
-- `packages/db/src/what-the-migrations-grant.ts` reads the migrations line by
-- line: a grant wrapped over two lines goes unread rather than misread, and
-- `docs/hosted-schema-drift.md` would lose the signature it has to re-grant.

REVOKE ALL ON FUNCTION set_container_size(uuid, real, container_depth_band, real, container_length_band, real, container_length_band, real) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_container_size(uuid, real, container_depth_band, real, container_length_band, real, container_length_band, real) TO authenticated;
