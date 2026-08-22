-- The two tables 0005 declared and nothing ever wrote, given a writer.
--
-- `task_notifications` and `notification_sends` have been in this schema since
-- 0005 and ungranted since 0006. 0012 added the two preferences and the device
-- table and said in as many words that what existed "records only what was
-- already sent". This is the slice that sends, so this is where both tables
-- gain a write path and where the three columns on `profiles` gain one too.
--
-- Everything here is additive. Nothing that landed is edited, and the two
-- `kind` columns are retyped rather than replaced: both tables are empty on
-- every project, because nothing has ever written a row into either.
--
-- `notification_channel` is created by 0001_enums.sql, which is generated from
-- data/enums/*.yaml. It is not created here, for the reason 0012 gives about
-- its own two types: a hand-written enum in a migration would be a second
-- source of truth for a vocabulary the codegen owns.

-- ---------------------------------------------------------------------------
-- 1. The channel is a vocabulary, not a string.
-- ---------------------------------------------------------------------------

-- Three channels and no fourth, from the design system's notification scenario:
-- `digest.quiet` on a day with no work, `digest.active` on a day with work, and
-- `frost.interrupt`, which is not scheduled at all.
--
-- `text` was the honest column while nothing sent, because nothing had decided
-- what the values were. They are decided now, and they are closed at both ends
-- of the product: the phone creates one Android channel per value at first
-- launch and the server names one on every push. A channel the phone created at
-- low importance and the server sent as high is a frost warning posted
-- silently, and nothing anywhere would report it. So the vocabulary is a type,
-- and NOTIFICATION_CHANNELS in packages/domain/src/notifications.ts is the one
-- table that says what each value means.
ALTER TABLE task_notifications ALTER COLUMN kind TYPE notification_channel USING kind::notification_channel;
ALTER TABLE notification_sends ALTER COLUMN kind TYPE notification_channel USING kind::notification_channel;

-- The one read the daily budget makes: what this gardener has already been sent
-- since the start of their own day.
CREATE INDEX notification_sends_profile_idx ON notification_sends (profile_id, sent_at DESC);

-- ---------------------------------------------------------------------------
-- 2. Recording a send, which is a claim rather than a receipt.
-- ---------------------------------------------------------------------------

-- The ledger is written before the push leaves, and that ordering is the whole
-- design of this function.
--
-- Written afterwards, a crash between the push and the row produces a second
-- push for the same thing. Written before, the same crash produces a message
-- the gardener never gets. Only one of those two is recoverable by the person
-- affected: a missing morning message is followed by tomorrow's, and a
-- duplicate is the exact failure the whole budget exists to prevent, because
-- sixty-four percent of users abandon an app that sends more than five pushes a
-- week. So this claims first and the caller sends only if the claim was
-- granted.
--
-- Two refusals, and they are different rules answering to different tables.
--
--   Every task the message would name has already been notified on this
--   channel. `task_notifications` has had PRIMARY KEY (task_id, kind) since
--   0005, which is where "exactly once per task per threshold" lives; this
--   reads it rather than restating it. A frost that persists for three days
--   raises one interrupt, not three, and a message naming several tasks is
--   still worth sending while any one of them is new.
--
--   The day's budget is spent. Counted over `notification_sends` since the
--   first instant of the gardener's own day, which the caller works out and
--   passes in, because a day boundary is timezone arithmetic and the engine
--   already holds the one implementation of it. Passing the instant rather than
--   the zone also keeps this function free of any opinion about when a day
--   starts.
--
-- The cap is a parameter and not a literal here. It is `renderRule.digestPerDay`
-- in the design tokens, through NOTIFICATION_POLICY.maxDigestsPerDay, and the
-- design system owns anything a gardener experiences. A number copied into SQL
-- is a number that can change on one side with nothing noticing.
--
-- The advisory lock is what makes the budget check and the insert one decision.
-- Two passes for one gardener in the same second would otherwise both read a
-- spent budget as unspent, and there is no row to lock before the first one
-- exists. It is a transaction lock, so it is released with the statement
-- whichever way this returns.
--
-- SECURITY DEFINER for the reason every other write path in this schema is: no
-- role gains an INSERT on either table, they gain this. The engine is the only
-- role granted it, and the phone is not: a client that could record a send
-- could spend its own budget and go quiet, or clear a task's claim and be
-- notified about it again.
CREATE FUNCTION record_notification(
  p_profile   uuid,
  p_channel   notification_channel,
  p_summary   text,
  p_tasks     uuid[],
  p_day_start timestamptz,
  p_daily_cap integer
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_claimed integer := 0;
  v_spent   integer;
BEGIN
  IF p_profile IS NULL THEN
    RAISE EXCEPTION 'a notification is sent to a profile';
  END IF;
  IF coalesce(btrim(p_summary), '') = '' THEN
    RAISE EXCEPTION 'a notification is recorded with what it said';
  END IF;
  -- The two budget parameters travel together: both present means this channel
  -- spends a day's budget, both absent means it does not. One of the two is a
  -- caller halfway through deciding.
  IF (p_day_start IS NULL) <> (p_daily_cap IS NULL) THEN
    RAISE EXCEPTION 'a budgeted send needs both the day it falls in and the cap it counts against';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_profile::text, 0));

  IF p_daily_cap IS NOT NULL THEN
    SELECT count(*) INTO v_spent
    FROM notification_sends
    WHERE profile_id = p_profile AND sent_at >= p_day_start;
    IF v_spent >= p_daily_cap THEN
      RETURN false;
    END IF;
  END IF;

  -- Claimed all at once, so a frost event that produced a task for each of
  -- three plantings in one space raises one interrupt and marks all three. The
  -- second planting cannot then raise its own tomorrow while the first frost is
  -- still the same frost.
  IF p_tasks IS NOT NULL AND array_length(p_tasks, 1) IS NOT NULL THEN
    WITH claimed AS (
      INSERT INTO task_notifications (task_id, kind)
      SELECT unnest(p_tasks), p_channel
      ON CONFLICT (task_id, kind) DO NOTHING
      RETURNING task_id
    )
    SELECT count(*) INTO v_claimed FROM claimed;

    IF v_claimed = 0 THEN
      RETURN false;
    END IF;
  END IF;

  INSERT INTO notification_sends (profile_id, kind, payload_summary)
  VALUES (p_profile, p_channel, btrim(p_summary));

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION record_notification(uuid, notification_channel, text, uuid[], timestamptz, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION record_notification(uuid, notification_channel, text, uuid[], timestamptz, integer) TO trellis_app;

-- Reading back what was sent, for the sweep's own summary and for anybody
-- asking whether the budget is working. No INSERT and no UPDATE on either
-- table: the function above is the only door, exactly as `promote_candidate` is
-- the only door into `tasks`.
GRANT SELECT ON task_notifications, notification_sends TO trellis_app;

ALTER TABLE task_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_sends ENABLE ROW LEVEL SECURITY;

-- Exempt by an explicit policy rather than by BYPASSRLS on the role, for the
-- reason 0006 gives: BYPASSRLS is a property of the role everywhere it
-- connects and a policy is a property of this table. The signed-in role holds
-- no privilege on either table and therefore has no policy here, which is the
-- posture 0012 took for `push_devices` and for the same reason: what the
-- product sent is the sender's record of itself, and the phone already has the
-- message.
CREATE POLICY task_notifications_engine_all ON task_notifications TO trellis_app USING (true) WITH CHECK (true);
CREATE POLICY notification_sends_engine_all ON notification_sends TO trellis_app USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- 3. Changing how the product reaches you.
-- ---------------------------------------------------------------------------

-- The write path 0012 said would arrive with the slice that first reads and
-- writes these at run time. This is that slice.
--
-- Two columns and one function, because they are one answer. The design system
-- states the row as "One message a day, at 7:00, and frost warnings whenever
-- they come", and a gardener who moves the hour and switches the message off in
-- one visit is making one change to one sentence.
--
-- `ensure_profile` deliberately does not do this. 0009 settled the posture when
-- `temperature_unit` landed: that function creates a row and never amends one,
-- so a gardener who has changed a setting must not have it rewritten by their
-- next sign-in.
--
-- SECURITY DEFINER, the profile taken from the session rather than from the
-- caller, and the search path pinned, which is the shape every client write in
-- this schema has. The frost interrupt is deliberately not switchable: the
-- design system runs three channels and this boolean gates the two digests, so
-- a gardener who turns the daily message off still gets a frost warning, which
-- is what "frost warnings whenever they come" promises.
--
-- The hour is not checked against quiet hours here, and that is deliberate. The
-- window is 21:00 to 07:00 and it lives in NOTIFICATION_POLICY, which is one
-- definition read by the screen that offers the choice and by the sweep that
-- honours it. A check constraint here would be a third copy, in the place least
-- able to keep up if the design system moves the window. The column's own 0 to
-- 23 bound from 0012 is what this schema is entitled to say.
CREATE FUNCTION set_digest_preference(p_enabled boolean, p_hour smallint) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_digest_preference needs a signed-in caller';
  END IF;
  IF p_enabled IS NULL OR p_hour IS NULL THEN
    RAISE EXCEPTION 'the daily message is set with both whether it is wanted and when';
  END IF;

  UPDATE profiles
  SET daily_digest_enabled = p_enabled,
      digest_hour_local    = p_hour
  WHERE id = v_caller;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'no profile for the current caller';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION set_digest_preference(boolean, smallint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_digest_preference(boolean, smallint) TO authenticated;

-- ---------------------------------------------------------------------------
-- What is deliberately absent.
-- ---------------------------------------------------------------------------

-- No delivery receipt, and therefore no state on `notification_sends`.
--
-- The push service answers a send twice: once immediately with a ticket, and
-- once later with a receipt that says whether the handset actually got it. The
-- ticket is what this slice reads, because it already carries the one answer
-- that changes a row here: a token the service knows is dead, which
-- `push_devices` is deleted on. Storing a per-send delivery state would need
-- the second answer, which arrives minutes later on a schedule of its own, and
-- a column for a reader that does not exist is a guess about what it will need.
-- 0012 declined a platform column on the same grounds.
--
-- No `notification_sends.task_id`. What a send named is in `task_notifications`
-- already, keyed the way "exactly once per task" needs it to be, and
-- `payload_summary` carries the words. A second reference would be a second
-- answer to which tasks a message covered.
