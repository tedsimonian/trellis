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

-- How deep a gardener said a container is, as the banded answers the soil depth question offers. It
-- is the answer itself, and the centimetre figure on the container is derived from it, so a
-- correction to the derivation re-derives every row rather than guessing which band produced a
-- stored number. Each unit system has its own five, declared shallowest first, because the
-- boundaries are chosen per system rather than converted; the two runs are not comparable with each
-- other, which is why the whole vocabulary is unordered. The figure each band means lives with the
-- boundaries, in DEPTH_BANDS in @trellis/domain.
DO $$
BEGIN
  IF to_regtype('container_depth_band') IS NULL THEN
    CREATE TYPE container_depth_band AS ENUM (
      'under-10cm',
      '10cm-20cm',
      '20cm-30cm',
      '30cm-60cm',
      'over-60cm',
      'under-4in',
      '4in-8in',
      '8in-12in',
      '12in-24in',
      'over-24in'
    );
  END IF;
END
$$;

-- How long or how wide a gardener said a bed is, as the banded answers both questions offer. One
-- vocabulary rather than two, because the two questions are asked from the same table: a bed
-- narrower than a metre and a bed shorter than a metre are the same answer about a different side.
-- It is the answer itself, and the centimetre figure on the container is derived from it, so a
-- correction to the derivation re-derives every row rather than guessing which band produced a
-- stored number. Each unit system has its own four, declared shortest first, because the boundaries
-- are whole feet rather than the metric ones converted; the two runs are not comparable with each
-- other, which is why the whole vocabulary is unordered. The figure each band means lives with the
-- boundaries, in LENGTH_BANDS in @trellis/domain.
DO $$
BEGIN
  IF to_regtype('container_length_band') IS NULL THEN
    CREATE TYPE container_length_band AS ENUM (
      'under-1m',
      '1m-2m',
      '2m-4m',
      'over-4m',
      'under-3ft',
      '3ft-6ft',
      '6ft-12ft',
      'over-12ft'
    );
  END IF;
END
$$;
