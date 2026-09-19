-- A ceiling on what a gardener calls the thing the plants are in.
--
-- `0025_what_a_gardener_calls_a_bed.sql` wrote `set_container_label` and said
-- outright that the cap was not there, because the only cap that existed then
-- was twenty-eight characters derived from a container caption at `bodyMedium`
-- on the narrowest screen the design system drew. That budget is gone, and what
-- replaced it is nothing: `containers.label` is plain `text`, the function
-- checks only that the label is not blank, and the field's own `maxLength` is a
-- convenience on one screen rather than a guarantee. A label of a megabyte is a
-- label this schema accepts today.
--
-- ---------------------------------------------------------------------------
-- Sixty, and why.
-- ---------------------------------------------------------------------------
--
-- Sixty characters is where a name stops being a name. It is more than twice
-- the longest phrase the product itself ever derives -- `spaceLabelFor` builds
-- "twelve plastic containers" at twenty-five -- and it is comfortably past any
-- name a gardener has written, while still being a caption rather than a
-- sentence. It is not a render budget and it is not derived from one: the type
-- scale may move, and this figure should not move with it. It is the point past
-- which the column is holding prose that belongs somewhere else.
--
-- The figure is stated twice, here as `trellis_name_ceiling()` and as
-- `NAME_MAX_CHARS` in the handset's `packages/domain/src/constants.ts`. Two
-- statements, because they answer two different questions: this one is the
-- guarantee, and that one is the sentence a gardener reads before they ever
-- reach this one. `tools/codegen` reads the newest declaration of the function
-- and fails the `generate:check` gate step when its number differs from the
-- constant, so the two are stated twice and checked once. The function holds
-- the number the way `trellis_approaching_window()` holds the approaching band:
-- one line holding one literal, replaced by one migration numbered after this
-- one when the constant moves.
--
-- ---------------------------------------------------------------------------
-- A trigger, and why not a CHECK.
-- ---------------------------------------------------------------------------
--
-- Some gardener's container carries a label longer than sixty characters right
-- now, written when nothing refused it, and the same is true of some garden's
-- name. Two things are owed to that row: the read that gives the garden back
-- must keep giving it back, and the row must still be changeable in every other
-- way -- resting the bed, setting its sun, ticking a container filled, changing
-- a quantity.
--
-- A CHECK cannot do the second. Postgres re-evaluates a CHECK against the whole
-- new row on every INSERT and UPDATE, including an UPDATE that never mentions
-- the constrained column, and `NOT VALID` changes none of that: it skips the
-- scan of the rows already there and nothing else. A CHECK here would mean that
-- a gardener whose bed is called something ninety characters long could never
-- write anything to that bed again -- every RPC that updates the row would fail
-- on a name they did not touch, and the handset would retry it forever.
--
-- A trigger can compare NEW to OLD, so it can bound what is being written
-- without passing a verdict on what is already there. Each one fires
-- `BEFORE INSERT OR UPDATE OF` its own column, so an update that does not
-- mention the name never runs it, and returns early when the value is not
-- actually changing, so an update that mentions the column but leaves it alone
-- is let through too. The bound is a promise about what is written next, not a
-- verdict on what is written.
--
-- ---------------------------------------------------------------------------
-- Both columns, one ceiling.
-- ---------------------------------------------------------------------------
--
-- `garden_spaces.name` had the same gap, and the setting-up flow's own name
-- field -- the one write path that reaches it and capped nothing at all -- is
-- being capped at sixty in this same change, so no name a gardener types and no
-- name the product derives can arrive over sixty. A space and the thing
-- standing in it are named by the same gesture and read in the same places, so
-- one figure for both is the honest answer, and both take it the same way.
--
-- ---------------------------------------------------------------------------
-- What this deliberately does not do.
-- ---------------------------------------------------------------------------
--
-- It does not replace `set_container_label`. The function's job is to say
-- whether the caller owns the row and whether the name is blank; the length is
-- the column's own business, and stating the figure inside the function as well
-- would be a third place for it to drift.

CREATE FUNCTION trellis_name_ceiling() RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE
AS $$ SELECT 60 $$;

COMMENT ON FUNCTION trellis_name_ceiling() IS
  'Sixty characters is where a name stops being a name. The whole of what this database knows about that figure: one line holding one literal, replaced by a later migration when NAME_MAX_CHARS moves.';

CREATE FUNCTION containers_label_is_a_name() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.label IS NOT DISTINCT FROM OLD.label THEN
    RETURN NEW;
  END IF;
  IF char_length(NEW.label) > trellis_name_ceiling() THEN
    RAISE EXCEPTION 'a container is called something, and this is longer than a name';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER containers_label_is_a_name_trg
  BEFORE INSERT OR UPDATE OF label ON containers
  FOR EACH ROW EXECUTE FUNCTION containers_label_is_a_name();

CREATE FUNCTION garden_spaces_name_is_a_name() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.name IS NOT DISTINCT FROM OLD.name THEN
    RETURN NEW;
  END IF;
  IF char_length(NEW.name) > trellis_name_ceiling() THEN
    RAISE EXCEPTION 'a bed is called something, and this is longer than a name';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER garden_spaces_name_is_a_name_trg
  BEFORE INSERT OR UPDATE OF name ON garden_spaces
  FOR EACH ROW EXECUTE FUNCTION garden_spaces_name_is_a_name();
