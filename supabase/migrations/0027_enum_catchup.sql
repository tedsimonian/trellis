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

-- What the gardener has said about already owning one kind of supply. The have-or-need mark the
-- design system puts on the container spec card, in the vocabulary the engine reads: a
-- specification nobody has confirmed is a document, and the mark is what turns it into a job. Three
-- states, because unknown is not the same as fine. Its database column arrives with the slice that
-- first writes a planting at run time.
DO $$
BEGIN
  IF to_regtype('readiness_mark') IS NULL THEN
    CREATE TYPE readiness_mark AS ENUM (
      'have_it',
      'need_it',
      'not_said'
    );
  END IF;
END
$$;

-- The kinds of thing a gardener has to get hold of before a coming job can happen. Closed because
-- the acquisition rule switches exhaustively on it: a value with no rule and no template would be a
-- need the product knows about and never states. It is deliberately about supplies and never about
-- where they come from, per design system amendment A10.
DO $$
BEGIN
  IF to_regtype('supply_kind') IS NULL THEN
    CREATE TYPE supply_kind AS ENUM (
      'seed',
      'plant',
      'growing_medium',
      'support',
      'container'
    );
  END IF;
END
$$;
