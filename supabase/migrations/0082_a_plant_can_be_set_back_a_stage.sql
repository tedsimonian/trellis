-- A plant can be set back to an earlier stage.
--
-- `advance_planting_stage` in 0026 refused to move a plant backwards, so a
-- plant the phone had projected too far ahead could never be corrected on the
-- account: the gardener said Seedling and the account stayed on Flowering.
--
-- This replaces it under the same name and signature. It now states where the
-- plant stands, as every other setter here does, and writes whatever stage and
-- day it is told. Only a repeat writes nothing: the same stage entered on the
-- same day. A phone with no signal sends again when it has one, and the send
-- that already landed has to leave the outbox.
--
-- Standing on the same stage with a new day is a write, because the day a plant
-- entered its stage is what the engine counts from. A seedling projected into
-- flowering by an old entry day is corrected by a later one.
--
-- Everything else 0026 refuses is still refused: a caller who is not signed in,
-- a plant that is not the caller's or sits in a space they have taken out, a
-- plant that is not in the ground, and a day after today. Each correction adds
-- a `planting_stage_events` row, backwards ones included, because that table
-- is the record of where the plant has stood.
--
-- No task is touched here. The engine plans from `current_stage_key` and
-- `stage_entered_at`, so its next pass raises the earlier stage's jobs, and a
-- released card for a later stage closes the way any card that no longer fits
-- does, through revalidation or expiry with the diary line either writes
-- (0081 says the same of a moved plant's cards).

CREATE OR REPLACE FUNCTION advance_planting_stage(
  p_planting uuid,
  p_to       stage_key,
  p_on       timestamptz
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller  uuid := current_profile_id();
  v_from    stage_key;
  v_entered timestamptz;
  v_status  planting_status;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'advance_planting_stage needs a signed-in caller';
  END IF;
  IF p_to IS NULL THEN
    RAISE EXCEPTION 'a plant reached a stage, and this names none';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'a plant reached a stage on a day, and this names none';
  END IF;
  IF p_on::date > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'nobody can have looked at a plant after today';
  END IF;

  SELECT p.current_stage_key, p.stage_entered_at, p.status
    INTO v_from, v_entered, v_status
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  IF v_status <> 'active' THEN
    RAISE EXCEPTION 'a plant that is not in the ground has not reached a stage';
  END IF;

  IF p_to = v_from AND p_on = v_entered THEN
    RETURN;
  END IF;

  UPDATE plantings
     SET current_stage_key = p_to,
         stage_entered_at  = p_on
   WHERE id = p_planting;

  INSERT INTO planting_stage_events (planting_id, from_stage, to_stage, actor, effective_at)
       VALUES (p_planting, v_from, p_to, 'user', p_on);
END;
$$;

REVOKE ALL ON FUNCTION advance_planting_stage(uuid, stage_key, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION advance_planting_stage(uuid, stage_key, timestamptz) TO authenticated;
