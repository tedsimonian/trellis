-- Hand written, and deliberately not the file `pnpm enums:generate` writes.
--
-- This is the catch-up step for a database that applied 0001_enums.sql before these Postgres types
-- existed in it. 0001 is generated and rewritten in place every time the catalogue grows, so a
-- project that has already recorded it as applied can never receive a type added to it afterwards,
-- and until `pnpm db:drift` learned to compare schemas nothing reported that: the migration ledger
-- read as current on both sides.
--
-- 0027_enum_catchup.sql and 0033_enum_catchup.sql are the generated half of the same idea, and they
-- only ever cover what the catalogue gained after `tools/codegen/src/generated/shipped-enums.ts`
-- existed. That ledger was seeded with the types 0001 already held at the moment it was written, so
-- every type 0001 gained before then is invisible to the generator and has to be caught up by hand.
-- This file is that hand, once, for the eight types the two hosted projects prove they never ran.
--
-- WHY THE NUMBER HAS FIVE DIGITS.
-- The Supabase CLI applies migrations in version order and stops at the first failure, and
-- 0033_enum_catchup.sql opens with ALTER TYPE late_sowing_habit, which is one of the eight. So this
-- has to run before 0033 or 0033 fails, which is exactly what `pnpm db:migrate --environment
-- development` did on 22 August 2026. The version is the leading digits of the filename compared as
-- a string, so 00325 sorts after 0032 and before 0033, which is the only place this can go.
-- Neither hosted project has applied anything above 0032, so this is ahead of both of their last
-- applied migrations and needs no --include-all. Nothing else in the repository numbers this way:
-- `nextMigrationIdIn` in tools/codegen/src/migrations.ts reads a four digit prefix, so it passes
-- over this file and the next generated migration is still 0035.
--
-- A five digit version is the one case where filename order and version order disagree, because `_`
-- is above every digit in the character set: `ls` puts this file before 0032 and the version puts it
-- after. The Supabase CLI orders by version, which was measured against the development project on
-- 22 August 2026: `supabase migration list --linked` listed 0032, then 00325, then 0033. Postgres
-- orders the ledger the same way, so the two stay in step. `byMigrationOrder` in
-- packages/db/src/migrations.ts is what makes this repository's own readers agree with them.
--
-- AND THAT WAS PROVED AGAINST THE COMMAND THAT APPLIES, NOT ONLY THE ONE THAT LISTS.
-- `supabase migration list` reads a ledger back; `supabase db push` is what decides which
-- migrations run and in which order, and a directory listing really does put this file before
-- 0032_what_the_shade_is_standing_until.sql. So the plan was asked for, read-only, on 23 August
-- 2026 with Supabase CLI 2.115.0, in a throwaway directory holding a copy of supabase/migrations
-- and nothing else, with SUPABASE_DB_PASSWORD taken from .env:
--
--   supabase link --project-ref <the development project ref>
--   supabase db push --dry-run --linked
--
-- Against the development project, whose last applied version was 0032, it answered:
--
--   DRY RUN: migrations will *not* be pushed to the database.
--   Connecting to remote database...
--   Would push these migrations:
--    - 00325_types_added_to_0001_after_it_was_applied.sql
--    - 0033_enum_catchup.sql
--    - 0034_a_week_can_be_changed.sql
--
-- and exited 0. No migration history mismatch, no --include-all, and this file was planned first of
-- the three because it is the lowest pending version. The commands are named rather than only their
-- output, because a pasted result stops being checkable the moment anything around it moves, while
-- a named command is something the next reader can run again.
--
-- HOW THE EIGHT WERE ESTABLISHED.
-- Not by reading the migrations. `supabase_migrations.schema_migrations` records the statements each
-- project actually ran, so both hosted projects were asked what their 0001 contained and the answer
-- was compared against the file. Development, asked on 22 August 2026, had never run these eight
-- CREATE TYPE statements; production, at 0020, had never run three of them.
-- docs/development-database-behind-2026-08-22.md holds the whole measurement.
--
-- Every statement here is additive and idempotent. Nothing drops, renames or reorders a label, and a
-- database built from the current 0001 already holds all of it, so this file does nothing there. The
-- labels and their order are 0001's own, so an upgraded database ends with the label order a fresh
-- one gets.
--
-- Unlike the five artefacts the catalogue generates, this file is history and is never rewritten.

