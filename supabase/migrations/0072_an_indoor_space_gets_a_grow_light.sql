-- A grow light is hardware, and like a thermometer it can arrive after the
-- space does, so an indoor gardener can say they have one.
--
-- It refuses a space that is not indoors, as `set_greenhouse_thermometer` in
-- `0040_what_a_space_lets_you_change.sql` refuses one with no greenhouse.

CREATE FUNCTION set_space_grow_light(p_space uuid, p_grow_light grow_light)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_space_grow_light needs a signed-in caller';
  END IF;
  IF p_grow_light IS NULL THEN
    RAISE EXCEPTION 'a space has a grow light or it has none, and this says neither';
  END IF;

  SELECT s.id INTO v_owned
    FROM garden_spaces s
   WHERE s.id = p_space
     AND s.exposure = 'indoor'
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no indoor space with that identifier';
  END IF;

  UPDATE garden_spaces
     SET grow_light = p_grow_light
   WHERE id = v_owned;
END;
$$;

REVOKE ALL ON FUNCTION set_space_grow_light(uuid, grow_light) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_space_grow_light(uuid, grow_light) TO authenticated;
