-- What a deleted account leaves behind, which the captain settled on
-- 25 August 2026:
--
--   "when a user deletes their account after confirmation, it removes
--   everything from the database. You want to make sure that there's nothing
--   left existing, there should be no way to restore it after."
--
-- `0037_before_something_is_gone.sql` built the mechanism and granted it. This
-- file is the two things that ruling asks of the schema after it: one reference
-- that let a gardener's own words outlive them, and the record of where the
-- sign-in identity is deleted, which is deliberately not here.
--
-- ---------------------------------------------------------------------------
-- 1. The sign-in identity, and why no statement in this file touches it.
-- ---------------------------------------------------------------------------
--
-- `purge_profile` deletes the profile and everything under it, and the account
-- a gardener signs in with is not under it: `auth.users` belongs to GoTrue and
-- no migration in this repository creates or references it. So until now a
-- gardener who deleted their account and signed in again got a brand new empty
-- profile under the identity they had before, which is not a deletion.
--
-- **It is deleted through Supabase's own admin API, from `apps/engine`, and
-- there are three reasons it may not be done from SQL here.**
--
--   The identity is the platform's record and not this schema's. GoTrue keeps
--   sessions, refresh tokens, linked identities and factors beside the user
--   row, and reaching into another service's tables to delete a row it owns is
--   how a schema comes apart at the next platform upgrade. The admin API is the
--   supported way to say the thing this product means.
--
--   `0002` states that `current_profile_id()` is the one Supabase-specific
--   expression in the whole schema, wrapped so it appears exactly once. A
--   statement here naming `auth.users` would be the second and the deeper one,
--   and it could not be applied to a plain PostgreSQL at all, so `pnpm db:verify`
--   could not run the real migration and a probe against an invented
--   `auth.users` would prove nothing about the one in production.
--
--   The credential is the wrong one for a client. Deleting any identity needs
--   the secret key, and plan section 11.4 puts every credential that can act
--   beyond one gardener in `apps/engine` "because anything that costs money is
--   called from where the money is spent". A key that can delete any account in
--   the product is the same argument with a higher price.
--
-- `apps/engine/src/identity/` is that route, and it refuses to delete an
-- identity while the product still holds a profile for it, so the order the
-- confirmation screen already keeps cannot be reversed from outside the phone.
--
-- ---------------------------------------------------------------------------
-- 2. A crop correction goes with the gardener who wrote it.
-- ---------------------------------------------------------------------------
--
-- `crop_corrections.profile_id` was written `ON DELETE SET NULL` in `0003`,
-- which is the schema saying the row outlives its author. Two things are stored
-- on it that a deletion has to reach: `note` is free text the gardener typed,
-- and `task_id` is one of their own tasks, carried as a bare uuid with no
-- reference behind it, so nothing nulls it and nothing deletes it. A correction
-- filed today would still be sitting there after the account went, holding
-- their words and the identifier of a task that no longer exists.
--
-- `agent_runs` is the one row in this schema that is meant to outlive its owner,
-- and `0008` says why in full: a completed model call is a cost record, the
-- account goes and the money spent still happened. Nothing has ever made that
-- argument for a crop correction, and the captain's ruling is the opposite one.
-- After this, `agent_runs` is the only table left that a gardener's deletion
-- passes over, which is a claim `pnpm db:verify` now measures off the catalogue
-- rather than off a list somebody typed.
--
-- The column stays nullable. A correction with no author is a correction a
-- curator filed, and nothing about this file says those cannot exist; what it
-- says is that one with an author goes when that author does.
--
-- The constraint is named rather than looked up, and dropped without
-- `IF EXISTS`, because `crop_corrections_profile_id_fkey` is the name Postgres
-- generates for a column reference this schema never named itself. If that is
-- ever untrue this migration fails on the line below, which is what should
-- happen: a silent no-op here would leave two references on one column.

ALTER TABLE crop_corrections
  DROP CONSTRAINT crop_corrections_profile_id_fkey;

ALTER TABLE crop_corrections
  ADD CONSTRAINT crop_corrections_profile_id_fkey
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE;

COMMENT ON COLUMN crop_corrections.profile_id IS
  'The gardener who reported it, and the correction goes when their account does. Null where a curator filed it.';
