-- A bed nobody has watched carries no sun-hours figure.
--
-- Question three of setting up asks how much sun a bed gets and offers four
-- bands and one honest answer: "I have not watched it". Until this migration
-- that answer was written into `sun_hours_estimate` as the number 6, and no
-- reader downstream could tell it from a gardener who had watched the bed and
-- counted six hours.
--
-- Six is a reasonable figure to reason with and it is not a fact about anybody's
-- garden, and the difference is what this migration is for. The column is what
-- somebody counted, so it now holds nothing where nobody counted:
--
--   * `garden_spaces.sun_hours_estimate` drops NOT NULL.
--   * `set_space_sun` takes a null figure and clears the column, instead of
--     raising on one.
--
-- What that buys, on the two surfaces a figure reached:
--
--   * The catalogue's condition matrix answers the sunlight row `not_said`
--     rather than ticking it. Thirty-two of the thirty-five curated records ask
--     for exactly six hours, so a gardener who had told the product they did not
--     know was reading a tick against Sunlight on almost every card.
--   * The bed's own settings row states the band that was pressed, so a bed
--     nobody has watched says so rather than claiming six hours.
--
-- The CHECK on the column already passes a null, because `NULL BETWEEN 0 AND 24`
-- is unknown rather than false, so it is left exactly as it was.
--
-- Nothing is backfilled. A row written before today holds 6 whether the gardener
-- pressed the vague answer or the band above it, and there is no way to tell
-- which from the row; guessing would be this migration inventing the fact the
-- rest of the work exists to stop inventing.
--
-- `add_space` and `create_garden` need no new version. Both read the figure out
-- of a JSON document through `jsonb_to_record`, which already yields null for a
-- key the caller left off, and both insert it straight into this column.

ALTER TABLE garden_spaces ALTER COLUMN sun_hours_estimate DROP NOT NULL;

-- ---------------------------------------------------------------------------
-- The sun over a bed, with the figure allowed to be absent.
-- ---------------------------------------------------------------------------
--
-- `0040_what_a_space_lets_you_change.sql` refused a null figure on the reasoning
-- that both columns were NOT NULL and had been answered when the bed was
-- described, so a null was the app un-answering a question on the gardener's
-- behalf. Half of that is no longer true: "I have not watched it" is one of the
-- five answers the question offers, and it is answered by storing nothing.
--
-- The word still may not be null. `shade_level` is NOT NULL, every answer to the
-- question it comes from maps to one of its labels, and a request naming neither
-- half is still a request that says nothing.

CREATE OR REPLACE FUNCTION set_space_sun(p_space uuid, p_hours real, p_shade shade_level) RETURNS void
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
  IF p_shade IS NULL THEN
    RAISE EXCEPTION 'the sun over a bed is a word and, where somebody watched it, a figure';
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
