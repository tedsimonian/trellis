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
-- Tasks already released stay with the space they were released in. The plan
-- for what is still to come is read against the plant's space when the engine
-- next runs, so it follows the plant.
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
END;
$$;
