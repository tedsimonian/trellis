-- What a garden space lets a gardener change, and the write path for each.
--
-- The captain settled the split on 24 August 2026: anything the task generator
-- reads to decide **what** to grow and **when** is fixed for the life of the
-- space, and everything else can change whenever the gardener likes. Three facts
-- are fixed, so this migration gives none of them a setter: where the bed is,
-- whether it is under cover, and which way it faces. A bed somewhere else, under
-- glass, or facing another way is a new bed.
--
-- Four things are changeable and had no write path at all. Each gets one here,
-- in the idiom every other client write on this road already keeps.
--
-- ---------------------------------------------------------------------------
-- How much sun the bed gets.
-- ---------------------------------------------------------------------------
--
-- `garden-space-settings.html` puts this row directly above the three that state
-- why they cannot change, and its own caption says why the pair belongs that way
-- round: the compass aspect is the product's first guess at the sun, and this
-- row is the gardener correcting that guess. Things grow and fences go up, so
-- the guess goes stale in a way the bearing never does.
--
-- Two columns rather than one, because onboarding asks the question once and
-- writes both: `sun_hours_estimate` is the figure, and `shade_level` is what the
-- gardener called it. Splitting them across two functions would let a bed hold a
-- figure and a word that disagree.
--
-- ---------------------------------------------------------------------------
-- What the gardener has fitted in a greenhouse.
-- ---------------------------------------------------------------------------
--
-- A thermometer and a set of vents are hardware, and hardware arrives after the
-- house does. Both are read by the engine, and both make it speak more
-- precisely rather than differently: `GREENHOUSE_SUNNY_DAY_FRACTION` and the two
-- minimum-rise figures in `@trellis/domain` take the cautious end of the
-- published band where a house has a thermometer, because the gardener can then
-- correct the engine, and the other end where it has nothing to read.
--
-- So these are changeable and the exposure above them is not, which looks like a
-- contradiction and is not: fitting a thermometer tells the product something
-- truer about a house it already plans correctly, while moving a bed under glass
-- would be a different plan for a different bed.
--
-- Two functions rather than one, unlike the sun, because they really are two
-- pieces of hardware fitted on two different days and neither implies the other.
--
-- ---------------------------------------------------------------------------
-- What is in the bed to plant in.
-- ---------------------------------------------------------------------------
--
-- `garden-containers.html` gives a container its own screen with its size, its
-- count and its label on it, and puts an "Add a container" control at the foot
-- of the list. Removing one is `archive_container` in
-- `0037_before_something_is_gone.sql`, whether it is already filled is
-- `set_container_already_filled` in `0036`, and its label is `set_container_label`
-- in `0025`, so what is missing is adding one and changing its size and count.
--
-- **The container's kind is deliberately not changeable**, and the card says so
-- in the gardener's own words: "A container of another kind is another
-- container." A kind decides which fills the container may hold and whether
-- anything can root in it at all, so changing it would silently invalidate every
-- planting standing in it.
--
-- **How long and how wide a container is had never been kept.** Onboarding asks
-- both, multiplies them by the depth into `volume_l`, and throws the two answers
-- away, so nothing could state a size back to a gardener and nothing could let
-- them correct one: a bed answered as four metres by one could only ever be read
-- as a volume. `length_cm` and `width_cm` are those two answers, kept.
--
-- Nullable, because they are genuinely absent rather than zero. Every container
-- written before this migration has no answer, and a pot or a grow bag is never
-- asked either, since neither is a box a length and a width describe. That is
-- the same reading `already_filled` takes in `0036`: null is nobody having said,
-- and the surface that states a size says what it knows rather than guessing.
--
-- `volume_l` is still written by the caller rather than computed here. It is the
-- figure the crop suitability gate reads, `bedVolumeLitres` in `@trellis/domain`
-- is the one derivation of it, and putting a second one in SQL would be two
-- definitions of what a bed holds.
--
-- `add_container` takes one `jsonb` document for the reason `add_planting` does:
-- `@trellis/db/garden` already builds a container's columns from the same domain
-- container, and a parameter list here would be a second mapping of that shape
-- to keep in step. It answers the identity it minted, because the device has to
-- write that down before it can address the row again.
--
-- ---------------------------------------------------------------------------
-- Who may write any of it.
-- ---------------------------------------------------------------------------
--
-- Nobody directly. `SECURITY DEFINER` with a pinned `search_path`, granted to
-- `authenticated` alone, ownership re-checked by hand in one predicate, and a
-- request naming somebody else's row refused in the same words one naming
-- nothing gets. No new grant on any table, and no new table.

