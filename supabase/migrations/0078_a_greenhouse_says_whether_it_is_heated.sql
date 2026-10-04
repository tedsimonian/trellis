-- A greenhouse says whether it is heated, without a set point.
--
-- Setup now asks "Is it heated?" and nothing more, so a heated house can arrive
-- with no number. `set_point_iff_heated` refused that. The set point stays
-- optional for a heated house and is still refused for an unheated one, where
-- it would mean nothing. Which dates a heater changes is in decisions/0042.

ALTER TABLE greenhouse_profiles DROP CONSTRAINT set_point_iff_heated;

ALTER TABLE greenhouse_profiles ADD CONSTRAINT set_point_only_when_heated CHECK (
  heating <> 'none' OR heater_set_point_c IS NULL
);

-- ---------------------------------------------------------------------------
-- Whether it is heated, changed after setup.
-- ---------------------------------------------------------------------------
--
-- The same shape as `set_greenhouse_thermometer` in `0040_what_a_space_lets_you_change.sql`.
-- Turning the heater off clears any set point, which the constraint above would refuse to keep.

CREATE FUNCTION set_greenhouse_heating(p_space uuid, p_heating greenhouse_heating)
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
    RAISE EXCEPTION 'set_greenhouse_heating needs a signed-in caller';
  END IF;
  IF p_heating IS NULL THEN
    RAISE EXCEPTION 'a house is heated or it is not, and this says neither';
  END IF;

  SELECT g.garden_space_id INTO v_owned
    FROM greenhouse_profiles g
    JOIN garden_spaces s ON s.id = g.garden_space_id
   WHERE g.garden_space_id = p_space
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no space under glass with that identifier';
  END IF;

  UPDATE greenhouse_profiles
     SET heating = p_heating,
         heater_set_point_c = CASE WHEN p_heating = 'none' THEN NULL ELSE heater_set_point_c END
   WHERE garden_space_id = v_owned;
END;
$$;

REVOKE ALL ON FUNCTION set_greenhouse_heating(uuid, greenhouse_heating) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_greenhouse_heating(uuid, greenhouse_heating) TO authenticated;
