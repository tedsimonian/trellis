ALTER TABLE plantings
  ADD COLUMN ended_on_seen boolean NOT NULL DEFAULT false;

DROP FUNCTION end_planting(uuid, planting_status, timestamptz, boolean, date, date);

CREATE FUNCTION end_planting(
  p_planting         uuid,
  p_status           planting_status,
  p_on               timestamptz,
  p_said             boolean DEFAULT false,
  p_ended_on         date DEFAULT NULL,
  p_last_clear_night date DEFAULT NULL,
  p_ended_on_seen    boolean DEFAULT false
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
    UPDATE plantings
       SET ended_on_seen    = CASE WHEN ended_on IS NULL THEN coalesce(p_ended_on_seen, false) ELSE ended_on_seen END,
           ended_on         = coalesce(ended_on, p_ended_on),
           last_clear_night = coalesce(last_clear_night, p_last_clear_night)
     WHERE id = p_planting;
    RETURN;
  END IF;

  IF v_status <> 'active' THEN
    RAISE EXCEPTION 'a plant that is not in the ground has not ended';
  END IF;

  UPDATE plantings
     SET status           = p_status,
         ended_at         = p_on,
         ending_said      = coalesce(p_said, false),
         ended_on         = p_ended_on,
         ended_on_seen    = coalesce(p_ended_on_seen, false),
         last_clear_night = p_last_clear_night
   WHERE id = p_planting;
END;
$$;

REVOKE ALL ON FUNCTION end_planting(uuid, planting_status, timestamptz, boolean, date, date, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION end_planting(uuid, planting_status, timestamptz, boolean, date, date, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION unend_planting(p_planting uuid, p_today date) RETURNS void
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
         ended_on_seen         = false,
         last_clear_night      = NULL,
         ending_awaits_answer  = false
   WHERE id = p_planting;
END;
$$;

CREATE OR REPLACE FUNCTION resume_planting(p_planting uuid) RETURNS void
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
         ended_on_seen         = false,
         last_clear_night      = NULL,
         ending_awaits_answer  = false
   WHERE id = p_planting;
END;
$$;
