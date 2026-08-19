-- The gardener's own word for a bed and for the thing the plants are in.
--
-- A space and a container each carry a name, and the name is the gardener's own
-- word rather than anything the agent worked out. Until now nothing in the
-- product could change either. `create_garden` in 0017 wrote the first one,
-- `add_space` in 0021 wrote the rest, and setting up derives a container's name
-- from what is in the space, lowered, so the first name a gardener meets on the
-- Garden tab is a phrase written about them rather than by them. The design
-- system's naming card is the surface that was owed, and this file is the half
-- of it that reaches the account.
--
-- `apps/app/src/garden/comes-back-after-a-reinstall.test.ts` is where both are
-- shown reaching the account and coming back afterwards.
--
-- ---------------------------------------------------------------------------
-- The shape is 0022's, unchanged.
-- ---------------------------------------------------------------------------
--
-- One column, one row, parameters rather than a document, and the profile from
-- the session. Neither maps a shape, so there is no builder in TypeScript to
-- keep in step and nothing that could drift from a column list; that is the
-- argument `set_space_purpose` and `set_planting_quantity` already make at
-- length, and `set_planting_raised_under_cover` in 0024 makes for the third
-- time.
--
-- Ownership is re-checked by hand, because SECURITY DEFINER runs as the owner
-- and therefore bypasses the read policies 0006 wrote. Each row is found by its
-- identifier *and* the caller's profile in one predicate, so a hand-made
-- request naming somebody else's garden is refused in the same words a request
-- naming nothing at all gets: a request that could tell "not yours" apart from
-- "no such row" would let a caller enumerate other gardeners' gardens.
--
-- A container is reached through the space that holds it, because a container
-- carries no profile of its own, exactly as a planting is. That is one join and
-- still one predicate.
--
-- Both refuse a space the gardener has put behind them, for the reason 0018
-- refuses to plant into one and 0022 refuses to change one: the read that gives
-- a garden back skips it, so a change written there could never be read again.
--
-- Nothing here is idempotent and nothing needs to be. Each states what a row now
-- says, so a request that timed out and landed anyway costs nothing.
--
-- ---------------------------------------------------------------------------
-- Empty is not a name, and the cap is not here.
-- ---------------------------------------------------------------------------
--
-- A name of nothing but spaces is a name of nothing, which is what the naming
-- card says the field's own shut control says on the handset. It is refused
-- here as well, because the column is NOT NULL and has never held an empty
-- string: `containerSchema` and `gardenSpaceSchema` in `@trellis/domain` both
-- require one character, so an empty name would be a row the reader that gives
-- a garden back cannot parse. The name is trimmed on the way in for the same
-- reason: a name of one space would pass a length check and read as blank
-- everywhere it is drawn.
--
-- **The twenty-eight character cap is deliberately not here.** It is a render
-- rule: the naming card derives it by measuring the longest name that still fits
-- a container caption at `bodyMedium` on the narrowest screen this system draws,
-- and it belongs beside the other four caps in the design system's own token
-- document. A second statement of it in Postgres would be a figure that drifts
-- the moment the type scale moves, and it would refuse a name a later design
-- honestly allows. `add_space` caps nothing either, for the same reason.
--
-- ---------------------------------------------------------------------------
-- What these deliberately do not do.
-- ---------------------------------------------------------------------------
--
-- Neither archives a space, and neither adds or removes one. `garden_spaces`
-- has carried `archived_at` since 0002 and every write in this schema already
-- honours it, but nothing in the design system draws the surface that would set
-- it: the naming card says outright that removing a space or a container "is a
-- question about what happens to the plantings, the tasks and the diary entries
-- behind it, and none of that is a naming question". `status_reason` already
-- holds `space_archived` for the day that question is answered. Until it is,
-- archiving is a design request rather than a migration.
--
-- Neither writes a log row, for the reason 0022 and 0023 give: inventing the
-- first `planting_stage_events` row would be this file deciding what that log
-- is for, and a name is not a stage either way.
--
-- Neither splits one container into several. A `containers` row carries a
-- quantity, so one row can stand for two beds or four pots under one name, and
-- renaming names the row. Turning two beds under one name into two beds with two
-- names is adding a container, which is a different job.

-- ---------------------------------------------------------------------------
-- 1. What a gardener calls a bed.
-- ---------------------------------------------------------------------------

CREATE FUNCTION set_space_name(p_space uuid, p_name text) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_name   text := btrim(coalesce(p_name, ''));
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_space_name needs a signed-in caller';
  END IF;
  IF v_name = '' THEN
    RAISE EXCEPTION 'a bed is called something, and this names nothing';
  END IF;

  UPDATE garden_spaces
     SET name = v_name
   WHERE id = p_space
     AND profile_id = v_caller
     AND archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no space with that identifier';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION set_space_name(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_space_name(uuid, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. What a gardener calls the thing the plants are in.
-- ---------------------------------------------------------------------------
--
-- The same function against `containers.label`, which is the column the drawn
-- garden captions every container with. It is the name this card was written
-- for: a caption that was meant to read `Bed one` reads `two raised beds` on
-- every garden setting up has ever built, because that is the phrase the flow
-- derived rather than a word anybody wrote.

CREATE FUNCTION set_container_label(p_container uuid, p_label text) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_label  text := btrim(coalesce(p_label, ''));
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_container_label needs a signed-in caller';
  END IF;
  IF v_label = '' THEN
    RAISE EXCEPTION 'a container is called something, and this names nothing';
  END IF;

  UPDATE containers c
     SET label = v_label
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

REVOKE ALL ON FUNCTION set_container_label(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_container_label(uuid, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- What is deliberately absent.
-- ---------------------------------------------------------------------------
--
-- No new grant on any table. The signed-in role still holds SELECT and nothing
-- else, everywhere, and the read policies 0006 wrote already scope every row
-- these two touch to the gardener who owns it.
--
-- No uniqueness of any kind. Two things in one garden may share a name, which
-- the naming card settles outright: refusing a duplicate needs a message this
-- system has not drawn, the voice rules ban the word it would be written in, and
-- a caption sits under the shape it names, so two beds called one thing are
-- still two beds in the picture.
