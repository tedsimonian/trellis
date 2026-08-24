-- Where a plant stands, changed from the card that asks for the move.
--
-- The captain's instruction of 24 August 2026: a gardener can swap containers
-- where a task asks for it. Containers themselves were already editable from a
-- space's own settings, in 0040; what was missing is moving a crop that is
-- already growing, and doing it from the job that calls for the move rather
-- than by hand afterwards.
--
-- Three families call for one. Planting out takes a plant raised in a tray and
-- puts it in the bed it will grow in, which the plan already knows the day for.
-- Potting on is the same act one container earlier. Grafting joins a scion to a
-- rootstock, after which the one plant lives where the roots already are.
-- `MOVES_THE_PLANT_BY_FAMILY` in
-- `packages/domain/src/constants.ts` is where that is declared, and it is
-- exhaustive over `task_family`, so a family added to the catalogue has to say
-- whether it moves a plant before the compile passes.
--
-- `plantings.container_id` has carried the answer since 0003 and nothing has
-- ever changed it: `create_garden` in 0017 and `add_planting` in 0018 both
-- write it and neither can move it afterwards. So a gardener who planted out a
-- tray of tomatoes had them standing on a windowsill in the account for the
-- rest of the season, and everything read off the container -- the watering
-- depth over a bed, how many plants stand in one, and whether one still needs
-- filling -- was read against the wrong one.
--
-- `apps/app/src/garden/comes-back-after-a-reinstall.test.ts` is where the move
-- is shown reaching the account and coming back afterwards.
--
-- ---------------------------------------------------------------------------
-- Why this takes parameters rather than a document.
-- ---------------------------------------------------------------------------
--
-- The same answer 0022 gives, and for the same reason: this maps no shape.
-- It carries one column and the identity of the row it belongs to, plus the
-- identity of the row that column points at, so there is nothing in TypeScript
-- that could drift away from it.
--
-- ---------------------------------------------------------------------------
-- Two rows, one predicate.
-- ---------------------------------------------------------------------------
--
-- This is the first setter that names two rows, and both are found through the
-- same space in one statement. The plant is reached through the space that
-- holds it, exactly as 0022 reaches one, and the destination container is then
-- found by its identifier *and* that same space. So a request naming a
-- container of another bed, or of another gardener's garden, finds nothing and
-- is refused in the same words a container that does not exist gets, which is
-- the rule 0018 states in full: a request that could tell "not yours" apart
-- from "no such row" would let a caller enumerate other gardeners' gardens.
--
-- That join is also the whole of what keeps `plantings.garden_space_id` and
-- `plantings.container_id` agreeing with each other, which is the invariant
-- `add_planting` already keeps by finding the container through the space.
--
-- A container the gardener has taken out is refused, for the reason 0037 gives
-- for writing its plants out in the same statement: an archived container is
-- skipped by every read that gives a garden back, so a plant moved into one
-- could never be read again.
--
-- ---------------------------------------------------------------------------
-- What this deliberately does not do.
-- ---------------------------------------------------------------------------
--
-- It moves a plant between containers of one bed and never between beds. A bed
-- somewhere else is a different place, planned against a different climate
-- cell, and moving a plant into one would be a question about the season rather
-- than about where the plant is standing. `garden_spaces` is untouched.
--
-- It judges nothing about whether the container suits the crop. The product
-- suggests and never gates, so the fit rules narrow what the screen offers and
-- the gardener can still answer with any container in the bed;
-- `apps/app/src/garden/move.ts` is where that is decided and why.
--
-- It writes no log row. A move is not a stage, and `planting_stage_events` is
-- still ungranted and unwritten by anything.
--
-- It is idempotent by nature, like every other setter here: it states what the
-- column now says rather than a step, so a request that timed out and landed
-- anyway costs nothing and a later run carrying the same answer costs nothing
-- either.

CREATE FUNCTION set_planting_container(p_planting uuid, p_container uuid) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_planting_container needs a signed-in caller';
  END IF;

  UPDATE plantings p
     SET container_id = c.id
    FROM garden_spaces s, containers c
   WHERE p.id = p_planting
     AND s.id = p.garden_space_id
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL
     AND c.id = p_container
     AND c.garden_space_id = s.id
     AND c.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no planting and container of one bed with those identifiers';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION set_planting_container(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_planting_container(uuid, uuid) TO authenticated;
