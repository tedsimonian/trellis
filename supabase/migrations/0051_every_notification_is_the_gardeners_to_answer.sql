-- Every notification the product sends is the gardener's to turn off.
--
-- Playing the You tab on 11 September 2026 turned up the one thing it would
-- not let a gardener change: "frost warnings cannot be changed, we should
-- allow the user to change that. Every notification should be adjustable".
-- That row really was fixed. `profiles.daily_digest_enabled` gates the two
-- digest channels and nothing anywhere gated the interrupt, which 0016 wrote
-- down as deliberate: "The frost interrupt is deliberately not switchable".
--
-- So the answer stops being a boolean about the digest and becomes an answer
-- per kind of message, and the frost warning is one of the kinds.
--
-- ---------------------------------------------------------------------------
-- Why a table and not a column per kind.
-- ---------------------------------------------------------------------------
--
-- This is the argument 0028 makes for `planting_supply_marks`, one level up:
-- the kinds are a vocabulary that grows, so a row per answer is what lets a
-- third arrive without a migration onto every profile and without a second
-- parameter on the setter. A column per kind would make each new kind a
-- migration on the widest per-person table in the schema and a changed function
-- signature beside it, which is a schema change for what ought to be a data
-- change.
--
-- The primary key is the pair, so an answer restated is the same row rather
-- than a second one. What the gardener said last is what stands, because this
-- is a fact about what they want rather than a history of what they wanted.
--
-- ---------------------------------------------------------------------------
-- What no row means.
-- ---------------------------------------------------------------------------
--
-- The kind's own declared default, which is `NOTIFICATION_KINDS` in
-- `packages/domain/src/notifications.ts` and `notificationIsWanted` beside it.
-- Absence is the ordinary case rather than an edge of it: a gardener has
-- answered none of these until they open the view, and a kind added tomorrow is
-- unanswered by everybody on the day it lands.
--
-- So there is deliberately no default written into this table and no backfill
-- of the kinds that are on. Writing a row per profile per kind would state
-- answers nobody gave, and it would have to be written again for every kind the
-- catalogue ever gains.

CREATE TABLE notification_preferences (
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  kind       notification_kind NOT NULL,
  enabled    boolean NOT NULL,
  -- When the gardener last said it. Nothing reads it: the answer is the answer
  -- and the day they gave it settles nothing. It is here because a row with no
  -- time on it cannot be reasoned about later at all, which is the same
  -- sentence `planting_supply_marks.said_at` carries.
  said_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, kind)
);

COMMENT ON TABLE notification_preferences IS
  'What one gardener has said about one kind of message. No row is the kind''s own declared default, which notificationIsWanted in @trellis/domain is the one reading of.';

ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

-- One hop, because the row carries the profile itself. The same predicate
-- `profiles_own_read` makes about the row above it.
CREATE POLICY notification_preferences_owner_read ON notification_preferences FOR SELECT USING (
  profile_id = current_profile_id()
);

-- The sender reads every gardener's, as it does every other table it sends from.
CREATE POLICY notification_preferences_engine_read ON notification_preferences TO trellis_app USING (true);

GRANT SELECT ON notification_preferences TO authenticated;
GRANT SELECT ON notification_preferences TO trellis_app;

-- ---------------------------------------------------------------------------
-- Carrying over the one answer that already existed.
-- ---------------------------------------------------------------------------
--
-- `profiles.daily_digest_enabled` has been answerable since 0016 and a gardener
-- who turned the daily message off has to stay turned off. Only the falses are
-- carried, because true is what this table says by saying nothing: a row
-- stating the default would be indistinguishable in effect and would claim an
-- answer that may never have been given.
--
-- Idempotent, so a project that somehow runs this twice ends where it started
-- and never overwrites an answer given since.
INSERT INTO notification_preferences (profile_id, kind, enabled)
SELECT id, 'daily_message', false
  FROM profiles
 WHERE daily_digest_enabled = false
ON CONFLICT (profile_id, kind) DO NOTHING;

-- What that leaves behind, said where somebody reading the column will find it.
-- Nothing reads `daily_digest_enabled` from here on: the sweep that decides who
-- is owed a message reads this table instead. The column is left where it is
-- because every migration in this schema is additive and because it is the
-- record of what was carried over.
COMMENT ON COLUMN profiles.daily_digest_enabled IS
  'Superseded by notification_preferences as of 0051 and read by nothing. Kept because migrations here are additive and because it is what the carry-over was taken from.';

-- ---------------------------------------------------------------------------
-- Answering them.
-- ---------------------------------------------------------------------------
--
-- One call carrying the whole of how the product reaches this gardener: every
-- answer they hold, and the hour the daily message arrives on.
--
-- It is one call rather than one per row, and that is a property the app needs
-- rather than a saved round trip. `apps/app/src/backend/account-writes.ts` keeps one
-- write in the air per setting and drops an offer made while one is out, which
-- is safe only because a setting's write carries the whole of that setting's
-- answer. A press per row would land some and refuse others, and the view would
-- then have to put back an answer the account had really taken.
--
-- The answers travel as one `jsonb` document rather than as a parameter each,
-- for the reason `create_garden` takes one: a parameter list would have to grow
-- with the vocabulary, and growing it is the schema change this table exists to
-- avoid. A key the vocabulary does not hold is refused by the cast rather than
-- ignored, so an older build cannot quietly write an answer to nothing, and a
-- kind the document does not mention is left exactly as it was, which is what
-- lets a build that predates a new kind go on answering the kinds it knows.
--
-- The hour is a parameter beside it and not a key in it, because it is not an
-- answer about a kind: it is one fixed fact about one kind, it is a column on
-- `profiles` rather than a row here, and a vocabulary of answers with one
-- number hidden among them would be a document that means two things.
--
-- It supersedes `set_digest_preference`, which took the hour and a switch this
-- schema no longer reads. That function is left where it is and granted exactly
-- as it was, because nothing here is ever dropped; the app stops calling it.
--
-- The hour is still not checked against quiet hours, for the reason 0016 gives:
-- the window lives in NOTIFICATION_POLICY, which the view that offers the
-- choice and the sweep that honours it both read, and a check constraint here
-- would be a third copy in the place least able to keep up.
--
-- The settled answer travels, never the press, which is the rule every other
-- setter in this schema keeps: a request that timed out and landed anyway costs
-- nothing, and a later run carrying the same answer costs nothing either.
--
-- The profile comes from the session and never from the caller, and
-- `search_path` is pinned, because `SECURITY DEFINER` bypasses row level
-- security. No role gains an INSERT on the table; they gain this.
CREATE FUNCTION set_notification_preferences(p_answers jsonb, p_hour smallint) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_notification_preferences needs a signed-in caller';
  END IF;
  IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'object' THEN
    RAISE EXCEPTION 'the notifications are answered with an object of kind to whether it is wanted';
  END IF;
  IF p_hour IS NULL THEN
    RAISE EXCEPTION 'the daily message is set with the hour it is wanted at';
  END IF;

  UPDATE profiles SET digest_hour_local = p_hour WHERE id = v_caller;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'no profile for the current caller';
  END IF;

  INSERT INTO notification_preferences (profile_id, kind, enabled)
  SELECT v_caller, answer.key::notification_kind, answer.value::boolean
    FROM jsonb_each_text(p_answers) AS answer
  ON CONFLICT (profile_id, kind)
  DO UPDATE SET enabled = excluded.enabled, said_at = now();
END;
$$;

REVOKE ALL ON FUNCTION set_notification_preferences(jsonb, smallint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_notification_preferences(jsonb, smallint) TO authenticated;
