-- How much time a gardener will give the garden, stated whole.
--
-- `profiles.weekly_time_budget` is one of five bands, every one of them a week,
-- and the answer asked for on 11 September 2026 is complete dynamic control: an
-- amount, a unit of hours or minutes, and a period of a day, a week, a
-- fortnight, a month or a year. Ten minutes a week, an hour a day and thirty
-- minutes every two weeks are three of the answers named, and only the first of
-- them is a thing a band could hold.
--
-- So the answer is three columns rather than one, and the figure the planner
-- reasons with is derived from them rather than stored beside them.
-- `minutesAWeekOf` in `@trellis/domain` is that derivation and minutes a week
-- is the canonical figure, because `WEEKLY_RELEASE_WINDOW_DAYS` counts a
-- trailing seven days per profile and `rejectForVolume` is the one gate that
-- reads it. A stored figure would be a fourth thing to keep in step with the
-- three the gardener really said.
--
-- Additive, like every migration here. `weekly_time_budget` keeps its column,
-- its default and its writers, because setting up still asks its weekly
-- question as a band and because no migration here drops anything; what changes
-- is that the three new columns are what everything downstream reads.

-- ---------------------------------------------------------------------------
-- 1. The three parts of the answer.
-- ---------------------------------------------------------------------------
--
-- NOT NULL with a default rather than nullable, which is the precedent 0012 set
-- for `weekly_time_budget` itself: an unanswered question falls to the lowest
-- answer, so there is no such state as a gardener who has said nothing, and a
-- nullable column would invent a distinction the product does not have.
--
-- The defaults are ten minutes a week, which is what the lowest band already
-- bought and what `TIME_INVESTMENT_UNTIL_ASKED` in `@trellis/domain` answers,
-- so a row nobody has written reads exactly as it read before this migration.
--
-- `smallint` is the width the dial needs and no more: the amount runs to
-- fifty-five minutes or twelve hours. Those per-unit bounds are deliberately
-- not restated here, because they belong to the control that makes an absurd
-- answer unreachable rather than refused after the fact, and restating them in
-- SQL would make widening the dial a migration.

ALTER TABLE profiles
  ADD COLUMN time_investment_amount smallint    NOT NULL DEFAULT 10,
  ADD COLUMN time_investment_unit   time_unit   NOT NULL DEFAULT 'minute',
  ADD COLUMN time_investment_period time_period NOT NULL DEFAULT 'week';

-- The one thing about the amount that is true at every unit and every period,
-- and is therefore the schema's own to state: a gardener who gives no time at
-- all has not stated an investment.
ALTER TABLE profiles
  ADD CONSTRAINT time_investment_is_some_time CHECK (time_investment_amount > 0);

-- ---------------------------------------------------------------------------
-- 2. What each band bought, said once.
-- ---------------------------------------------------------------------------
--
-- Three callers need the same answer. The backfill below, which has to move
-- every gardener who has already picked a band onto the equivalent free figure.
-- `set_time_budget`, because a build already in a gardener's hand goes on
-- pressing bands and that press must not be lost. And `create_garden`, which
-- such a build hands a band and no investment at all.
--
-- Written out three times it is three places to disagree about what
-- `two_hours` meant, so it is one function. It mirrors
-- `TIME_INVESTMENT_BY_WEEKLY_BAND` in `@trellis/domain` row for row, and every
-- row is the week that band already had, so a gardener who answered before
-- today is planned for exactly as they were yesterday. `hour_plus` is the one
-- band with no figure inside its own name, and it lands on three hours a week,
-- which is the figure the release cap has always given it.
--
-- A row per band rather than a CASE per column, because the mapping is one
-- statement about a band and three CASEs would be three statements to keep in
-- step. A band this table does not name answers with nothing at all, and the
-- three columns are NOT NULL, so such a band is refused at the write rather
-- than quietly landing on the lowest answer.
--
-- It reads no table, takes no caller and holds nobody's answer, so it needs no
-- ownership guard and is granted to nobody: all a caller reaching it can learn
-- is the constant table written above them.

CREATE FUNCTION time_investment_for_band(
  p_band weekly_time_budget,
  OUT amount smallint,
  OUT unit time_unit,
  OUT period time_period
)
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT b.amount, b.unit, b.period
  FROM (VALUES
    ('ten_minutes'::weekly_time_budget,    10::smallint, 'minute'::time_unit, 'week'::time_period),
    ('thirty_minutes'::weekly_time_budget, 30::smallint, 'minute'::time_unit, 'week'::time_period),
    ('one_hour'::weekly_time_budget,        1::smallint, 'hour'::time_unit,   'week'::time_period),
    ('two_hours'::weekly_time_budget,       2::smallint, 'hour'::time_unit,   'week'::time_period),
    ('hour_plus'::weekly_time_budget,       3::smallint, 'hour'::time_unit,   'week'::time_period)
  ) AS b(band, amount, unit, period)
  WHERE b.band = p_band;
$$;

