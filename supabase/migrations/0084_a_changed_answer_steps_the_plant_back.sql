-- A changed answer steps the plant back on the account too.
--
-- A gardener can change a Done they gave today to Not today or Didn't do it:
-- decision 0048. The phone puts the plant back as it was before the Done, and
-- the account has to follow it. Three of the writes a Done travels through only
-- ever move forward, and are right to for the reason each gives:
-- `set_planting_sown` in 0023, `set_job_done` in 0030 and
-- `set_planting_watered` in 0031. A step back is a different act, so each has
-- its own function here rather than a widened one. A second phone still sends
-- its own older state forward, and that must never pull the account back.
--
-- Only a phone that saw the plant move forward and then saw the answer taken
-- back sends these. A repeat writes nothing, so a phone with no signal can send
-- again. Ownership is checked by hand as everywhere else, because SECURITY
-- DEFINER bypasses row level security.
--
-- A succession batch the changed answer had sown is taken out through
-- `remove_planting` in 0037, which needs nothing new.

-- ---------------------------------------------------------------------------
-- 1. A seed that did not go into the ground after all.
-- ---------------------------------------------------------------------------
--
-- The plant goes back to `planned` on the stage and day the phone holds for it.
-- Only an `active` plant moves. One already planned, or one that has since
-- ended, is answered without a write. A stage that moves adds a
-- `planting_stage_events` row, because 0083 keeps that table as the record of
-- where the plant stood.

CREATE FUNCTION set_planting_unsown(
  p_planting uuid,
  p_stage    stage_key,
  p_on       timestamptz
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_from   stage_key;
  v_status planting_status;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_planting_unsown needs a signed-in caller';
  END IF;
  IF p_stage IS NULL OR p_on IS NULL THEN
    RAISE EXCEPTION 'a plant waits on a stage from a day, and this names none';
  END IF;
  IF p_on::date > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'a plant cannot wait on a stage from after today';
  END IF;

  SELECT p.current_stage_key, p.status
    INTO v_from, v_status
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  IF v_status <> 'active' THEN
    RETURN;
  END IF;

  UPDATE plantings
     SET status            = 'planned',
         started_at        = NULL,
         current_stage_key = p_stage,
         stage_entered_at  = p_on
   WHERE id = p_planting;

  IF v_from IS DISTINCT FROM p_stage THEN
    INSERT INTO planting_stage_events (planting_id, from_stage, to_stage, actor, effective_at)
         VALUES (p_planting, v_from, p_stage, 'user', p_on);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION set_planting_unsown(uuid, stage_key, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_planting_unsown(uuid, stage_key, timestamptz) TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. A job that was not done after all.
-- ---------------------------------------------------------------------------

CREATE FUNCTION unset_job_done(p_planting uuid, p_template text) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'unset_job_done needs a signed-in caller';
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

  DELETE FROM planting_jobs_done
   WHERE planting_id = v_owned
     AND template_id = p_template;
END;
$$;

REVOKE ALL ON FUNCTION unset_job_done(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION unset_job_done(uuid, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. A watering that did not happen after all.
-- ---------------------------------------------------------------------------
--
-- The day goes back to the one the phone holds, or to null where the plant had
-- never been watered. It only ever moves the day back, never forward.

CREATE FUNCTION set_planting_watered_back(p_planting uuid, p_on date) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_planting_watered_back needs a signed-in caller';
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
     SET last_watered_on = p_on
   WHERE id = v_owned
     AND last_watered_on IS NOT NULL
     AND (p_on IS NULL OR p_on < last_watered_on);
END;
$$;

REVOKE ALL ON FUNCTION set_planting_watered_back(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_planting_watered_back(uuid, date) TO authenticated;
