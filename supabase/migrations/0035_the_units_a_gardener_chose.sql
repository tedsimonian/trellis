-- The two unit settings become an answer the gardener gives, and reach the
-- account.
--
-- 0009 created the columns and said in writing what would have to happen next:
-- "Nothing reads the columns yet, so nothing is wrong today; the slice that
-- starts reading them has to seed them from the same rule the phone uses."
-- 0016 was the slice that started reading them. It wrote the digest send path
-- against `length_unit_system` and `temperature_unit` and gave neither a write
-- path, so the phone kept the choice and the server kept the column default.
--
-- The cost, measured against these migrations on 22 August 2026: a gardener
-- whose phone reads Fahrenheit is sent "Frost tonight, low of -1°C" where
-- "Frost tonight, low of 30°F" is owed. Every sentence `promote.ts` stores on a
-- task is rendered the same way. The alarm in a frost warning is in the minus
-- sign, and it arrives in a scale the gardener does not read.
--
-- Two things change here. The columns learn to say that nobody has answered
-- yet, and there is a function the gardener's own phone can call.

-- ---------------------------------------------------------------------------
-- 1. Nobody has answered is a thing the row can now say.
-- ---------------------------------------------------------------------------

-- The columns were NOT NULL with a default of metric and Celsius, and 0009 was
-- explicit that the default is "the safety net" rather than the rule: the rule
-- is `defaultUnitPreferences(country)` in packages/domain/src/units.ts, and a
-- column default cannot express it because a profile exists before it has a
-- country.
--
-- So the stored value was ambiguous in the one way that matters. Metric meant
-- either "this gardener reads metric" or "nobody has ever been asked", and a
-- reader could not tell the two apart. That ambiguity is what stops the seed
-- being written exactly once: a phone that cannot see the difference either
-- rewrites the account on every launch, which erases a choice, or never writes
-- it at all, which is today.
--
-- Null is the honest third answer, and it is what both readers fall back from.
ALTER TABLE profiles ALTER COLUMN length_unit_system DROP NOT NULL;
ALTER TABLE profiles ALTER COLUMN temperature_unit   DROP NOT NULL;

-- The defaults go with the NOT NULL, so a profile created from now on says
-- nothing rather than saying metric on the gardener's behalf. `ensure_profile`
-- in 0008 names neither column, so its INSERT now leaves both null, which is
-- the truth about an account nobody has asked yet.
ALTER TABLE profiles ALTER COLUMN length_unit_system DROP DEFAULT;
ALTER TABLE profiles ALTER COLUMN temperature_unit   DROP DEFAULT;

-- Every value in these two columns today is a default and not a choice.
--
-- That is a fact about this schema rather than a hope: no migration in this
-- directory has ever contained an UPDATE naming either column, and
-- `authenticated` holds no UPDATE privilege on `profiles` at all, so the only
-- writers that have ever existed are the three SECURITY DEFINER functions in
-- 0016, 0020 and 0021, none of which touches a unit column. So clearing them is
-- not discarding an answer. It is writing down what the row already meant.
UPDATE profiles SET length_unit_system = NULL, temperature_unit = NULL;

-- ---------------------------------------------------------------------------
-- 2. The write path, on the shape every client write in this schema has.
-- ---------------------------------------------------------------------------

-- SECURITY DEFINER, the profile taken from the session rather than from the
-- caller, and the search path pinned. `set_digest_preference` in 0016 is the
-- same shape and for the same reason: the signed-in role holds no write
-- privilege on `profiles`, so a granted function is the only door.
--
-- Both settings go in one call even though amendment A6 makes them
-- independent. Independent means a gardener can move one without moving the
-- other, which this honours by taking both values every time; it does not mean
-- two round trips. One call is also what makes the seed atomic: an account that
-- had said nothing must not end up half answered because the second call
-- failed.
--
-- Neither argument may be null. Null is what the columns say when nobody has
-- answered, and this function exists because somebody has: a call that wrote
-- null would be a gardener un-answering a question the product never offers to
-- un-answer.
CREATE FUNCTION set_unit_preferences(
  p_length      unit_system,
  p_temperature temperature_unit
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_unit_preferences needs a signed-in caller';
  END IF;
  IF p_length IS NULL OR p_temperature IS NULL THEN
    RAISE EXCEPTION 'the units are set with both a length system and a temperature scale';
  END IF;

  UPDATE profiles
  SET length_unit_system = p_length,
      temperature_unit   = p_temperature
  WHERE id = v_caller;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'no profile for the current caller';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION set_unit_preferences(unit_system, temperature_unit) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_unit_preferences(unit_system, temperature_unit) TO authenticated;

-- ---------------------------------------------------------------------------
-- What is deliberately absent.
-- ---------------------------------------------------------------------------

-- No seed written here, and no country rule in SQL.
--
-- The rule is `defaultUnitPreferences(country)` and 0009 named it as "the only
-- place the country-to-units rule is written down". Restating the country list
-- in this file would be a second copy of it, in the place least able to keep up
-- when the amendment moves. The phone already derives that default for the
-- region it is in and has been showing it to the gardener since their first
-- screen, so the phone is what writes it up the first time it reads an account
-- that has said nothing. See `apps/app/src/use-unit-preferences.ts`.

-- No change to `ensure_profile`.
--
-- It creates a row and never amends one, which is what stops a second sign-in
-- rewriting a setting the gardener changed. Teaching it to write the units
-- would either break that or add two arguments that are only ever read on the
-- INSERT, and the seed above is already the phone's own value rather than one
-- derived twice from the same locale.
