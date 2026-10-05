-- A plant moves to a container of any of the gardener's own spaces.
--
-- `set_planting_container` in 0042 moved a plant between containers of one
-- space and nowhere else. A gardener bringing a pot indoors for winter was
-- moving the plant to a different space, and the account had no way to follow.
--
-- This replaces it under the same name. The container now names the space: the
-- plant's `garden_space_id` is set from the container it lands in, so the two
-- columns still agree, which is what 0042 kept by finding the container
-- through the plant's own space.
--
-- Both rows are still found through the caller. The plant is reached through a
-- space the caller owns, and the destination container through a space the
-- caller owns, so a request naming another gardener's container finds nothing
-- and is refused in the same words as a container that does not exist (0018).
-- A container the gardener has taken out, or one in a space they have taken
-- out, is refused for the reason 0042 gives.
--
-- The plant's released, unanswered tasks move with it. The engine reads open
-- tasks one space at a time, so a card left behind would go unseen by the pass
-- for the plant's new space, which would release the same job again beside it.
-- A carried card that no longer fits the new place is closed by that pass,
-- through revalidation or expiry, with the diary line either already writes.
-- An answered task stays where it was answered.
--
-- A task's words never change (0005), and its space did not either. This lets
-- the space change on a released task and only to the space its plant now
-- stands in, so nothing else about a task can be moved.
--
-- It is idempotent, like every other setter here: it states where the plant
-- stands rather than a step.

CREATE OR REPLACE FUNCTION set_planting_container(p_planting uuid, p_container uuid) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_planting_container needs a signed-in caller';
  END IF;

  UPDATE plantings p
     SET garden_space_id = d.id,
         container_id = c.id
    FROM garden_spaces s, containers c, garden_spaces d
   WHERE p.id = p_planting
     AND s.id = p.garden_space_id
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL
     AND c.id = p_container
     AND c.archived_at IS NULL
     AND d.id = c.garden_space_id
     AND d.profile_id = v_caller
     AND d.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no planting and container with those identifiers';
  END IF;

  UPDATE tasks t
     SET garden_space_id = p.garden_space_id
    FROM plantings p
   WHERE p.id = p_planting
     AND t.planting_id = p.id
     AND t.status = 'released'
     AND t.garden_space_id IS DISTINCT FROM p.garden_space_id;
END;
$$;

CREATE OR REPLACE FUNCTION tasks_status_only() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (to_jsonb(OLD) - 'status' - 'status_changed_at' - 'garden_space_id')
     IS DISTINCT FROM
     (to_jsonb(NEW) - 'status' - 'status_changed_at' - 'garden_space_id') THEN
    RAISE EXCEPTION 'tasks are immutable: only status and status_changed_at may change';
  END IF;
  IF NEW.garden_space_id IS DISTINCT FROM OLD.garden_space_id
     AND (OLD.status <> 'released'
          OR NEW.status <> 'released'
          OR NEW.garden_space_id IS DISTINCT FROM
             (SELECT p.garden_space_id FROM plantings p WHERE p.id = NEW.planting_id)) THEN
    RAISE EXCEPTION 'a task changes space only to follow its released plant';
  END IF;
  RETURN NEW;
END;
$$;
