-- A gardener's answers reach the account, so a new phone gets the diary back.
--
-- `decisions/0045` holds why. Until this file every "Done" lived only in the
-- phone's answer log. Signing out erased it, a reinstall lost it, and a second
-- phone never saw it, while the removal sheet promised that the diary keeps
-- everything.
--
-- ---------------------------------------------------------------------------
-- Why a table of its own and not `tasks`.
-- ---------------------------------------------------------------------------
--
-- The phone plans its own season and names its own cards. A card's id is the
-- device's, and no row in `tasks` carries it: `tasks` holds what the engine
-- promoted, and `promote_candidate` is the only way in. So `set_task_status`
-- has nothing to move for a card the phone drew, and an answer to one has
-- nowhere to land but here.
--
-- A row is one answer as the phone logged it, with the card it answered. The
-- card is what lets the diary be read back on a phone whose own plan never
-- held it. It is a candidate, a template and its figures, never prose: the
-- phone draws the diary lines from it, as it does for every card it holds.
-- Nothing on the server reads it, and the engine is granted nothing here.
--
-- The ids inside are the account's wherever the phone knows them, so two
-- phones name the same card the same way. Where a planting never reached the
-- account the phone's own id stays, because no other name for it exists.
--
-- ---------------------------------------------------------------------------
-- Why there is no space or planting reference.
-- ---------------------------------------------------------------------------
--
-- Deleting a bed archives it and removing a planting ends it, and neither may
-- take the diary with it. A foreign key would either refuse the removal or
-- cascade the history away. The row hangs off the profile alone, so deleting
-- the account is the one thing that removes it, as `0043` asks.
--
-- ---------------------------------------------------------------------------
-- Why an answer is never changed.
-- ---------------------------------------------------------------------------
--
-- The answer log is a history: a later answer to the same card is a new row,
-- and the latest one stands. So the key is the card and the moment, an answer
-- sent twice is the same row, and there is no function that updates or deletes
-- one.

CREATE TABLE answers (
  profile_id   uuid        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  task_key     text        NOT NULL CHECK (task_key <> ''),
  occurred_at  timestamptz NOT NULL,
  answer       text        NOT NULL CHECK (answer IN ('done', 'declined', 'not-today', 'not-yet')),
  answered_on  date        NOT NULL,
  effective_on date,
  source       text        CHECK (source IN ('just-now', 'yesterday', 'picker')),
  last_of_it   boolean,
  card         jsonb       CHECK (card IS NULL OR jsonb_typeof(card) = 'object'),
  sow_again    jsonb       CHECK (sow_again IS NULL OR jsonb_typeof(sow_again) = 'object'),
  received_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, task_key, occurred_at),
  CHECK ((answer = 'done') = (effective_on IS NOT NULL AND source IS NOT NULL)),
  CHECK (answer = 'done' OR last_of_it IS NULL),
  CHECK (answer = 'not-yet' OR sow_again IS NULL)
);

COMMENT ON TABLE answers IS
  'Every answer a gardener gave a card on a phone, with the card it answered. Never changed: a later answer to the same card is a new row and the latest stands.';

COMMENT ON COLUMN answers.task_key IS
  'The card''s id, with the space and planting named by the account''s ids wherever the phone held them.';

COMMENT ON COLUMN answers.sow_again IS
  'The space and planting a "not yet" answer sowed again, in the account''s ids wherever the phone held them, or null where nothing was sown again.';

COMMENT ON COLUMN answers.card IS
  'The candidate the answer was given to, in the same ids as task_key. Read back by the phone to draw the diary; nothing on the server reads it.';

ALTER TABLE answers ENABLE ROW LEVEL SECURITY;

CREATE POLICY answers_owner_read ON answers FOR SELECT USING (
  profile_id = current_profile_id()
);

GRANT SELECT ON answers TO authenticated;

