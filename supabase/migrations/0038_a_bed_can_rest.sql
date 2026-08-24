-- A bed can be rested, and three dates on the space are the whole of it.
--
-- `garden-paused-space.html` states the shape in one sentence: "Resting is one
-- date on the space row and nothing else: the day it was rested, null while it
-- is being tended." The two beside it belong to the offer rather than to the
-- rest, and `scenario-offer-to-pause.html` names both.
--
-- ---------------------------------------------------------------------------
-- What resting is, and what it is not.
-- ---------------------------------------------------------------------------
--
-- A rested bed produces no candidate at all. `generateCandidates` reads the
-- space it was handed and returns nothing, so nothing downstream filters
-- anything: there is no released job to withhold, no held reason to write and
-- no line of the weekly cap spent, because the cap counts what was released and
-- a bed proposing nothing releases nothing.
--
-- It is not archiving and it is not deleting. Everything in the bed stays
-- exactly where it is, the plants keep their stages, the diary keeps every entry
-- it already holds, and starting again picks up from wherever the plants have
-- got to. `0037_before_something_is_gone.sql` is the other thing, and the
-- difference between them is why this one takes no confirmation screen: a rest
-- is undone by one press on the same row that made it.
--
-- ---------------------------------------------------------------------------
-- Why a date rather than a flag.
-- ---------------------------------------------------------------------------
--
-- The space screen says "Resting since 2 May. Nothing here is on your list.",
-- so the day is drawn and a boolean could not say it. Null is being tended,
-- which makes the absence of a rest the absence of a row value rather than a
-- second state to store, and it is the same shape `plantings.shade_up_until`
-- already uses for the same reason.
--
-- ---------------------------------------------------------------------------
-- Why the other two dates exist at all.
-- ---------------------------------------------------------------------------
--
-- The product offers to rest a bed after four whole weeks in which it handed
-- out work every week and nothing at all came back. Two dates are what stop that
-- offer repeating: the day it was last made, and the day the gardener last said
-- they were still tending this bed. Both move forward only, and the stretch of
-- silence is counted from the later of them, so a gardener who has answered the
-- offer once is not asked again until another whole four weeks have gone by.
--
-- They are on the space rather than in a log because the question each answers
-- is "when did this last happen", which is one day and not a history. Nothing
-- reads the sequence, and a table would be a second thing to read.
--
-- ---------------------------------------------------------------------------
-- Who may write them.
-- ---------------------------------------------------------------------------
--
-- Nobody directly. Three `SECURITY DEFINER` functions with pinned search paths,
-- granted to `authenticated` alone, which is the shape every client-writable
-- thing in this schema has. No new grant on any table.

ALTER TABLE garden_spaces
  ADD COLUMN resting_since         date,
  ADD COLUMN rest_offered_on       date,
  ADD COLUMN still_tending_said_on date;

COMMENT ON COLUMN garden_spaces.resting_since IS
  'The day the gardener rested this bed, or null while it is being tended. A rested bed produces no candidate at all: isResting in @trellis/domain is read by generateCandidates before anything else. Nothing in the bed is moved, archived or deleted by it.';

COMMENT ON COLUMN garden_spaces.rest_offered_on IS
  'The day the product last offered to rest this bed, or null where it never has. Forward only. Read by restOffer so the offer cannot repeat inside its own four weeks.';

COMMENT ON COLUMN garden_spaces.still_tending_said_on IS
  'The day the gardener last answered that they are still tending this bed, or null where they never have. Forward only, and read by restOffer for the same reason as the column above.';

-- ---------------------------------------------------------------------------
-- Resting a bed, and starting again.
-- ---------------------------------------------------------------------------
--
-- One function for both directions, because they are one answer to one question
-- and a pair would be two places for the ownership check to drift apart. A day
-- rests the bed and null starts it again, which is exactly what the column
-- means, and it is what `withResting` in `@trellis/domain` already does on the
-- device.
--
-- The settled answer travels rather than the press, so a request that timed out
-- and landed anyway costs nothing and a later run carrying the same value costs
-- nothing either. This one is not forward only: starting again is a real answer
-- and refusing to move the date backwards would refuse it.
--
-- The day cannot be in the future, unlike `plantings.shade_up_until`. Resting
-- records something the gardener has just done, and a claim about tomorrow would
-- be a claim about a day that has not happened.

CREATE FUNCTION set_space_resting(p_space uuid, p_since date) RETURNS void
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
     SET resting_since = p_since
   WHERE id = v_owned;
END;
$$;

REVOKE ALL ON FUNCTION set_space_resting(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_space_resting(uuid, date) TO authenticated;

-- ---------------------------------------------------------------------------
-- The day the offer was made, and the day the gardener said they are still here.
-- ---------------------------------------------------------------------------
--
-- Both forward only, and both refuse a null for the reason `set_space_purpose`
-- refuses one: null is what the column already holds for a bed nothing has been
-- said about, so a request carrying one would be the app un-answering a question
-- on the gardener's behalf.
--
-- Both are written by the app rather than by the engine, because the offer is
-- drawn on the day screen and answered there. A repeat is answered by saying
-- nothing rather than by refusing, which is what makes a phone that was out of
-- signal safe to retry.
--
-- Neither of them touches `resting_since`, and `set_still_tending` deliberately
-- does not clear it. The offer is only ever made about a bed that is being
-- tended, so there is nothing to clear, and one function writing two facts would
-- make "I am still tending it" a way of starting a bed again by a side road that
-- the row on the space screen already does properly.

CREATE FUNCTION record_rest_offer(p_space uuid, p_on date) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'record_rest_offer needs a signed-in caller';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'an offer was made on a day, and this names none';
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
     SET rest_offered_on = p_on
   WHERE id = v_owned
     AND (rest_offered_on IS NULL OR p_on > rest_offered_on);
END;
$$;

REVOKE ALL ON FUNCTION record_rest_offer(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION record_rest_offer(uuid, date) TO authenticated;

CREATE FUNCTION set_still_tending(p_space uuid, p_on date) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_still_tending needs a signed-in caller';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'a gardener said so on a day, and this names none';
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
     SET still_tending_said_on = p_on
   WHERE id = v_owned
     AND (still_tending_said_on IS NULL OR p_on > still_tending_said_on);
END;
$$;

REVOKE ALL ON FUNCTION set_still_tending(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_still_tending(uuid, date) TO authenticated;
