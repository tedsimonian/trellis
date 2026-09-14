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

-- A kind of message the product sends, as a gardener would name it, and the unit the gardener turns
-- on and off. It is one level above `notification_channel`, which is how a message is posted rather
-- than what it is about: the daily message is one kind on two channels, because a quiet day and a
-- busy one are the same message posted at two importance levels. Ordered, because the order
-- declared here is the order the rows are drawn in on the notification settings view. Closed
-- because every kind has to declare its own label and its own default before it can be sent, so a
-- fourth has to break the compile at both ends rather than arriving as a row nobody can answer.
DO $$
BEGIN
  IF to_regtype('notification_kind') IS NULL THEN
    CREATE TYPE notification_kind AS ENUM (
      'daily_message',
      'frost_warning'
    );
  END IF;
END
$$;
