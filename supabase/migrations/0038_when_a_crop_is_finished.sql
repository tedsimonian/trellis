-- What the product saw before it asks whether a crop is finished, and the two
-- columns that keep it.
--
-- The captain's decision of 24 August 2026, drawn in full by
-- `voice-is-it-finished.html`: some crops have no ending the product can work
-- out on its own, so it asks the gardener, and on yes it stops planning for the
-- plant and offers to take it out as well.
--
-- ---------------------------------------------------------------------------
-- What the absence cost.
-- ---------------------------------------------------------------------------
--
-- Two radish sowings started in April 2027 were still `active` in April 2028,
-- standing at their harvest stage and still being handed watering, ready-check
-- and heat-protection cards every morning of both seasons. A radish is
-- `lift_whole`, so one picking would end it and nobody ever answered one, and it
-- is `hardy` at every stage, so the first autumn frost that ends a tomato never
-- reaches it. Nothing anywhere in the product could stop it, and a garden that
-- never ends its plants grows without limit: the same measurement reached five
-- hundred and twenty-four plants in two containers, four hundred and forty of
-- them dead radish, every one of them planned for every morning.
--
-- ---------------------------------------------------------------------------
-- Why two columns, and why not a table.
-- ---------------------------------------------------------------------------
--
-- Both are one fact about one plant, which is the argument
-- `0031_what_the_gardener_did_on_the_day.sql` makes for the three beside them
-- and the same reason `planting_supply_marks` and `planting_jobs_done` are
-- tables and these are not: a plant carries an answer per supply and per job and
-- both of those vocabularies grow, while a plant has been out for once with
-- nothing to pick some number of times and was last said to have more to come on
-- one day.
--
-- **The count is stored rather than counted off the answer log**, and that is
-- the one place this departs from the design card's own account of itself. The
-- card says the triggers are read off figures the product already keeps, which
-- is true of a phone: the answer log is on the device. It is not true of the
-- scheduled pass, where `GenerationContext` carries no answers at all, and it is
-- not true of a second handset. The account is the only thing both can read, so
-- the count travels the way the hardening-off run's count already does.
--
-- ---------------------------------------------------------------------------
-- Why the day the gardener said there was more to come is kept.
-- ---------------------------------------------------------------------------
--
-- Because saying no has to mean something. "A gardener who says a crop is still
-- going and is asked again three days later has been told the product was not
-- listening." It is one date moving one way, the shape every answer of this kind
-- in this schema takes, and it is what silences the trigger that reads the
-- record's own picking period: the calendar has nothing further to say about a
-- crop the gardener has already contradicted it about. The empty-handed run is
-- what can still ask, and it starts again from nought.
--
-- ---------------------------------------------------------------------------
-- Who may write them.
-- ---------------------------------------------------------------------------
--
-- Nobody directly. `authenticated` already holds SELECT on `plantings` under row
-- level security and gains EXECUTE on two `SECURITY DEFINER` functions, which is
-- the shape every client-writable thing in this schema has. No new grant on any
-- table, and nothing here writes `plantings.status`: the ending itself travels
-- through `end_planting`, which `0029_a_planting_can_end.sql` already wrote, and
-- taking the plant out travels through `remove_planting` from
-- `0037_before_something_is_gone.sql`.

ALTER TABLE plantings
  ADD COLUMN empty_handed_pickings integer NOT NULL DEFAULT 0
    CONSTRAINT empty_handed_pickings_is_a_count CHECK (empty_handed_pickings >= 0),
  ADD COLUMN still_picking_said_on date;

COMMENT ON COLUMN plantings.empty_handed_pickings IS
  'How many picking jobs in a row the gardener answered "I did not", which on a picking job means they went out and there was nothing to pick. Three of them is one of the two triggers for asking whether the crop is finished; see EMPTY_HANDED_PICKINGS_BEFORE_ASKING in @trellis/task-engine. In a row, so a picking that found something puts it back to nought.';

COMMENT ON COLUMN plantings.still_picking_said_on IS
  'The day the gardener last answered "There is more to come", or null where they never have. One date moving one way, and what stops the published picking period asking the same question again.';

-- ---------------------------------------------------------------------------
-- How many times the gardener came back empty handed.
-- ---------------------------------------------------------------------------
--
-- The settled count travels, never the press, which is the rule every write on
-- this road keeps: the device folds its own append-only answer log into one
-- figure and states it, so a request that timed out and landed anyway costs
-- nothing and a later run carrying the same figure costs nothing either.
--
-- **It is deliberately not forward only**, which is where it parts from
-- `set_planting_watered` and `set_planting_shade_up` beside it. Those answer
-- "how long has it been" and "how long is it up for", and both only ever move
-- one way. This is a run in a row, so a picking the gardener really picked
-- something on genuinely takes it back to nought, and a guard that refused to go
-- down would leave a crop between flushes counted as a crop that had stopped.
-- It is therefore the same shape as `set_planting_quantity`, which states a
-- settled figure and carries the same cost: two handsets answering at once
-- settle on whichever request the account applied last.
--
-- Ownership is checked first, so a request naming somebody else's plant is
-- refused in the same words one naming nothing gets; `SECURITY DEFINER` bypasses
-- row level security, so that check is made by hand and `search_path` is pinned.

CREATE FUNCTION set_planting_empty_handed_pickings(p_planting uuid, p_count integer) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_planting_empty_handed_pickings needs a signed-in caller';
  END IF;
  IF p_count IS NULL OR p_count < 0 THEN
    RAISE EXCEPTION 'an empty-handed run is a count of trips out, and this names none';
  END IF;

  SELECT p.id INTO v_owned
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  UPDATE plantings
     SET empty_handed_pickings = p_count
   WHERE id = v_owned;
END;
$$;

REVOKE ALL ON FUNCTION set_planting_empty_handed_pickings(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_planting_empty_handed_pickings(uuid, integer) TO authenticated;

-- ---------------------------------------------------------------------------
-- The day the gardener said there was more to come.
-- ---------------------------------------------------------------------------
--
-- **Forward only, and the later day wins**, which is `withMorePickingToCome` in
-- `@trellis/domain` read off the database instead of off the device, so an
-- answer log replayed in any order lands on one day on both sides. A repeat is
-- answered by saying nothing rather than by refusing, which is what makes a
-- phone that was out of signal safe to retry.
--
-- It puts the empty-handed run back to nought in the same statement, because the
-- gardener has just said the crop is still going: the trips out that produced
-- the question have been answered, and counting them again would ask the same
-- question twice off the same evidence. One statement rather than two calls, so
-- a handset that lost signal between them cannot leave the account holding the
-- day and the run that contradicts it.
--
-- The day cannot be after today, which is the guard every other answer about
-- something that already happened keeps. `set_planting_shade_up` is the one
-- exception on this road and says why: a cloth standing until Friday is a claim
-- about a day that has not happened, and it is the whole point of that field.

CREATE FUNCTION set_planting_still_picking(p_planting uuid, p_on date) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_planting_still_picking needs a signed-in caller';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'an answer about a crop still picking names the day it was given, and this names none';
  END IF;
  IF p_on > (now() AT TIME ZONE 'utc')::date THEN
    RAISE EXCEPTION 'that day has not happened yet';
  END IF;

  SELECT p.id INTO v_owned
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  UPDATE plantings
     SET still_picking_said_on = p_on,
         empty_handed_pickings = 0
   WHERE id = v_owned
     AND (still_picking_said_on IS NULL OR p_on > still_picking_said_on);
END;
$$;

REVOKE ALL ON FUNCTION set_planting_still_picking(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_planting_still_picking(uuid, date) TO authenticated;