REVOKE ALL ON FUNCTION time_investment_for_band(weekly_time_budget) FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- 3. Every gardener who has already answered.
-- ---------------------------------------------------------------------------
--
-- One statement over every row, and it runs before anything can read the new
-- columns, so no gardener is planned for against a default instead of the
-- answer they gave. It is deliberately total rather than narrowed to the bands
-- above the lowest: a row on `ten_minutes` is written with exactly what the
-- defaults already hold, so there is no row this skips and therefore no row it
-- can be wrong about.

UPDATE profiles AS p
SET (time_investment_amount, time_investment_unit, time_investment_period) = (
  SELECT said.amount, said.unit, said.period
  FROM time_investment_for_band(p.weekly_time_budget) AS said
);

-- ---------------------------------------------------------------------------
-- 4. The write path the new view needs.
-- ---------------------------------------------------------------------------
--
-- The same shape `set_time_budget` takes and for the same reasons: a
-- `SECURITY DEFINER` function with a pinned `search_path` that reads the
-- profile off the session, because `authenticated` holds no `UPDATE` on any
-- table and `SECURITY DEFINER` bypasses the policies that would otherwise stand
-- between one gardener and another's row.
--
-- Three parameters rather than a document, because nothing here maps a shape
-- `@trellis/db` already builds, so there is nothing that could drift; that is
-- the form `set_digest_preference` and `set_time_budget` both take.
--
-- Two of the three guards are the type system's already, since `time_unit` and
-- `time_period` are Postgres types: a unit outside the catalogue is refused
-- before this body runs. What is left to say is that an investment is all three
-- of its parts, and that it is some time rather than none.