-- ---------------------------------------------------------------------------
-- The two answers a container's size was built from.
-- ---------------------------------------------------------------------------

ALTER TABLE containers
  ADD COLUMN length_cm real CHECK (length_cm > 0),
  ADD COLUMN width_cm  real CHECK (width_cm > 0);

COMMENT ON COLUMN containers.length_cm IS
  'How long the gardener said one of these is, in centimetres, or null where nobody was asked. A pot and a grow bag are never asked, and neither was any container described before 24 August 2026.';
COMMENT ON COLUMN containers.width_cm IS
  'How wide the gardener said one of these is, in centimetres, or null where nobody was asked. Kept for the same reason the length is: volume_l alone cannot be stated back or corrected.';

-- ---------------------------------------------------------------------------
-- The sun over a bed.
-- ---------------------------------------------------------------------------
--
-- Neither half may be null, for the reason `set_space_purpose` refuses one: both
-- columns are NOT NULL and were answered when the bed was described, so a
-- request carrying a null would be the app un-answering a question on the
-- gardener's behalf.
--
-- Changing it does not re-plan, which is the card's own rule and is the
-- difference between this and adding a space. The figure is read the next time
-- the plan is built, and rebuilding a whole season because a fence went up would
-- move work the gardener is already holding for a reason they did not ask about.

CREATE FUNCTION set_space_sun(p_space uuid, p_hours real, p_shade shade_level) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_space_sun needs a signed-in caller';
  END IF;
  IF p_hours IS NULL OR p_shade IS NULL THEN
    RAISE EXCEPTION 'the sun over a bed is a figure and a word, and this names one or neither';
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
     SET sun_hours_estimate = p_hours,
         shade_level = p_shade
   WHERE id = v_owned;
END;
$$;

REVOKE ALL ON FUNCTION set_space_sun(uuid, real, shade_level) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_space_sun(uuid, real, shade_level) TO authenticated;

-- ---------------------------------------------------------------------------
-- A thermometer, and a set of vents.
-- ---------------------------------------------------------------------------
--
-- Both refuse a space that carries no greenhouse profile, rather than writing
-- nothing and reporting success: a bed in the open sky has no vents, so a
-- request naming one is a request about a space the caller has confused with
-- another and saying so is the honest answer.

CREATE FUNCTION set_greenhouse_thermometer(p_space uuid, p_thermometer greenhouse_thermometer)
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
    RAISE EXCEPTION 'set_greenhouse_thermometer needs a signed-in caller';
  END IF;
  IF p_thermometer IS NULL THEN
    RAISE EXCEPTION 'a house has a thermometer or it has none, and this says neither';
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
     SET thermometer = p_thermometer
   WHERE garden_space_id = v_owned;
END;
$$;

