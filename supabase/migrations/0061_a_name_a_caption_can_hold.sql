-- A ceiling on what a gardener calls a bed, and on what they call the thing the
-- plants are in.
--
-- `0025_what_a_gardener_calls_a_bed.sql` wrote `set_container_label` and said
-- outright that the cap was not there, because the cap that existed then was a
-- render rule the design system owned and Postgres had no business restating.
-- What is left is nothing: `containers.label` and `garden_spaces.name` are both
-- plain `text`, the setters check only that the name is not blank, and the
-- field's own `maxLength` is a convenience on two screens rather than a
-- guarantee. A label of a megabyte is a label this schema accepts today.
--
-- ---------------------------------------------------------------------------
-- Twenty-eight, and why it is not the old number.
-- ---------------------------------------------------------------------------
--
-- The figure is the same as the one 0025 declined to write down, and the reason
-- for it is not. It was a caption measurement then. It is now the width
-- `pnpm copy:check` proves every task headline and card body against:
-- `tools/copy-fit` renders each of the forty-eight templates at its widest with
-- `container_label` budgeted at `NAME_MAX_CHARS`, so a name a gardener can type
-- and a name the card can hold are held to one number by the gate rather than
-- by a memory of a type scale.
--
-- Thirty-four is where that stops being true. At thirty-five the card body of
-- `water.outdoor.keep_it_even` reads one character over its hundred-and-forty
-- cap, so thirty-four is the widest name every card in the product can still
-- draw. Twenty-eight is under it by six, which is the slack a card writer
-- spends on fixed text without a migration to pay for it. Choosing the maximum
-- would mean a headline could not gain a word until Postgres agreed.
--
-- So the number did not move and the reason did. What this migration adds is
-- the part that was missing: the figure now binds the column as well as the
-- field, so a caller that never opens the naming screen is held to it too.
--
-- ---------------------------------------------------------------------------
-- A trigger, and why not a CHECK.
-- ---------------------------------------------------------------------------
--
-- Some gardener's container carries a label longer than the ceiling right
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
-- `BEFORE UPDATE OF` its own column, so an update that does not mention the
-- name never runs it, and returns early when the value is not actually
-- changing, so an update that mentions the column but leaves it alone is let
-- through too. The bound is a promise about what is written next, not a verdict
-- on what is written.
--
-- ---------------------------------------------------------------------------
-- A rename, and not an arrival.
-- ---------------------------------------------------------------------------
--
-- Neither trigger fires on INSERT. What the ceiling binds is a rename, which is
-- the write this ticket is about: `set_container_label` and `set_space_name`.
--
-- A row arriving at the account for the first time is a different thing. It
-- carries whatever name it was given before the ceiling existed -- a garden set
-- up offline on an older build sits in the handset's own storage until it can
-- be written, and it is written by INSERT. Refusing it would strand that garden
-- on the handset with nothing able to say so: catching up is not a gesture the
-- gardener made, so there is no screen waiting on it and no card to carry the
-- refusal, and the retry would simply run again on every tick. That is a worse
-- failure than the one being fixed, and a silent one.
--
-- Nothing the product itself inserts can be over the ceiling in any case.
-- `add_container` and the setting-up flow both derive their labels from
-- `spaceLabelFor`, whose longest phrase is twenty-five characters, or from a
-- fixed phrase shorter again where a space holds both kinds, and the two
-- fields a gardener types a name into -- the naming screen and the setting-up
-- flow's own name field -- are both capped at the ceiling. An over-ceiling INSERT is
-- therefore only ever a name that predates this migration, which is exactly the
-- case the paragraph above refuses to pass a verdict on.
--
-- ---------------------------------------------------------------------------
-- Both columns, one ceiling.
-- ---------------------------------------------------------------------------
--
-- `garden_spaces.name` had the same gap, and the setting-up flow's own name
-- field -- the one write path that reaches it and capped nothing at all -- is
-- capped in this same change, so no name a gardener types from here on reaches
-- either column over the ceiling. A space and the thing standing in it are
-- named by the same gesture and read in the same places, so one figure for both
-- is the honest answer, and both take it the same way.
--
-- ---------------------------------------------------------------------------
-- One figure, two statements, one check.
-- ---------------------------------------------------------------------------
--
-- The number is written here as `trellis_name_ceiling()` and as `NAME_MAX_CHARS`
-- in `packages/domain/src/task.ts`. Two statements, because they answer two
-- different questions: this one is the guarantee, and that one is both the
-- sentence a gardener reads before they ever reach this one and the budget
-- `pnpm copy:check` measures a card against. `tools/codegen` reads the newest
-- declaration of the function and fails the `generate:check` gate step when its
-- number differs from the constant, so the two are stated twice and checked
-- once. The function holds the number the way `trellis_approaching_window()`
-- holds the approaching band: one line holding one literal, replaced by one
-- migration numbered after this one when the constant moves.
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
AS $$ SELECT 28 $$;

COMMENT ON FUNCTION trellis_name_ceiling() IS
  'The widest name a card in this product can draw, held to the same figure the copy gate measures a headline against. The whole of what this database knows about it: one line holding one literal, replaced by a later migration when NAME_MAX_CHARS moves.';

CREATE FUNCTION containers_label_is_a_name() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.label IS NOT DISTINCT FROM OLD.label THEN
    RETURN NEW;
  END IF;
  IF char_length(NEW.label) > trellis_name_ceiling() THEN
    RAISE EXCEPTION 'a container is called something, and this is longer than a name';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER containers_label_is_a_name_trg
  BEFORE UPDATE OF label ON containers
  FOR EACH ROW EXECUTE FUNCTION containers_label_is_a_name();

CREATE FUNCTION garden_spaces_name_is_a_name() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.name IS NOT DISTINCT FROM OLD.name THEN
    RETURN NEW;
  END IF;
  IF char_length(NEW.name) > trellis_name_ceiling() THEN
    RAISE EXCEPTION 'a bed is called something, and this is longer than a name';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER garden_spaces_name_is_a_name_trg
  BEFORE UPDATE OF name ON garden_spaces
  FOR EACH ROW EXECUTE FUNCTION garden_spaces_name_is_a_name();
