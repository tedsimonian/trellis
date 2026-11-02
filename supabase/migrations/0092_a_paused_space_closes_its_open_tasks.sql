-- Pausing a space, or one container in it, closes the tasks that were open there.
--
-- The phone already drops a paused space's cards from the day list, so the
-- gardener who pauses sees them go. The account did not: a resting space
-- proposes nothing, which also means the engine never looks at it again, so the
-- cards released before the pause stayed `released` for ever. This file makes
-- the account say what the phone says.
--
-- `0091_enum_catchup.sql` adds `space_rested` to `status_reason`. A new label
-- cannot be used in the transaction that adds it, which is why this is a second
-- file and not part of that one.
--
-- ---------------------------------------------------------------------------
-- How a task is closed.
-- ---------------------------------------------------------------------------
--
-- Through `set_task_status`, the only way a task moves. The gardener is the one
-- who paused, so the actor is `user`, and `0046` makes that the right shape: a
-- gardener's cancellation carries no diary lines and files no diary entry. The
-- `task_status_events` row is the record, and it names `space_rested`.
--
-- Only `released` tasks. A task the gardener has already answered is terminal,
-- and an answer is never replaced or withdrawn.
--
-- ---------------------------------------------------------------------------
-- What this leaves alone.
-- ---------------------------------------------------------------------------
--
-- Starting again closes nothing and restores nothing. The engine proposes for
-- the space again from its next pass.
--
-- `record_rest_while_away` is not changed. The product, not the gardener, chose
-- that rest, and a gardener who has not opened the app for a whole season holds
-- no open tasks worth closing.

CREATE FUNCTION close_open_tasks_of_rested(p_space uuid, p_container uuid) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_task   record;
  v_detail text := CASE
    WHEN p_container IS NULL THEN 'you paused this space'
    ELSE 'you paused this container'
  END;
BEGIN
  FOR v_task IN
    SELECT t.id
      FROM tasks t
      LEFT JOIN plantings p ON p.id = t.planting_id
     WHERE t.garden_space_id = p_space
       AND t.status = 'released'
       AND (p_container IS NULL OR p.container_id = p_container)
  LOOP
    PERFORM set_task_status(
      v_task.id,
      'cancelled',
      'user',
      'space_rested',
      v_detail,
      now()
    );
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION close_open_tasks_of_rested(uuid, uuid) FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- The two doors that pause.
-- ---------------------------------------------------------------------------
--
-- Replaced in place, unchanged in every other respect. Only a pause closes
-- tasks: a null day starts the space or container again.

CREATE OR REPLACE FUNCTION set_space_resting(p_space uuid, p_since date) RETURNS void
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
     SET resting_since        = p_since,
         rested_while_away_on = NULL
   WHERE id = v_owned;

  IF p_since IS NOT NULL THEN
    PERFORM close_open_tasks_of_rested(v_owned, NULL);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION set_container_resting(p_container uuid, p_since date) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
  v_space  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_container_resting needs a signed-in caller';
  END IF;
  IF p_since > CURRENT_DATE THEN
    RAISE EXCEPTION 'a container cannot have been rested on a day that has not happened';
  END IF;

  SELECT c.id, c.garden_space_id INTO v_owned, v_space
    FROM containers c
    JOIN garden_spaces s ON s.id = c.garden_space_id
   WHERE c.id = p_container
     AND c.archived_at IS NULL
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no container with that identifier';
  END IF;

  UPDATE containers
     SET resting_since = p_since
   WHERE id = v_owned;

  IF p_since IS NOT NULL THEN
    PERFORM close_open_tasks_of_rested(v_space, v_owned);
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- What was paused before this file.
-- ---------------------------------------------------------------------------
--
-- Closed once here, the same way a pause now closes them. A rest the product
-- recorded while the gardener was away is left alone, as above.

DO $migration$
DECLARE
  v_rested record;
BEGIN
  FOR v_rested IN
    SELECT s.id AS space_id, NULL::uuid AS container_id
      FROM garden_spaces s
     WHERE s.resting_since IS NOT NULL
       AND s.rested_while_away_on IS NULL
       AND s.archived_at IS NULL
    UNION ALL
    SELECT c.garden_space_id, c.id
      FROM containers c
      JOIN garden_spaces s ON s.id = c.garden_space_id
     WHERE c.resting_since IS NOT NULL
       AND c.archived_at IS NULL
       AND s.archived_at IS NULL
  LOOP
    PERFORM close_open_tasks_of_rested(v_rested.space_id, v_rested.container_id);
  END LOOP;
END;
$migration$;
