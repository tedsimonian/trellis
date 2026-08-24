-- Before something is gone: the four write paths behind one confirmation.
--
-- The captain's ruling of 24 August 2026: **every destructive option in the
-- application gets a confirmation screen**, a gardener may end their account,
-- and the account's confirmation says outright that it cannot be undone and
-- that every piece of their gardening information goes with it. The design
-- system draws that surface once, in `component-confirm-destructive.html`, as
-- one card with four callers on it: delete the account, delete a garden space,
-- take out a container, take out a plant.
--
-- This file is the four writes behind those four callers, and it is written
-- around one rule the screen itself states.
--
-- ---------------------------------------------------------------------------
-- The account is the only thing this product really deletes.
-- ---------------------------------------------------------------------------
--
-- Three of the four callers close with the same sentence: *Your diary keeps
-- everything that happened there*, and the card says that line "must not be
-- softened or dropped, because it is what makes the rest of the screen
-- survivable". It is only true if the rows the book is written from survive.
--
-- They cannot. `diary_entries.garden_space_id` is `NOT NULL` and cascades from
-- `garden_spaces`, so deleting a space really would take the book with it, and
-- there is no honest way to keep an entry whose space is gone: the row carries
-- no profile of its own, so an orphan would be invisible to the very policy
-- that lets its owner read it. `plantings.container_id` has no cascade at all,
-- so a container cannot be deleted while anything ever stood in it.
--
-- So a space, a container and a plant are each **put beyond reach and kept**,
-- and only the account is purged. That is not a compromise invented here: it is
-- what `garden_spaces.archived_at` has been for since `0002`, and every read
-- and every write in this schema already honours it. `apps/engine/src/read/`
-- skips an archived space in the pass and in the digest, `read-garden.ts` skips
-- one on a restore, and all fourteen client write functions refuse one. The
-- mechanism was built and locked and nothing ever wrote it, which is the same
-- thing that was true of `purge_profile`. What was missing was the decision.
--
-- ---------------------------------------------------------------------------
-- 1. The account.
-- ---------------------------------------------------------------------------
--
-- `purge_profile` was written in `0006`, revoked from `PUBLIC`, and never
-- granted to anybody. It is the one routine allowed to lift
-- `trellis.allow_purge`, which is what lets a delete reach the three append-only
-- logs: `task_status_events` from `0005`, `agent_runs` from `0008` and
-- `planting_stage_events` from `0026`. The body is correct and is not rewritten.
--
-- What it could not have is the grant, and the reason is the parameter. Granted
-- as it stood, any signed-in caller could purge any profile whose identifier
-- they held or guessed, which is the escalation `0005` already describes:
-- `SECURITY DEFINER` runs as the owner and therefore bypasses row level
-- security. So the check goes in, in the shape every client-writable function in
-- this schema takes, and the parameter stays rather than being dropped: a caller
-- naming the profile they are deleting is a caller saying which account they
-- meant, and a function that took none would delete whatever the session
-- happened to be.
--
-- Replaced rather than added to, for the reason `0008` gives for replacing
-- `append_only()`: two copies of a purge is how one of them drifts, and a hatch
-- is the last thing in this schema that should exist twice.

CREATE OR REPLACE FUNCTION purge_profile(p_profile uuid) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'purge_profile needs a signed-in caller';
  END IF;
  IF p_profile IS DISTINCT FROM v_caller THEN
    RAISE EXCEPTION 'a gardener may only delete their own account';
  END IF;

  PERFORM set_config('trellis.allow_purge', 'on', true);
  DELETE FROM tasks WHERE garden_space_id IN (
    SELECT id FROM garden_spaces WHERE profile_id = p_profile
  );
  DELETE FROM profiles WHERE id = p_profile;
  PERFORM set_config('trellis.allow_purge', 'off', true);
END;
$$;

REVOKE ALL ON FUNCTION purge_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION purge_profile(uuid) TO authenticated;

COMMENT ON FUNCTION purge_profile(uuid) IS
  'Deletes one gardener''s account and everything under it. The caller may only name themselves.';

-- ---------------------------------------------------------------------------
-- 2. A container can be put beyond reach, the way a space already could.
-- ---------------------------------------------------------------------------
--
-- The same column on the smaller thing, for the same reason and with the same
-- meaning: the gardener does not have it any more, and everything that happened
-- in it is still here. It is nullable and every container written before this
-- carries null, which is the reading each of them already had.
--
-- A container is not deleted, and it is the caller where the schema settles the
-- question rather than the screen: `plantings.container_id` is `NOT NULL` with
-- no cascade, so a container that has ever held a plant cannot be deleted at
-- all without deleting the plantings, and deleting those is deleting the record
-- the book's entries hang from.

ALTER TABLE containers
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

COMMENT ON COLUMN containers.archived_at IS
  'When the gardener took this container out. Null on every container they still have.';

-- ---------------------------------------------------------------------------
-- 3. Deleting a garden space.
-- ---------------------------------------------------------------------------
--
-- One column, one way. Ownership is re-checked here by hand because
-- `SECURITY DEFINER` bypasses row level security, and `search_path` is pinned
-- for the same reason: this is the idiom `0022` to `0036` already use and
-- nothing about it is new.
--
-- **It is idempotent, and that is the shape rather than a convenience.** A
-- destructive act is never queued in this product, so the screen waits on this
-- call and a gardener sees a failure card rather than a silent retry. But a
-- request that landed and whose answer did not come back is a request the phone
-- cannot tell from one that never arrived, and asking again has to be safe. A
-- space already archived is answered without a second write, exactly as
-- `set_planting_sown` and `advance_planting_stage` answer a claim already true.
--
-- Nothing under it is touched. The plantings, the containers, the tasks and the
-- diary entries all stay exactly where they are, and every read in the product
-- already stops at the space, so they are out of reach the moment this returns.
-- Writing anything more would be spending statements to say what the filter
-- already says, and it would be the one thing this screen promises not to do.

