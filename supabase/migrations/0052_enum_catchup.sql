-- GENERATED FILE. DO NOT EDIT.
-- Source of truth: data/enums/*.yaml
-- Written once by: pnpm generate
-- Adding a value is a change to the source of truth above, not an edit to this
-- file, and a value that has shipped is never removed: the new one is added and
-- the old one is left in place.
--
-- This is the catch-up step for a database that applied 0001_enums.sql before these labels existed.
-- 0001 is rewritten in place every time the catalogue grows, so a project that has already recorded
-- it as applied can never receive a later type or label from it, and nothing reports that: the
-- migration ledger reads as current on both sides.
--
-- Every statement here is additive and idempotent. Nothing drops, renames or reorders a label, and
-- a database built from the current 0001 already holds all of it, so this file does nothing there.
-- Each new label states the neighbour it goes next to, so an upgraded database ends with the same
-- label order a fresh one gets from 0001.
--
-- Unlike the five artefacts the catalogue generates, this file is history and is never rewritten:
-- the next addition writes the next numbered migration beside it.

-- How often the amount of time a gardener stated comes round. It is the third part of a time
-- investment, beside the amount and the unit, and it is what turns thirty minutes into a rate the
-- planner can reason with rather than a quantity with no span under it. Ordered, shortest span
-- first, because the set runs from a day to a year and every surface that offers it draws them in
-- that order.
DO $$
BEGIN
  IF to_regtype('time_period') IS NULL THEN
    CREATE TYPE time_period AS ENUM (
      'day',
      'week',
      'every_two_weeks',
      'month',
      'year'
    );
  END IF;
END
$$;

-- The unit an amount of gardening time is stated in. It is one third of what a gardener says about
-- their time investment, the other two being the amount itself and the period it comes round on,
-- and it decides what the number dial counts rather than how long the whole span is. Ordered,
-- shortest first, because the two are one quantity at two scales and every surface that offers both
-- draws them in that order.
DO $$
BEGIN
  IF to_regtype('time_unit') IS NULL THEN
    CREATE TYPE time_unit AS ENUM (
      'minute',
      'hour'
    );
  END IF;
END
$$;
