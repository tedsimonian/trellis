-- The five things onboarding and the You screen promise, and nothing else.
--
-- Onboarding step 5 asks what a bed is for and says "It changes what I put in
-- front of you next". Step 6 asks how much time there is and says "This sets
-- how many jobs I hand you in a week". The You screen states "One message a
-- day, at 7:00, and frost warnings whenever they come" as a value rather than
-- as a switch. Until this file none of the five had anywhere to live, and what
-- did exist, task_notifications and notification_sends from 0005, records only
-- what was already sent.
--
-- Everything here is additive. Nothing that landed is edited.
--
-- Both new Postgres types, space_purpose and weekly_time_budget, are created by
-- 0001_enums.sql, which is generated from data/enums/*.yaml. They are not
-- created here, because a hand-written enum in a migration would be a second
-- source of truth for a vocabulary the codegen owns.

-- ---------------------------------------------------------------------------
-- 1. What the bed is for.
-- ---------------------------------------------------------------------------

-- Nullable, and null means the gardener has not said.
--
-- Onboarding gives step 5 no default and no skip, so every space created
-- through that flow carries an answer. A column default would still be wrong:
-- purpose is described in the flow as "the one thing I cannot work out from
-- anywhere else", so choosing one on the gardener's behalf is the product
-- inventing the exact fact it was told never to guess at. Nullable is the same
-- posture containers.growing_medium takes in 0007, and for the same reason.
--
-- Nothing in packages/task-engine reads this column, deliberately. The design
-- system puts purpose on the onboarding shortlist, the four crops offered at
-- step 7, alongside crop_category: "Purpose changes what, time changes how
-- many". Every rule in the generator is gated on a crop record's own curated
-- fields and on the space's physical facts, so a bed's stated purpose has
-- nothing there it could honestly change: a tomato already in the ground wants
-- the same water, support and picking whichever answer was given. The shortlist
-- is this column's reader and it is a slice of its own.
ALTER TABLE garden_spaces ADD COLUMN purpose space_purpose;

-- ---------------------------------------------------------------------------
-- 2. How much time there is in a week.
-- ---------------------------------------------------------------------------

-- The lowest band is the default, because that is the fallback the flow states
-- for a question that is refused or unknown: everything this setting changes is
-- a volume of work, so a wrong guess costs jobs rather than plants.
--
-- On the profile rather than on the space, because it is the gardener's time.
-- A bed does not have any, and a gardener with three beds does not have three
-- times as much. WEEKLY_RELEASE_CAP_BY_TIME_BUDGET in
-- packages/domain/src/constants.ts turns the band into a number of tasks and is
-- the only place that number lives.
ALTER TABLE profiles ADD COLUMN weekly_time_budget weekly_time_budget NOT NULL DEFAULT 'ten_minutes';

-- ---------------------------------------------------------------------------
-- 3. How the product reaches the gardener.
-- ---------------------------------------------------------------------------

-- Whether the daily message is wanted at all.
--
-- It gates the digest and nothing else. The design system runs three channels:
-- digest.quiet on a day with no work, digest.active on a day with work, and
-- frost.interrupt, which is "not scheduled at all: it fires on a change in the
-- weather with an open task". So a gardener who turns the digest off still gets
-- a frost warning, which is what "frost warnings whenever they come" promises,
-- and it is why this is a boolean about the digest rather than one switch over
-- everything.
ALTER TABLE profiles ADD COLUMN daily_digest_enabled boolean NOT NULL DEFAULT true;

-- The hour the digest is delivered, on the gardener's own clock.
--
-- Stored as an hour of the local day, 0 to 23, and read against
-- profiles.timezone, which 0002 already requires. Not stored as UTC, and not
-- stored as an offset.
--
-- The convention matters because the two answers diverge. 07:00 is a promise
-- about somebody's morning: it has to stay their morning when daylight saving
-- moves, when they fly to another country, and when they correct the time zone
-- they onboarded with. A UTC hour keeps the instant and loses the morning, so a
-- gardener in Chicago would be woken an hour early for half the year and a
-- gardener who moved would be woken in the middle of the night. A local hour
-- keeps the meaning and pushes the arithmetic to the one place that can do it
-- correctly, which is the sender, at send time, with the zone in hand.
--
-- The default is 7 because that is the hour the You screen states, and it is
-- the hour NOTIFICATION_POLICY.quietHoursEndLocal already ends quiet hours on,
-- so the digest lands on the first minute of the day it is allowed to speak.
ALTER TABLE profiles ADD COLUMN digest_hour_local smallint NOT NULL DEFAULT 7
  CHECK (digest_hour_local BETWEEN 0 AND 23);

-- A table keyed on the token, not a column on profiles.
--
-- Three facts about a push token decide this shape.
--
--   It belongs to an installation, not to a person. One gardener can have a
--   phone and a tablet, and both have to be reachable. A column would let the
--   second registration silently overwrite the first, and the first phone would
--   go quiet with nothing raised anywhere.
--
--   It rotates without warning. A reinstall, a restore onto a new handset or a
--   platform-side refresh all produce a new token for the same installation, so
--   the schema cannot assume a token is stable and cannot use one as an
--   identity. It is an address that expires.
--
--   It is a credential of sorts. Anyone holding it can post a notification to
--   that handset, so it is written through a function that takes the profile
--   from the session rather than from the caller, and it is never granted to
--   the signed-in role at all: the phone that owns a token already has it and
--   has no reason to read it back, and a client that could read this table
--   could enumerate its owner's other devices.
--
-- The token is the primary key, which is the natural one: an address addresses
-- exactly one installation, so a token can never sit under two profiles, and a
-- handset that changes hands re-points cleanly instead of duplicating.
--
-- last_seen_at is what makes rotation survivable. A rotated-away token stays
-- until it is proved dead, because nothing in the schema can tell the
-- difference between a token that has rotated and one belonging to a phone that
-- is switched off. The sender is the only thing that ever learns this, from the
-- delivery receipt, and deleting the row is its job. Until that slice exists no
-- row is ever removed, which costs one dead row per rotation and loses nothing.
CREATE TABLE push_devices (
  token         text PRIMARY KEY CHECK (btrim(token) <> ''),
  profile_id    uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now()
);

-- The one read that exists: every live address for one gardener, at send time.
CREATE INDEX push_devices_profile_idx ON push_devices (profile_id, last_seen_at DESC);

-- The privilege model, which is the one the neighbouring tables already use,
-- with one deliberate subtraction.
--
-- The engine reads across every profile because it is the thing that sends, and
-- it holds DELETE because dropping a token the platform has reported dead is
-- the only way one ever leaves. The signed-in role holds nothing at all here,
-- which is the subtraction: it is the first per-person table the phone cannot
-- read, and the paragraph above says why.
GRANT SELECT, DELETE ON push_devices TO trellis_app;

ALTER TABLE push_devices ENABLE ROW LEVEL SECURITY;

-- Exempt by an explicit policy rather than by BYPASSRLS on the role, for the
-- reason 0006 gives: BYPASSRLS is a property of the role everywhere it
-- connects and a policy is a property of this table.
CREATE POLICY push_devices_engine_all ON push_devices TO trellis_app USING (true) WITH CHECK (true);

-- The single write path, shaped like ensure_profile in 0008 and set_task_status
-- in 0005: SECURITY DEFINER because the signed-in role holds no INSERT
-- privilege anywhere in this schema and does not gain one here, search_path
-- pinned for the same reason it is pinned there, and the profile taken from the
-- session so a caller cannot register an address against somebody else.
--
-- Upsert, and deliberately not the "ensure" that ensure_profile is. A time zone
-- is a preference and a second sign-in must not overwrite a corrected one. A
-- token is an address, and the newest claim on it is by definition the true
-- one: a handset handed to another person who signs in must start reaching them
-- and stop reaching its previous owner, in the same statement.
CREATE FUNCTION register_push_device(p_token text) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'register_push_device needs a signed-in caller';
  END IF;
  IF coalesce(btrim(p_token), '') = '' THEN
    RAISE EXCEPTION 'a push device needs a token';
  END IF;

  INSERT INTO push_devices (token, profile_id)
  VALUES (btrim(p_token), v_caller)
  ON CONFLICT (token) DO UPDATE
    SET profile_id   = excluded.profile_id,
        last_seen_at = now();
END;
$$;

REVOKE ALL ON FUNCTION register_push_device(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION register_push_device(text) TO authenticated;

-- ---------------------------------------------------------------------------
-- What is deliberately absent.
-- ---------------------------------------------------------------------------

-- No write path for the three columns on profiles, and no new grant for them.
--
-- The table-level GRANT SELECT in 0006 already covers a column added later, so
-- both roles can read all three today and the read policies scope them exactly
-- as they scope the rest of the row. Writing one is the open half, and 0009
-- settled the posture for it when temperature_unit landed: ensure_profile
-- creates a row and never amends one, so a gardener who has changed a setting
-- must not have it rewritten by their next sign-in. Changing a setting is a
-- second function and it belongs with the slice that first reads and writes
-- these at run time. Until then the phone keeps the choice.
--
-- No column recording which platform a token belongs to. Nothing sends yet, and
-- a column added for a sender that does not exist is a guess about what it will
-- need.