CREATE FUNCTION archive_garden_space(p_space uuid) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_archived timestamptz;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'archive_garden_space needs a signed-in caller';
  END IF;

  SELECT archived_at INTO v_archived
    FROM garden_spaces
   WHERE id = p_space
     AND profile_id = v_caller;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no space with that identifier';
  END IF;
  IF v_archived IS NOT NULL THEN
    RETURN;
  END IF;

  UPDATE garden_spaces
     SET archived_at = now()
   WHERE id = p_space;
END;
$$;

REVOKE ALL ON FUNCTION archive_garden_space(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION archive_garden_space(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 4. Taking a plant out.
-- ---------------------------------------------------------------------------
--
-- `planting_status` has carried `removed` since the catalogue was written, and
-- `0029_a_planting_can_end.sql` granted it and then wrote this about it: it is
-- "pulled out deliberately, which is a decision rather than an outcome, and the
-- MVP has no surface on which a gardener says it". This is that surface, and
-- `voice-is-it-finished.html` names the write path in as many words: taking the
-- plant out is the ending the garden already has.
--
-- **It is a separate function from `end_planting` for one reason: the plant
-- that was never in the ground.** `end_planting` refuses a `planned` planting
-- and is right to, because ending one would be recording the end of something
-- that never began. A gardener taking a chosen crop back off their list is not
-- ending a plant's life, they are taking a thing out of their garden, and that
-- is true of a crop that never went in. So this writes from `planned` as well as
-- from `active`, and `end_planting` is left exactly as `0029` wrote it.
--
-- `ended_at` is the day the gardener's own calendar was on, as noon UTC of that
-- day, which is how `@trellis/db/garden` already writes a planting's dates and
-- how `end_planting` already takes this parameter. The future guard is a
-- calendar day with one day of slack for the same reason it is there: noon UTC
-- of a gardener's own today is ahead of `now()` for every garden east of UTC.
--
-- An ending is not amended, so a plant already at a terminal value is answered
-- and not rewritten. That is what makes the repeat safe, and here it matters
-- more than usual: a container taken out below writes this same value over every
-- plant it held, and a plant that had already finished keeps the ending it had.

CREATE FUNCTION remove_planting(p_planting uuid, p_on timestamptz) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_status planting_status;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'remove_planting needs a signed-in caller';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'a plant came out on a day, and this names none';
  END IF;
  IF p_on::date > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'nothing can have come out after today';
  END IF;

  SELECT p.status INTO v_status
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  IF v_status IN ('harvested', 'failed', 'removed') THEN
    RETURN;
  END IF;

  UPDATE plantings
     SET status   = 'removed',
         ended_at = p_on
   WHERE id = p_planting;
END;
$$;

REVOKE ALL ON FUNCTION remove_planting(uuid, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION remove_planting(uuid, timestamptz) TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. Taking a container out.
-- ---------------------------------------------------------------------------
--
-- The container is put beyond reach and every plant standing in it comes out
-- with it, which is what the screen counts: *Plants standing in them 3*. This is
-- the one caller that writes to two tables, and it has to, because a planting is
-- read through the space rather than through the container: a plant left
-- `active` in a container the gardener no longer has would go on being watered
-- and go on being planned for, in a pot that is not there.
--
-- The plants are written with the same rule `remove_planting` above states, in
-- one statement rather than by calling it once per plant: a plant that had
-- already finished keeps the ending it had, and a plant that had not takes
-- `removed` on the same day.
--
-- **The last container in a space is refused, and the words are the design
-- system's own.** `garden-containers.html` publishes the read-only variant of
-- that row and what it says: *This is the only thing in this bed to plant in.
-- Deleting the bed is how it goes.* A space with nothing to plant in is a space
-- that can hold no garden, and the caller already has the act that means it.
-- The refusal is here as well as on the screen, for the reason ownership is
-- checked twice: a screen is not a guarantee.

CREATE FUNCTION archive_container(p_container uuid, p_on timestamptz) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_space uuid;
  v_archived timestamptz;
  v_left integer;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'archive_container needs a signed-in caller';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'a container came out on a day, and this names none';
  END IF;
  IF p_on::date > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'nothing can have come out after today';
  END IF;

  SELECT c.garden_space_id, c.archived_at INTO v_space, v_archived
    FROM containers c
    JOIN garden_spaces s ON s.id = c.garden_space_id
   WHERE c.id = p_container
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no container with that identifier';
  END IF;
  IF v_archived IS NOT NULL THEN
    RETURN;
  END IF;

  SELECT count(*) INTO v_left
    FROM containers
   WHERE garden_space_id = v_space
     AND archived_at IS NULL
     AND id <> p_container;
  IF v_left = 0 THEN
    RAISE EXCEPTION 'this is the only thing in that space to plant in';
  END IF;

  UPDATE plantings
     SET status   = 'removed',
         ended_at = p_on
   WHERE container_id = p_container
     AND status NOT IN ('harvested', 'failed', 'removed');

  UPDATE containers
     SET archived_at = now()
   WHERE id = p_container;
END;
$$;

REVOKE ALL ON FUNCTION archive_container(uuid, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION archive_container(uuid, timestamptz) TO authenticated;