-- ---------------------------------------------------------------------------
-- Recording one.
-- ---------------------------------------------------------------------------
--
-- The phone retries an answer until the account takes it, so a request that
-- timed out and landed anyway must cost nothing: the second insert meets the
-- key and does nothing. That is why this write may be retried where the four
-- garden writes may not. It answers whether this call was the one that wrote
-- the row.
--
-- A malformed answer is refused by the casts and the checks above rather than
-- stored, and the phone records the refusal instead of trying again.
--
-- The profile comes from the session and never from the caller, and
-- `search_path` is pinned, because `SECURITY DEFINER` bypasses row level
-- security. No role gains an INSERT on the table; they gain this.
CREATE FUNCTION record_answer(p_answer jsonb) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'record_answer needs a signed-in caller';
  END IF;
  IF p_answer IS NULL OR jsonb_typeof(p_answer) <> 'object' THEN
    RAISE EXCEPTION 'an answer is recorded as an object';
  END IF;

  INSERT INTO answers (
    profile_id, task_key, occurred_at, answer, answered_on, effective_on, source, last_of_it, card,
    sow_again
  )
  SELECT v_caller, a.task_key, a.occurred_at, a.answer, a.answered_on, a.effective_on, a.source,
         a.last_of_it, nullif(p_answer -> 'card', 'null'::jsonb),
         nullif(p_answer -> 'sow_again', 'null'::jsonb)
  FROM jsonb_to_record(p_answer) AS a(
    task_key     text,
    occurred_at  timestamptz,
    answer       text,
    answered_on  date,
    effective_on date,
    source       text,
    last_of_it   boolean
  )
  ON CONFLICT (profile_id, task_key, occurred_at) DO NOTHING;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION record_answer(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION record_answer(jsonb) TO authenticated;

-- ---------------------------------------------------------------------------
-- The account remembers the device's own id for a planting.
-- ---------------------------------------------------------------------------
--
-- An answer to a plant's card waits until the plant has an account id, and a
-- write whose reply was lost must be found rather than written again. A plant
-- has no name, and its status moves on the phone while the account row does
-- not, so the device's own id is the only thing that finds it exactly.
--
-- Nullable, and never backfilled, as `0067` did for spaces and containers. A
-- null means the row was written before this column existed.

ALTER TABLE plantings
  ADD COLUMN device_id text;

COMMENT ON COLUMN plantings.device_id IS
  'The id the device that wrote this planting called it by, or null where the planting was written before this column existed. Never backfilled.';

-- `add_planting` is reproduced from `0031_what_the_gardener_did_on_the_day.sql`
-- and `add_space` from `0070_a_container_says_what_it_is.sql`. Each stores the
-- planting's `key` as its `device_id`. Nothing else in either body moves.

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
  -- calls it by. That name is the device's own id for the container, so it is
  -- stored as `device_id`; here it lets a planting name its container inside
  -- one document, before either of them has a database identity at all, and it
  -- is handed back at the end so the caller can name the same rows again.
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
    aspect_degrees, sun_hours_estimate, shade_level, grow_light, device_id
  )
  SELECT
    v_caller, s.name, s.exposure, s.placement, s.purpose, v_location,
    s.aspect_degrees, s.sun_hours_estimate, s.shade_level, s.grow_light, nullif(s.key, '')
  FROM jsonb_to_record(p_space -> 'space') AS s(
    key                text,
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
      garden_space_id, kind, type, material, label, depth_cm, depth_band, length_cm, length_band,
      width_cm, width_band, volume_l, growing_medium, already_filled, quantity, device_id
    )
    SELECT v_space, c.kind, c.type, c.material, c.label, c.depth_cm, c.depth_band, c.length_cm, c.length_band,
           c.width_cm, c.width_band, c.volume_l, c.growing_medium,
           c.already_filled, c.quantity, c.key
    FROM jsonb_to_record(v_item) AS c(
      key            text,
      kind           container_kind,
      type           container_type,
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
      last_watered_on, hardening_off_days_done, last_hardened_off_on, device_id
    )
    SELECT
      v_space, v_container, v_crop, v_crop_version, p.cultivar, p.quantity,
      p.propagation_method, p.source, p.started_at, p.current_stage_key,
      p.stage_entered_at, p.planting_year_index, p.status, p.raised_under_cover,
      p.last_watered_on, coalesce(p.hardening_off_days_done, 0), p.last_hardened_off_on,
      nullif(v_item ->> 'key', '')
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
    last_watered_on, hardening_off_days_done, last_hardened_off_on, device_id
  )
  SELECT
    v_space, v_container, v_crop, v_crop_version, p.cultivar, p.quantity,
    p.propagation_method, p.source, p.started_at, p.current_stage_key,
    p.stage_entered_at, p.planting_year_index, p.status, p.raised_under_cover,
    p.last_watered_on, coalesce(p.hardening_off_days_done, 0), p.last_hardened_off_on,
    nullif(p_planting ->> 'key', '')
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
