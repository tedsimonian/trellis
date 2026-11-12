-- A gardener can change a container's type, inside its kind.

CREATE FUNCTION set_container_type(p_container uuid, p_type container_type) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_kind   container_kind;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_container_type needs a signed-in caller';
  END IF;
  IF p_type IS NULL THEN
    RAISE EXCEPTION 'a container type that is changed is changed to something';
  END IF;

  SELECT c.kind INTO v_kind
    FROM containers c
    JOIN garden_spaces s ON s.id = c.garden_space_id
   WHERE c.id = p_container
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL
     AND c.archived_at IS NULL;
  IF v_kind IS NULL THEN
    RAISE EXCEPTION 'this gardener has no container with that identifier';
  END IF;

  IF NOT (
    (v_kind = 'container' AND p_type IN ('pot', 'tub', 'tray', 'grow_bag'))
    OR (v_kind = 'plot' AND p_type IN ('ground', 'raised_bed'))
  ) THEN
    RAISE EXCEPTION 'a container type belongs to its kind, and % does not belong to %', p_type, v_kind;
  END IF;

  UPDATE containers
     SET type = p_type
   WHERE id = p_container;
END;
$$;

REVOKE ALL ON FUNCTION set_container_type(uuid, container_type) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_container_type(uuid, container_type) TO authenticated;
