-- A plant can come back after an ending, and the app's own ending can wait for the gardener's answer.
-- decisions/0086

ALTER TABLE plantings
  ADD COLUMN ending_awaits_answer boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN plantings.ending_awaits_answer IS
  'True while the app ended this planting and the gardener has not yet said whether it really ended. Always false on a plant still growing.';

CREATE FUNCTION unend_planting(p_planting uuid, p_today date) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller   uuid := current_profile_id();
  v_status   planting_status;
  v_said     boolean;
  v_ended_at timestamptz;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'unend_planting needs a signed-in caller';
  END IF;
  IF p_today IS NULL THEN
    RAISE EXCEPTION 'a plant comes back on a day, and this names none';
  END IF;

  SELECT p.status, p.ending_said, p.ended_at
    INTO v_status, v_said, v_ended_at
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  IF v_status NOT IN ('harvested', 'failed', 'removed')
     OR NOT v_said
     OR v_ended_at IS NULL
     OR v_ended_at::date <> p_today
     OR p_today NOT BETWEEN (now() - interval '1 day')::date AND (now() + interval '1 day')::date
  THEN
    RETURN;
  END IF;

  UPDATE plantings
     SET status                = 'active',
         ended_at              = NULL,
         ending_said           = false,
         ended_on              = NULL,
         last_clear_night      = NULL,
         ending_awaits_answer  = false
   WHERE id = p_planting;
END;
$$;

REVOKE ALL ON FUNCTION unend_planting(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION unend_planting(uuid, date) TO authenticated;

CREATE FUNCTION resume_planting(p_planting uuid) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_status planting_status;
  v_said   boolean;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'resume_planting needs a signed-in caller';
  END IF;

  SELECT p.status, p.ending_said
    INTO v_status, v_said
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  IF v_status NOT IN ('harvested', 'failed') OR v_said THEN
    RETURN;
  END IF;

  UPDATE plantings
     SET status                = 'active',
         ended_at              = NULL,
         ended_on              = NULL,
         last_clear_night      = NULL,
         ending_awaits_answer  = false
   WHERE id = p_planting;
END;
$$;

REVOKE ALL ON FUNCTION resume_planting(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION resume_planting(uuid) TO authenticated;

CREATE FUNCTION set_ending_awaits_answer(p_planting uuid, p_awaits boolean) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_status planting_status;
  v_said   boolean;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_ending_awaits_answer needs a signed-in caller';
  END IF;
  IF p_awaits IS NULL THEN
    RAISE EXCEPTION 'an ending awaits an answer or it does not, and this names neither';
  END IF;

  SELECT p.status, p.ending_said
    INTO v_status, v_said
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  IF p_awaits AND (v_status NOT IN ('harvested', 'failed') OR v_said) THEN
    RETURN;
  END IF;

  UPDATE plantings
     SET ending_awaits_answer = p_awaits
   WHERE id = p_planting;
END;
$$;

REVOKE ALL ON FUNCTION set_ending_awaits_answer(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_ending_awaits_answer(uuid, boolean) TO authenticated;
