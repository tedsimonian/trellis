-- An ending the gardener said.
--
-- `ended_at` is written for every ending, but only some of them are the
-- gardener's own word: the plant screen's "It died", "I pulled it out" and
-- "It's finished". A picking check-in's "finished" and the autumn frost end a
-- plant too, and send the day the plant reached its stage rather than a day
-- anyone named. A restored phone reads this column to tell the two apart, so a
-- diary line that says "You told me" is only ever written for what was told.
--
-- False on every row written before this existed, because none of them was
-- said through the plant screen: it did not exist.

ALTER TABLE plantings
  ADD COLUMN ending_said boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN plantings.ending_said IS
  'True where the gardener said this planting ended, and ended_at is the day they named.';

-- ---------------------------------------------------------------------------
-- The one write, carrying the new column.
-- ---------------------------------------------------------------------------
--
-- The body is reproduced from `0029_a_planting_can_end.sql` with `p_said`
-- added and written. Nothing else moves. The default keeps a caller that
-- names three arguments working.

DROP FUNCTION end_planting(uuid, planting_status, timestamptz);

CREATE FUNCTION end_planting(
  p_planting uuid,
  p_status   planting_status,
  p_on       timestamptz,
  p_said     boolean DEFAULT false
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_status planting_status;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'end_planting needs a signed-in caller';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('harvested', 'failed', 'removed') THEN
    RAISE EXCEPTION 'a planting ends harvested, failed or removed';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'a planting ended on a day, and this names none';
  END IF;
  IF p_on::date > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'nothing can have ended after today';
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

  IF v_status <> 'active' THEN
    RAISE EXCEPTION 'a plant that is not in the ground has not ended';
  END IF;

  UPDATE plantings
     SET status      = p_status,
         ended_at    = p_on,
         ending_said = coalesce(p_said, false)
   WHERE id = p_planting;
END;
$$;

REVOKE ALL ON FUNCTION end_planting(uuid, planting_status, timestamptz, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION end_planting(uuid, planting_status, timestamptz, boolean) TO authenticated;
