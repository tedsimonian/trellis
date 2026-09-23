-- A container whose depth nobody has said. Why a gardener may finish setup
-- without one: decisions/0033.

ALTER TABLE containers
  ALTER COLUMN depth_cm DROP NOT NULL;

ALTER TABLE containers
  DROP CONSTRAINT a_band_states_its_own_figure;

ALTER TABLE containers
  ADD CONSTRAINT a_band_states_its_own_figure CHECK (
    (depth_band IS NULL OR depth_cm IS NOT NULL)
    AND (length_band IS NULL OR length_cm IS NOT NULL)
    AND (width_band IS NULL OR width_cm IS NOT NULL)
  );

CREATE OR REPLACE FUNCTION set_container_size(
  p_container   uuid,
  p_depth_cm    real,
  p_depth_band  container_depth_band,
  p_length_cm   real,
  p_length_band container_length_band,
  p_width_cm    real,
  p_width_band  container_length_band,
  p_volume_l    real
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_container_size needs a signed-in caller';
  END IF;
  IF p_depth_cm <= 0 THEN
    RAISE EXCEPTION 'a depth a plant can root in is more than nothing';
  END IF;
  IF (p_depth_band IS NOT NULL AND p_depth_cm IS NULL)
     OR (p_length_band IS NOT NULL AND p_length_cm IS NULL)
     OR (p_width_band IS NOT NULL AND p_width_cm IS NULL) THEN
    RAISE EXCEPTION 'a container answered a band states the figure that band means';
  END IF;

  SELECT c.id INTO v_owned
    FROM containers c
    JOIN garden_spaces s ON s.id = c.garden_space_id
   WHERE c.id = p_container
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL
     AND c.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no container with that identifier';
  END IF;

  UPDATE containers
     SET depth_cm    = p_depth_cm,
         depth_band  = p_depth_band,
         length_cm   = p_length_cm,
         length_band = p_length_band,
         width_cm    = p_width_cm,
         width_band  = p_width_band,
         volume_l    = p_volume_l
   WHERE id = v_owned;
END;
$$;