REVOKE ALL ON FUNCTION set_greenhouse_thermometer(uuid, greenhouse_thermometer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_greenhouse_thermometer(uuid, greenhouse_thermometer) TO authenticated;

CREATE FUNCTION set_greenhouse_ventilation(p_space uuid, p_ventilation greenhouse_ventilation)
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
    RAISE EXCEPTION 'set_greenhouse_ventilation needs a signed-in caller';
  END IF;
  IF p_ventilation IS NULL THEN
    RAISE EXCEPTION 'a house lets the heat out one way or another, and this says none';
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
     SET ventilation = p_ventilation
   WHERE garden_space_id = v_owned;
END;
$$;

REVOKE ALL ON FUNCTION set_greenhouse_ventilation(uuid, greenhouse_ventilation) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_greenhouse_ventilation(uuid, greenhouse_ventilation) TO authenticated;

-- ---------------------------------------------------------------------------
-- Another thing to plant in.
-- ---------------------------------------------------------------------------
--
-- The same shape `add_planting` has: one document, ownership found in one
-- predicate, and the identity handed back. It writes no planting, because a
-- container arrives empty and what goes in it is the add-a-plant flow's own
-- question.

CREATE FUNCTION add_container(p_space uuid, p_container jsonb) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller    uuid := current_profile_id();
  v_owned     uuid;
  v_container uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'add_container needs a signed-in caller';
  END IF;

  SELECT s.id INTO v_owned
    FROM garden_spaces s
   WHERE s.id = p_space
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no garden space with that identifier';
  END IF;

  INSERT INTO containers (
    garden_space_id, kind, label, depth_cm, length_cm, width_cm, volume_l,
    growing_medium, already_filled, quantity
  )
  SELECT v_owned, c.kind, c.label, c.depth_cm, c.length_cm, c.width_cm, c.volume_l,
         c.growing_medium, c.already_filled, c.quantity
  FROM jsonb_to_record(p_container) AS c(
    kind           container_kind,
    label          text,
    depth_cm       real,
    length_cm      real,
    width_cm       real,
    volume_l       real,
    growing_medium growing_medium,
    already_filled boolean,
    quantity       smallint
  )
  RETURNING id INTO v_container;

  RETURN v_container;
END;
$$;

REVOKE ALL ON FUNCTION add_container(uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION add_container(uuid, jsonb) TO authenticated;

-- ---------------------------------------------------------------------------
-- How big it is, and how many of it there are.
-- ---------------------------------------------------------------------------
--
-- Two functions rather than one, because the size and the count are two answers
-- on two rows of the container's own screen and a gardener changes one without
-- touching the other.
--
-- The size is two figures and a nullable third: `depth_cm` is what a crop's
-- rooting depth is checked against, and `volume_l` is what the plant count is
-- derived from where the container's own shape allows it. A pot is round and a
-- bag slumps, so neither states a volume a box divides out of, which is why the
-- volume may be null and the depth may never be.
--
-- The count is `quantity`, which is how many real containers this one record
-- stands for, and it is what the drawing counts and what the acquisition rule
-- funds a fill for.

CREATE FUNCTION set_container_size(p_container uuid, p_depth_cm real, p_length_cm real, p_width_cm real, p_volume_l real)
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
    RAISE EXCEPTION 'set_container_size needs a signed-in caller';
  END IF;
  IF p_depth_cm IS NULL OR p_depth_cm <= 0 THEN
    RAISE EXCEPTION 'a container has a depth a plant can root in, and this names none';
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
     SET depth_cm  = p_depth_cm,
         length_cm = p_length_cm,
         width_cm  = p_width_cm,
         volume_l  = p_volume_l
   WHERE id = v_owned;
END;
$$;

REVOKE ALL ON FUNCTION set_container_size(uuid, real, real, real, real) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_container_size(uuid, real, real, real, real) TO authenticated;

CREATE FUNCTION set_container_quantity(p_container uuid, p_quantity smallint) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_container_quantity needs a signed-in caller';
  END IF;
  IF p_quantity IS NULL OR p_quantity < 1 THEN
    RAISE EXCEPTION 'a bed holds at least one of a thing, and this names fewer';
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
     SET quantity = p_quantity
   WHERE id = v_owned;
END;
$$;

REVOKE ALL ON FUNCTION set_container_quantity(uuid, smallint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_container_quantity(uuid, smallint) TO authenticated;
