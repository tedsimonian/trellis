-- One container can rest, and the product can rest a garden it came back to.
--
-- Two additions, and both of them extend `0039_a_bed_can_rest.sql` rather than
-- inventing a second mechanism. Read that file first: it states what resting is,
-- why it is a date and not a flag, and why nobody writes any of these columns
-- directly.
--
-- Both were settled on 25 August 2026: "There should be an option to
-- pause a garden space or a container in a garden space. If a user has not used
-- the app in a long time, then the AI or the system itself can pause the garden
-- space until the user comes back, and then you will need follow up questions
-- after an unpause, to make sure we leave off where the current state of the
-- garden is."
--
-- ---------------------------------------------------------------------------
-- One column on the container, and not three.
-- ---------------------------------------------------------------------------
--
-- `0039` put three dates on the space and only one of them is what resting is.
-- The other two exist for the offer: `rest_offered_on` and
-- `still_tending_said_on` are what stop the four-week offer repeating, and they
-- are read by `restOffer` in `apps/app/src/garden/rest/offer-to-rest.ts` and by
-- nothing else.
--
-- Nothing offers to rest a container. The offer names one bed in one sentence,
-- it is refused outright on a garden of one bed, and the design system draws it
-- as a band about a bed; a per-container offer is a different question with
-- different product voice behind it and nobody has asked for one. So a container
-- carries the one date that says whether it is resting, and the two that would
-- record an offer nobody makes are left for the migration that makes one.
--
-- ---------------------------------------------------------------------------
-- What a resting container is.
-- ---------------------------------------------------------------------------
--
-- The same thing a resting bed is, one level down. `resolvePlantings` in
-- `packages/task-engine/src/context.ts` drops every planting standing in a
-- resting container before a single rule runs, so the container proposes
-- nothing, nothing about it is released, and nothing of the gardener's week is
-- spent on it. The plants keep their stages, the diary keeps every entry, and
-- starting again picks up from wherever they have got to.
--
-- It is not archiving. `0037_before_something_is_gone.sql` is the other thing:
-- that one writes the plants out as `removed` and refuses the last live
-- container in a bed. This one moves nothing and refuses nothing, because a bed
-- whose every container is resting is still a bed with somewhere to plant.
--
-- **A bed whose containers are all resting is not a resting bed**, and nothing
-- here derives one from the other. Resting is what somebody said, which is what
-- makes the band on the bed able to name a day and what makes one press undo it;
-- a bed rested by arithmetic would have no day anybody chose and no press that
-- could start it again, because `set_space_resting(space, null)` would leave
-- every container still resting and the bed still silent.

ALTER TABLE containers
  ADD COLUMN resting_since date;

COMMENT ON COLUMN containers.resting_since IS
  'The day the gardener rested this container, or null while it is being tended. A resting container proposes nothing: isContainerResting in @trellis/domain is read by resolvePlantings before any rule runs, so its plants are out of the generator and out of the weekly cap. Nothing in it is moved, archived or deleted by it. See 0039_a_bed_can_rest.sql for the shape and 0037_before_something_is_gone.sql for the thing this is not.';

-- ---------------------------------------------------------------------------
-- Resting one container, and starting it again.
-- ---------------------------------------------------------------------------
--
-- One function for both directions, exactly as `set_space_resting` is one, and
-- for the same reason: they are one answer to one question and a pair would be
-- two places for the ownership check to drift apart.
--
-- A container carries no profile of its own, so ownership is checked through the
-- space that holds it, which is the predicate `archive_container` already uses.
-- An identifier naming somebody else's container and one naming nothing at all
-- are refused in the same words, so a caller cannot enumerate other gardeners'
-- containers.
--
-- An archived container is refused rather than rested. It has already gone, its
-- plants were written out with it, and resting a thing that is not there would
-- record an answer about a container the gardener can no longer see.

CREATE FUNCTION set_container_resting(p_container uuid, p_since date) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_container_resting needs a signed-in caller';
  END IF;
  IF p_since > CURRENT_DATE THEN
    RAISE EXCEPTION 'a container cannot have been rested on a day that has not happened';
  END IF;

  SELECT c.id INTO v_owned
    FROM containers c
    JOIN garden_spaces s ON s.id = c.garden_space_id
   WHERE c.id = p_container
     AND c.archived_at IS NULL
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no container with that identifier';
  END IF;

  UPDATE containers
     SET resting_since = p_since
   WHERE id = v_owned;
END;
$$;

