-- The last container in a space can be taken out.
--
-- `0037_before_something_is_gone.sql` refused it, and left the gardener with a
-- bed they could neither empty nor delete. A space with no container is a
-- space the gardener adds one to, so `archive_container` no longer counts what
-- is left. The body is reproduced from 0037 with that refusal removed and
-- nothing else moved, so `CREATE OR REPLACE` is enough.

CREATE OR REPLACE FUNCTION archive_container(p_container uuid, p_on timestamptz) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_space uuid;
  v_archived timestamptz;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'archive_container needs a signed-in caller';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'a container came out on a day, and this names none';
  END IF;
  IF p_on::date > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'nothing can have come out after today';
  END IF;

  SELECT c.garden_space_id, c.archived_at INTO v_space, v_archived
    FROM containers c
    JOIN garden_spaces s ON s.id = c.garden_space_id
   WHERE c.id = p_container
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no container with that identifier';
  END IF;
  IF v_archived IS NOT NULL THEN
    RETURN;
  END IF;

  UPDATE plantings
     SET status   = 'removed',
         ended_at = p_on
   WHERE container_id = p_container
     AND status NOT IN ('harvested', 'failed', 'removed');

  UPDATE containers
     SET archived_at = now()
   WHERE id = p_container;
END;
$$;