CREATE FUNCTION set_time_investment(
  p_amount smallint,
  p_unit   time_unit,
  p_period time_period
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_time_investment needs a signed-in caller';
  END IF;
  IF num_nulls(p_amount, p_unit, p_period) <> 0 THEN
    RAISE EXCEPTION 'a time investment is an amount, a unit and a period, never part of one';
  END IF;
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'a time investment is some time, so the amount is above nought';
  END IF;

  UPDATE profiles
  SET time_investment_amount = p_amount,
      time_investment_unit   = p_unit,
      time_investment_period = p_period
  WHERE id = v_caller;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'no profile for the current caller';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION set_time_investment(smallint, time_unit, time_period) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_time_investment(smallint, time_unit, time_period) TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. A band pressed by a build that has not heard of the three parts.
-- ---------------------------------------------------------------------------
--
-- An installed app goes on pressing the band row until its own build is
-- replaced, and after this migration nothing downstream reads the band, so a
-- press that wrote `weekly_time_budget` alone would be an answer the gardener
-- gave and the product then ignored. So the one write path for a band carries
-- it across into the three columns through the mapping above, in the same
-- statement, and the two can never disagree about one press.
--
-- The signature, the return type and all three refusals are unchanged, so
-- `CREATE OR REPLACE` is enough and no grant moves.

CREATE OR REPLACE FUNCTION set_time_budget(p_budget weekly_time_budget) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_said   record;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_time_budget needs a signed-in caller';
  END IF;
  IF p_budget IS NULL THEN
    RAISE EXCEPTION 'a weekly time budget is a band and never nothing';
  END IF;

  SELECT t.amount, t.unit, t.period INTO v_said
  FROM time_investment_for_band(p_budget) AS t;

  UPDATE profiles
  SET weekly_time_budget     = p_budget,
      time_investment_amount = v_said.amount,
      time_investment_unit   = v_said.unit,
      time_investment_period = v_said.period
  WHERE id = v_caller;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'no profile for the current caller';
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- 6. The garden, which carries what the gardener said about their time.
-- ---------------------------------------------------------------------------
--
-- `create_garden` writes the week the plan was built against before it writes
-- anything else, so a garden and the time it was planned against arrive in one
-- transaction or not at all. That stays true and now covers the three parts as
-- well: the document may carry `time_investment`, and where it does not but
-- carries a band, the band is read through the mapping above, so a build that
-- has not learned to send the three parts still records a real answer instead
-- of leaving its gardener on the column default.
--
-- The signature and the return type are unchanged, so `CREATE OR REPLACE` is
-- enough and nothing is dropped. No table, column, policy, grant or index
-- moves. Everything below the profile write is 0021's body reproduced, because
-- Postgres gives no way to replace part of a function body and a second mapping
-- of those four inserts is the thing `0017_garden_creation.sql` argued against.
--
-- A document carrying some of the three parts and not the others is refused
-- rather than half written, which is the same claim `set_time_investment` makes
-- one screen along: a garden is written whole or not at all, and an investment
-- is an amount, a unit and a period.

CREATE OR REPLACE FUNCTION create_garden(p_garden jsonb) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller      uuid := current_profile_id();
  v_cell        text;
  v_location    uuid;
  -- The week the gardener said they have, which is the one field of the
  -- document that is not about the garden. Null where the caller did not say.
  v_time_budget weekly_time_budget := nullif(p_garden ->> 'time_budget', '')::weekly_time_budget;
  -- The same answer said whole, which is what every build after this one sends.
  v_amount      smallint    := nullif(p_garden -> 'time_investment' ->> 'amount', '')::smallint;
  v_unit        time_unit   := nullif(p_garden -> 'time_investment' ->> 'unit', '')::time_unit;
  v_period      time_period := nullif(p_garden -> 'time_investment' ->> 'period', '')::time_period;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'create_garden needs a signed-in caller';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = v_caller) THEN
    RAISE EXCEPTION 'this gardener has no profile row, so they can own nothing yet';
  END IF;
  IF num_nulls(v_amount, v_unit, v_period) NOT IN (0, 3) THEN
    RAISE EXCEPTION 'a time investment is an amount, a unit and a period, never part of one';
  END IF;

  -- The gardener's own answer, before anything else is written, so a garden and
  -- the week it was planned against arrive in one transaction or not at all.
  -- Left alone where the caller said nothing: the column has a default and the
  -- gardener may have answered before, so overwriting it with a guess would
  -- replace an answer with an assumption.
  IF v_time_budget IS NOT NULL THEN
    UPDATE profiles SET weekly_time_budget = v_time_budget WHERE id = v_caller;
  END IF;

  -- A band and no investment is a build that predates the three parts, so the
  -- band it sent is what it meant by them.
  IF v_amount IS NULL AND v_time_budget IS NOT NULL THEN
    SELECT t.amount, t.unit, t.period INTO v_amount, v_unit, v_period
    FROM time_investment_for_band(v_time_budget) AS t;
  END IF;

  IF v_amount IS NOT NULL THEN
    UPDATE profiles
    SET time_investment_amount = v_amount,
        time_investment_unit   = v_unit,
        time_investment_period = v_period
    WHERE id = v_caller;
  END IF;

  v_cell := p_garden -> 'climate_cell' ->> 'cell_key';
  IF coalesce(btrim(coalesce(v_cell, '')), '') = '' THEN
    RAISE EXCEPTION 'a garden needs the climate cell its place sits in';
  END IF;

  INSERT INTO climate_cells (
    cell_key, latitude, longitude, hardiness_zone, zone_source,
    derived_hardiness_zone, mean_annual_extreme_min_c,
    last_frost_doy_p10, last_frost_doy_p50, last_frost_doy_p90,
    first_frost_doy_p10, first_frost_doy_p50, first_frost_doy_p90,
    growing_season_days, soil_temp_10c_doy, source_note, computed_at
  )
  SELECT
    c.cell_key, c.latitude, c.longitude, c.hardiness_zone, c.zone_source,
    c.derived_hardiness_zone, c.mean_annual_extreme_min_c,
    c.last_frost_doy_p10, c.last_frost_doy_p50, c.last_frost_doy_p90,
    c.first_frost_doy_p10, c.first_frost_doy_p50, c.first_frost_doy_p90,
    c.growing_season_days, c.soil_temp_10c_doy, c.source_note, c.computed_at
  FROM jsonb_to_record(p_garden -> 'climate_cell') AS c(
    cell_key                  text,
    latitude                  double precision,
    longitude                 double precision,
    hardiness_zone            text,
    zone_source               zone_source,
    derived_hardiness_zone    text,
    mean_annual_extreme_min_c double precision,
    last_frost_doy_p10        smallint,
    last_frost_doy_p50        smallint,
    last_frost_doy_p90        smallint,
    first_frost_doy_p10       smallint,
    first_frost_doy_p50       smallint,
    first_frost_doy_p90       smallint,
    growing_season_days       smallint,
    soil_temp_10c_doy         smallint,
    source_note               text,
    computed_at               timestamptz
  )
  ON CONFLICT (cell_key) DO NOTHING;

  -- The cell key is taken from the cell that was just written rather than from
  -- a second field on the location, because a key carried twice is a key that
  -- can disagree with the cell it names.
  INSERT INTO locations (
    profile_id, label, latitude, longitude, timezone, country, admin1, source,
    climate_cell_key
  )
  SELECT
    v_caller, l.label, l.latitude, l.longitude, l.timezone, l.country, l.admin1,
    l.source, v_cell
  FROM jsonb_to_record(p_garden -> 'location') AS l(
    label     text,
    latitude  double precision,
    longitude double precision,
    timezone  text,
    country   char(2),
    admin1    text,
    source    location_source
  )
  RETURNING id INTO v_location;

  -- The first space of the garden, through the one function that writes a
  -- space. The document is assembled here rather than passed through whole, so
  -- that a key `create_garden` takes cannot reach `add_space` by accident and
  -- the place it attaches to is the one just written rather than one a caller
  -- named.
  RETURN add_space(jsonb_build_object(
    'location_id', v_location,
    'space',       p_garden -> 'space',
    'greenhouse',  p_garden -> 'greenhouse',
    'containers',  coalesce(p_garden -> 'containers', '[]'::jsonb),
    'plantings',   coalesce(p_garden -> 'plantings', '[]'::jsonb)
  ));
END;
$$;

REVOKE ALL ON FUNCTION create_garden(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_garden(jsonb) TO authenticated;