REVOKE ALL ON FUNCTION set_container_resting(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_container_resting(uuid, date) TO authenticated;

-- ---------------------------------------------------------------------------
-- The day the product rested a bed itself.
-- ---------------------------------------------------------------------------
--
-- A rest the product chose and a rest the gardener chose are the same silence
-- and they are not the same answer, so the gardener has to be able to tell them
-- apart. One date says both halves of it: which rests were the product's, and
-- which of those the gardener has not yet been asked about.
--
-- A date rather than a column naming an author, for the reason every one-way
-- answer in this product is a date: the band on the bed names the day, and the
-- day is the thing a gardener who does not remember any of this needs to read.
-- It is not a second copy of `resting_since` either, because the two come apart:
-- a gardener who answers the coming-back question with "leave it resting" keeps
-- the day the bed went down and takes the rest as their own, so this one clears
-- and that one stands.
--
-- **The product rests a bed and never a container.** An absence is a fact about
-- the gardener rather than about one thing in one bed, and the coming-back
-- question is asked about a bed, so there is nothing a container-level mark
-- could say that the bed's own does not.
--
-- Null on every row written before today, which is correct rather than a
-- backfill: nothing but the gardener could rest a bed until this migration, so
-- every rest that already exists is theirs.

ALTER TABLE garden_spaces
  ADD COLUMN rested_while_away_on date;

COMMENT ON COLUMN garden_spaces.rested_while_away_on IS
  'The day the product rested this bed because nobody had opened the app for a whole growing season, or null. Non-null means the rest was the product''s own and the gardener has not yet said what they came back to; both the band on the bed and the coming-back question read it. Cleared by set_space_resting whichever way that one is answered, because a bed the gardener has answered about is resting on their say-so. See apps/app/src/garden/rest/rest-while-away.ts.';

-- ---------------------------------------------------------------------------
-- Resting a bed while the gardener is away.
-- ---------------------------------------------------------------------------
--
-- Its own door rather than a third parameter on `set_space_resting`, so who
-- rested a bed is a property of the write path and never of what a caller
-- claimed. A client cannot say the product rested a bed the gardener rested, and
-- `set_space_resting` cannot leave a stale mark behind.
--
-- **It refuses a bed that is already resting**, which is the one guard that
-- makes it safe to run on every launch: a bed the gardener rested in May keeps
-- their day and stays theirs, and a bed the product has already rested is not
-- re-dated by a second run. So it is idempotent by nature, like every other
-- write on this road, and a request that timed out and landed anyway costs
-- nothing.
--
-- The day cannot be in the future, for the reason `set_space_resting` says: this
-- records something that has just happened.

CREATE FUNCTION record_rest_while_away(p_space uuid, p_on date) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'record_rest_while_away needs a signed-in caller';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'a bed was rested on a day, and this names none';
  END IF;
  IF p_on > CURRENT_DATE THEN
    RAISE EXCEPTION 'a bed cannot have been rested on a day that has not happened';
  END IF;

  SELECT s.id INTO v_owned
    FROM garden_spaces s
   WHERE s.id = p_space
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no garden space with that identifier';
  END IF;

  UPDATE garden_spaces
     SET resting_since        = p_on,
         rested_while_away_on = p_on
   WHERE id = v_owned
     AND resting_since IS NULL;
END;
$$;

REVOKE ALL ON FUNCTION record_rest_while_away(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION record_rest_while_away(uuid, date) TO authenticated;

-- ---------------------------------------------------------------------------
-- The gardener's own door, which now clears the product's mark.
-- ---------------------------------------------------------------------------
--
-- Unchanged in every other respect, and replaced in place rather than dropped
-- because the signature is the same one every caller already writes.
--
-- Both directions clear the mark, and that is the whole of what makes the
-- coming-back question go away when it is answered. Starting a bed again clears
-- it because the bed is no longer resting at all; resting it again clears it
-- because the gardener has now chosen the rest, and a bed nobody has to be asked
-- about is a bed resting on its owner's say-so.

CREATE OR REPLACE FUNCTION set_space_resting(p_space uuid, p_since date) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_space_resting needs a signed-in caller';
  END IF;
  IF p_since > CURRENT_DATE THEN
    RAISE EXCEPTION 'a bed cannot have been rested on a day that has not happened';
  END IF;

  SELECT s.id INTO v_owned
    FROM garden_spaces s
   WHERE s.id = p_space
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no garden space with that identifier';
  END IF;

  UPDATE garden_spaces
     SET resting_since        = p_since,
         rested_while_away_on = NULL
   WHERE id = v_owned;
END;
$$;
