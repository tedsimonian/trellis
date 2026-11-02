-- A removed plant that had already ended stays removed.
--
-- A plant that died or was finished stays in its container, dimmed, and the
-- gardener can now remove it. `remove_planting` in 0037 answered a plant that
-- was already harvested or failed without writing, so the removal held on the
-- phone and the plant came back after a restore from the account.
--
-- A harvested or failed plant is now written as removed. It keeps the day it
-- ended, because an ending is not amended. A removed plant is still answered
-- without a second write, so asking again is safe.
--
-- `archive_container` in 0037 and 0071 still leaves an ended plant as it was:
-- the container goes beyond reach and takes the plant out of sight with it.

CREATE OR REPLACE FUNCTION remove_planting(p_planting uuid, p_on timestamptz) RETURNS void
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

  IF v_status = 'removed' THEN
    RETURN;
  END IF;

  UPDATE plantings
     SET status   = 'removed',
         ended_at = COALESCE(ended_at, p_on)
   WHERE id = p_planting;
END;
$$;
