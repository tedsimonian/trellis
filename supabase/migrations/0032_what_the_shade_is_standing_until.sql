-- What the shade over a bed is standing until, and the column that keeps it.
--
-- `shade_up_until` is the fourth field `plantingSchema` states and no column
-- held. It is the same gap `0031_what_the_gardener_did_on_the_day.sql` closed
-- for the three beside it, and it is here in its own migration rather than in
-- that one because the field is a day later, not a day earlier: the heat rule
-- had nothing to read at all until then.
--
-- ---------------------------------------------------------------------------
-- What a lost answer costs.
-- ---------------------------------------------------------------------------
--
-- `ruleHeatProtect` asks a gardener to shade one crop in one container for a run
-- of hot days. Nothing recorded that they had, so the card was raised again the
-- next morning and the morning after, for as long as the run stayed in the
-- forecast. On the 2027 Minneapolis season one radish batch was handed
-- twenty-three cards in its life and eighteen of them were that one sentence,
-- and under the day's four-card cap each of them displaced a picking.
--
-- The window is half the answer and this is the other half. A heat card now runs
-- to the end of the spell rather than to the end of the day, so one unanswered
-- card stands for the whole spell and duplicate suppression stops a second. That
-- is enough wherever a job the gardener has answered still counts as open, which
-- is how the phone replays a season. It is not enough here: `readOpenTasks`
-- reads released tasks alone, so a completed card stops suppressing the moment
-- it is answered, and a scheduled pass would go straight back to asking every
-- morning. Measured on the season simulator, where an answered card also stops
-- suppressing at once: the window alone left a diligent gardener 78 cover cards
-- over one season, and the fact took it to 14.
--
-- ---------------------------------------------------------------------------
-- Why a column, and why an "until".
-- ---------------------------------------------------------------------------
--
-- One fact about the plant, so a column on it, which is the argument `0031`
-- makes for the three above and the same reason `planting_supply_marks` and
-- `planting_jobs_done` are tables and these are not.
--
-- Every other date on a planting records a day something happened. This records
-- the day the thing that happened stops being true, and that is what makes it
-- exact: shade cloth goes over a bed before a hot run and comes off when the
-- heat breaks, so the useful fact is not when it went up but how long it is up
-- for. The card already carries that number, because its window runs to the last
-- day the forecast had this crop above its own onset temperature, so the answer
-- writes the card's own last usable day here.
--
-- **So this is the one date on a planting that is deliberately in the future**,
-- and it is the one write on this road with no "cannot be after today" guard.
-- Every other one records something a gardener did, and a claim about tomorrow
-- would be a claim about a day that has not happened. A cloth standing until
-- Friday is exactly that claim and it is the whole point of the field.
--
-- Frost cover is deliberately not this field. Fleece comes off at dawn so the
-- plants get light and goes back on at dusk, so a frost card is one card per
-- night and there is nothing standing between two of them; `PUTS_SHADE_UP_BY_FAMILY`
-- in `@trellis/domain` is where that is said once and read from both ends.
--
-- ---------------------------------------------------------------------------
-- Why the two garden writes are untouched.
-- ---------------------------------------------------------------------------
--
-- `0031` had to replace `add_space` and `add_planting`, because a committed
-- fixture really does describe a bed whose plants were watered three days ago
-- and two trays part way through a hardening-off run. Nothing can describe a
-- plant that already has shade over it: shade goes up in answer to a card about
-- a plant that already stands in a bed, so a planting has none at the moment it
-- is created, whichever of the two writes created it. The setter below is
-- therefore the only door, and the `jsonb_to_record` lists in both those
-- functions are left alone rather than being given a key nothing would ever set.
--
-- ---------------------------------------------------------------------------
-- Who may write it.
-- ---------------------------------------------------------------------------
--
-- Nobody directly. `authenticated` already holds SELECT on `plantings` under row
-- level security and gains EXECUTE on one `SECURITY DEFINER` function, which is
-- the shape every client-writable thing in this schema has. No new grant on any
-- table.

ALTER TABLE plantings
  ADD COLUMN shade_up_until date;

COMMENT ON COLUMN plantings.shade_up_until IS
  'The last day the shade over this plant is standing, or null where none is up. An until rather than an on, and the one date on a planting that is deliberately in the future. Read by ruleHeatProtect in @trellis/task-engine, across every plant of one crop in one container, because the cloth is one sheet over a bed.';

-- ---------------------------------------------------------------------------
-- The day the shade is standing until.
-- ---------------------------------------------------------------------------
--
-- The settled answer travels, never the press, which is the rule every write on
-- this road keeps. The device folds its own append-only answer log into one day
-- and states that day, so a request that timed out and landed anyway costs
-- nothing and a later run carrying the same day costs nothing either.
--
-- **Forward only, and the furthest day wins**, which is `withShadeUp` in
-- `@trellis/domain` read off the database instead of off the device. A spell
-- already covered to Friday is not uncovered by a later answer about a card that
-- only reached Wednesday, so an answer log replayed in any order lands on one
-- day on both sides.
--
-- A repeat is answered by saying nothing rather than by refusing, which is what
-- makes a phone that was out of signal safe to retry. Ownership is checked
-- first, so a request naming somebody else's plant is still refused in the same
-- words one naming nothing gets; `SECURITY DEFINER` bypasses row level security,
-- so that check is made by hand and `search_path` is pinned.
--
-- Nothing here reads `plantings.status`, and neither does `set_planting_watered`
-- or `set_job_done`. The device is what decides whether an answer counts, and it
-- has already decided by the time the settled value travels.

CREATE FUNCTION set_planting_shade_up(p_planting uuid, p_until date) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_planting_shade_up needs a signed-in caller';
  END IF;
  IF p_until IS NULL THEN
    RAISE EXCEPTION 'shade stands until a day, and this names none';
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
     SET shade_up_until = p_until
   WHERE id = v_owned
     AND (shade_up_until IS NULL OR p_until > shade_up_until);
END;
$$;

REVOKE ALL ON FUNCTION set_planting_shade_up(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_planting_shade_up(uuid, date) TO authenticated;