-- Whether the crop has a second sowing late in the year, after its curated spring band has shut,
-- and how that sowing is dated. Missing from both hosted projects, and the one of the eight that
-- stops a push dead: 0033_enum_catchup.sql adds a label to it.
DO $$
BEGIN
  IF to_regtype('late_sowing_habit') IS NULL THEN
    CREATE TYPE late_sowing_habit AS ENUM (
      'counted_back_from_frost',
      'overwinters_from_autumn_sowing',
      'none',
      'not_curated'
    );
  END IF;
END
$$;

-- Which step of the design system's four-step leaf ramp a crop's foliage sits on. Colour is the only
-- thing that tells two crops on the same silhouette apart, and this is the half of it that answers
-- for the leaves. The order is declared, from the lightest tone to the darkest.
DO $$
BEGIN
  IF to_regtype('leaf_tone') IS NULL THEN
    CREATE TYPE leaf_tone AS ENUM (
      'leaf1',
      'leaf2',
      'leaf3',
      'leaf4'
    );
  END IF;
END
$$;

-- Which channel a notification was sent on. Two importance levels for the daily digest and one for
-- the frost interrupt, closed because the phone creates one Android channel per value at first
-- launch and the sender names one on every push.
DO $$
BEGIN
  IF to_regtype('notification_channel') IS NULL THEN
    CREATE TYPE notification_channel AS ENUM (
      'digest.quiet',
      'digest.active',
      'frost.interrupt'
    );
  END IF;
END
$$;

-- Which drawn silhouette stands for this crop in the garden plot. A crop names the shape it is drawn
-- as, so the fortieth crop costs no drawing at all.
DO $$
BEGIN
  IF to_regtype('plant_archetype') IS NULL THEN
    CREATE TYPE plant_archetype AS ENUM (
      'rosette',
      'root',
      'tuber',
      'fruiting',
      'vine',
      'herb',
      'allium',
      'brassica',
      'flower',
      'tree',
      'micro'
    );
  END IF;
END
$$;

-- The two labels `plant_archetype` gained on 14 August 2026, for a database that holds the type
-- without them. Both hosted projects already hold both, because they were put there by hand on
-- 13 August 2026 rather than by a migration, and that hand appended them instead of placing them.
-- No additive statement can move a label that has shipped, so the development project's own order
-- stays as it is; `pnpm db:drift` reports it and does not fail on it. Everything after that hand
-- repair reads them here, in the place 0001 gives them.
ALTER TYPE plant_archetype ADD VALUE IF NOT EXISTS 'tuber' AFTER 'root';
ALTER TYPE plant_archetype ADD VALUE IF NOT EXISTS 'tree' AFTER 'flower';

-- What the gardener has said about already owning one kind of supply. Three states, because unknown
-- is not the same as fine. Stored a row at a time in `planting_supply_marks`.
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

-- What the gardener says this space is for. Onboarding step 5 asks it and nothing else in the
-- product can derive it.
DO $$
BEGIN
  IF to_regtype('space_purpose') IS NULL THEN
    CREATE TYPE space_purpose AS ENUM (
      'food',
      'flowers',
      'both',
      'trying_it'
    );
  END IF;
END
$$;

-- The kinds of thing a gardener has to get hold of before a coming job can happen. Closed because
-- the acquisition rule switches exhaustively on it.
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

-- How much time the gardener has in a week, as the three bands onboarding step 6 offers. Ordered,
-- low to high, because an unanswered question falls to the lowest band.
DO $$
BEGIN
  IF to_regtype('weekly_time_budget') IS NULL THEN
    CREATE TYPE weekly_time_budget AS ENUM (
      'ten_minutes',
      'thirty_minutes',
      'hour_plus'
    );
  END IF;
END
$$;
