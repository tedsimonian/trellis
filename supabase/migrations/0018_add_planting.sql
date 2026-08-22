-- Putting something in a place the gardener already has.
--
-- `create_garden` in 0017 writes a whole garden in one transaction and there
-- was no second function, so after onboarding a gardener's garden could never
-- change again. This is the other write: one planting, into a space and a
-- container that already exist.
--
-- `scenario-add-planting.html` is the flow it serves. One question is asked,
-- the crop; the container is worked out rather than asked, and seed or bought
-- plant is worked out rather than asked. Everything this function receives has
-- therefore already been decided somewhere the gardener could see it.
--
-- ---------------------------------------------------------------------------
-- Why it takes one document, like the function above it.
-- ---------------------------------------------------------------------------
--
-- Not because a planting is six rows: it is one. It is one `jsonb` document
-- because `@trellis/db/garden` already builds a planting's columns for
-- `create_garden`, from the same domain planting and the same curated crop
-- record, and a parameter list here would be a second mapping of the same
-- shape. Two mappings eventually disagree about a column, and the disagreement
-- surfaces as a garden the engine plans wrongly for rather than as a failure
-- anybody can read.
--
-- Every field is named in a `jsonb_to_record` column list, exactly as above, so
-- a key this function does not name is ignored rather than written. That is
-- what keeps `crop_version` the project's own answer, `garden_space_id` the
-- one already checked for ownership, and `id` something Postgres mints.
--
-- SECURITY DEFINER for the reason every other write path here is: the signed-in
-- role holds no INSERT privilege on `plantings` and does not gain one here, it
-- gains this. The search path is pinned for the same reason it is pinned there.
--
-- ---------------------------------------------------------------------------
-- Ownership is checked here and not only in the app.
-- ---------------------------------------------------------------------------
--
-- SECURITY DEFINER runs as the function owner and therefore bypasses row level
-- security, so the read policies 0006 wrote do not protect this. The space is
-- looked up by its identifier *and* the caller's profile in one predicate, so a
-- hand-made request naming somebody else's space finds nothing and is refused
-- with the same message an identifier that names nothing gets. The two are one
-- answer on purpose: a request that could tell "not yours" apart from "no such
-- space" would let a caller enumerate other gardeners' spaces.
--
-- The container is then looked up by its identifier and that space, so a
-- container belonging to a second space of the caller's own is refused too. A
-- planting carries both columns and they must agree, and nothing but this check
-- makes them.
--
-- ---------------------------------------------------------------------------
-- What it deliberately does not do.
-- ---------------------------------------------------------------------------
--
-- It is not idempotent, for the reason `create_garden` is not: a planting
-- carries no identity of its own before this call, and a gardener who really
-- does sow two rows of the same crop on the same morning must be able to say
-- so. The caller therefore never retries.
--
-- It writes no `planting_stage_events` row. The stage a planting starts at is a
-- column on the planting, `planting_stage_events` is still ungranted and
-- unwritten by anything, and inventing its first row here would be this
-- function deciding what that log is for.
--
-- It does not move a planting, change one, or take one out. Each of those is a
-- surface the design system has not drawn: `scenario-add-planting.html` names
-- moving a plant between containers as a known gap in as many words, and
-- `purge_profile` in 0006 is still the only route a row ever leaves by.

CREATE FUNCTION add_planting(p_planting jsonb) RETURNS uuid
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
    stage_entered_at, planting_year_index, status
  )
  SELECT
    v_space, v_container, v_crop, v_crop_version, p.cultivar, p.quantity,
    p.propagation_method, p.source, p.started_at, p.current_stage_key,
    p.stage_entered_at, p.planting_year_index, p.status
  FROM jsonb_to_record(p_planting) AS p(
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

  RETURN v_planting;
END;
$$;

REVOKE ALL ON FUNCTION add_planting(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION add_planting(jsonb) TO authenticated;

-- ---------------------------------------------------------------------------
-- What is deliberately absent.
-- ---------------------------------------------------------------------------
--
-- No new grant on `plantings` or on anything else. The signed-in role still
-- holds SELECT and nothing else, everywhere, and the read policies 0006 wrote
-- already scope a planting to the gardener who owns the space it sits in.
--
-- No caller on the phone yet, and that is an identity gap rather than an
-- oversight. `create_garden` mints every identity a garden keeps and returns
-- only the space's, so the app holds no database identifier for the container a
-- new plant would go into: the garden it draws is the one on the device, keyed
-- on identifiers the phone minted. Reconciling those two is the scheduler
-- slice's, which is the same seam `tasks.id` sits on. Until then the gardener's
-- own copy is what changes when they add a plant, and this function is reached
-- by `pnpm db:verify` alone.
