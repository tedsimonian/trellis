-- Two things a gardener changes about a garden they already have.
--
-- Everything written before this file adds to a garden. `create_garden` in 0017
-- writes the first one, `add_planting` in 0018 puts something in a bed that
-- exists, and `add_space` in 0021 adds the bed itself. None of them changes a
-- row that is already there, so the two answers the Garden tab lets a gardener
-- correct -- what a bed is for, and how many plants stand in one group --
-- reached the handset and stopped there. A reinstall lost both.
--
-- `apps/app/src/garden/comes-back-after-a-reinstall.test.ts` is where the two
-- are shown reaching the account and coming back afterwards.
--
-- ---------------------------------------------------------------------------
-- Why these take parameters rather than a document.
-- ---------------------------------------------------------------------------
--
-- 0018 argues for its `jsonb` argument by name: `@trellis/db/garden` already
-- builds a planting's columns for `create_garden`, so a parameter list there
-- would be a second mapping of the same shape, and two mappings eventually
-- disagree about a column.
--
-- Neither of these maps a shape. Each carries one column and the identity of
-- the row it belongs to, so there is nothing that could drift and no builder in
-- TypeScript to keep in step. That is the shape `set_digest_preference` in 0012
-- already takes for the same reason, and it is what makes the call checkable by
-- Postgres rather than by whatever a document happened to hold.
--
-- ---------------------------------------------------------------------------
-- Ownership is checked here and not only in the app.
-- ---------------------------------------------------------------------------
--
-- `SECURITY DEFINER` runs as the function owner and therefore bypasses row
-- level security, so the read policies 0006 wrote do not protect either of
-- these. Each row is found by its identifier *and* the caller's profile in one
-- predicate, exactly as 0018 looks up a space and 0021 looks up a place, so a
-- hand-made request naming somebody else's garden finds nothing and is refused
-- with the same message an identifier that names nothing gets. The two are one
-- answer on purpose: a request that could tell "not yours" apart from "no such
-- row" would let a caller enumerate other gardeners' gardens.
--
-- A planting is reached through the space that holds it, because a planting
-- carries no profile of its own. That is one join and still one predicate, so
-- there is no window in which ownership has been decided and the row has not.
--
-- Both refuse a space the gardener has put behind them, for the reason 0018
-- refuses to plant into one: a bed behind them is not a bed they are keeping,
-- and the read that gives a garden back skips it, so a change written there
-- could never be read again.
--
-- ---------------------------------------------------------------------------
-- What they deliberately do not do.
-- ---------------------------------------------------------------------------
--
-- Neither writes a log row. `planting_stage_events` is still ungranted and
-- unwritten by anything, and a count is not a stage; inventing a first row
-- there would be this file deciding what that log is for.
--
-- Neither renames a bed, moves one, or takes one out. Renaming and archiving a
-- space are their own piece of work, and `purge_profile` in 0006 is still the
-- only route a row ever leaves by.
--
-- Neither clamps anything. `plantings.quantity` already carries
-- `CHECK (quantity > 0)` from 0003, which is the same floor
-- `apps/app/src/garden/group.ts` holds a stepper to, so a count of nothing is
-- refused by the column rather than by a second rule here that could drift from
-- it.

-- ---------------------------------------------------------------------------
-- 1. What a bed is for.
-- ---------------------------------------------------------------------------
--
-- The column is nullable, because a space described before the question existed
-- was never asked. Null is not an answer a gardener can give: the four the
-- product offers are the four `space_purpose` holds, and a request carrying
-- nothing would be the app un-answering a question on their behalf. So it is
-- refused rather than written.

CREATE FUNCTION set_space_purpose(p_space uuid, p_purpose space_purpose) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_space_purpose needs a signed-in caller';
  END IF;
  IF p_purpose IS NULL THEN
    RAISE EXCEPTION 'a bed is for one of the things a gardener was offered, and not for nothing';
  END IF;

  UPDATE garden_spaces
     SET purpose = p_purpose
   WHERE id = p_space
     AND profile_id = v_caller
     AND archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no space with that identifier';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION set_space_purpose(uuid, space_purpose) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_space_purpose(uuid, space_purpose) TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. How many plants stand in one group.
-- ---------------------------------------------------------------------------
--
-- The group is the planting, which is the record the count lives on;
-- `apps/app/src/garden/group.ts` says why a control can act on nothing smaller.
-- So this is one column of one row, and the settled count travels rather than
-- the step the gardener pressed: a step would need this function to have seen
-- every earlier one, and a request that never arrived would take a plant out of
-- the account for good.

CREATE FUNCTION set_planting_quantity(p_planting uuid, p_quantity smallint) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_planting_quantity needs a signed-in caller';
  END IF;

  UPDATE plantings p
     SET quantity = p_quantity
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

REVOKE ALL ON FUNCTION set_planting_quantity(uuid, smallint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_planting_quantity(uuid, smallint) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. The identity a plant is addressed by.
-- ---------------------------------------------------------------------------
--
-- A count cannot be changed on a row nothing can name, and until now nothing
-- could name a planting. 0019 handed back the space and each container because
-- `add_planting` needs both; 0021 handed back the place because `add_space`
-- needs it; this hands back each planting for the same reason, and it is the
-- third time the same move has been made rather than a new idea.
--
-- Keyed by the `key` the caller's own document gives each planting, exactly as
-- the containers already are, so reading the map needs nothing the caller did
-- not send and the keys are still never stored: they last one call.
--
-- A planting that carries no key is written and is simply not named in the
-- answer. It is not refused, although a container without one is: a container
-- key is what a planting in the same document names its container by, so a
-- container without one leaves the document unwritable, while a planting
-- without one leaves only that planting unaddressable afterwards. Refusing it
-- would stop a build already in a gardener's hand from setting a garden up at
-- all, in exchange for nothing that build could have used.
--
-- `add_planting` already returns the identity it minted and needs no change.
--
-- The signature and the return type are unchanged, so `CREATE OR REPLACE` is
-- enough and nothing is dropped. `create_garden` calls this and therefore gains
-- the same field without being touched.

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
  -- afterwards; see the note above.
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
      stage_entered_at, planting_year_index, status
    )
    SELECT
      v_space, v_container, v_crop, v_crop_version, p.cultivar, p.quantity,
      p.propagation_method, p.source, p.started_at, p.current_stage_key,
      p.stage_entered_at, p.planting_year_index, p.status
    FROM jsonb_to_record(v_item) AS p(
      cultivar            text,
      quantity            smallint,
      propagation_method  propagation_method,
      source              planting_source,
      started_at          timestamptz,
      current_stage_key   stage_key,
      stage_entered_at    timestamptz,
      planting_year_index smallint,
      status              planting_status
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
-- What is deliberately absent.
-- ---------------------------------------------------------------------------
--
-- No new grant on any table. The signed-in role still holds SELECT and nothing
-- else, everywhere, and the read policies 0006 wrote already scope every row
-- these two touch to the gardener who owns it.
--
-- Nothing is done about a garden whose ledger was written before this file. Its
-- spaces are named and its plantings are not, so its counts stay on the handset
-- until a plant is added to that bed. `apps/app/src/garden/link-space.ts`
-- deliberately does not guess at one: it recognises a space by four columns
-- nothing in the app can change, and a planting has no such set -- the count is
-- the column being changed, and the stage moves on its own.
