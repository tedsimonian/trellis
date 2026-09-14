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

-- Where one of a forecast day's two stated temperatures came from. Recorded once for the minimum
-- and once for the maximum, because the two fall back on their own and the minimum is the figure
-- the frost warning turns on, so no later reader can mistake a single-model aggregate reading for
-- the median of the national models. They are different numbers and were measured 6 C apart at
-- Seoul on 14 August 2026.
DO $$
BEGIN
  IF to_regtype('temperature_source') IS NULL THEN
    CREATE TYPE temperature_source AS ENUM (
      'multi_model_median',
      'aggregate',
      'reanalysis'
    );
  END IF;
END
$$;
