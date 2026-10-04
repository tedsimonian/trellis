-- A gardener's answers reach the account, so a new phone gets the diary back.
--
-- `decisions/0039` holds why. Until this file every "Done" lived only in the
-- phone's answer log. Signing out erased it, a reinstall lost it, and a second
-- phone never saw it, while the removal sheet promised that the diary keeps
-- everything.
--
-- ---------------------------------------------------------------------------
-- Why a table of its own and not `tasks`.
-- ---------------------------------------------------------------------------
--
-- The phone plans its own season and names its own cards. A card's id is the
-- device's, and no row in `tasks` carries it: `tasks` holds what the engine
-- promoted, and `promote_candidate` is the only way in. So `set_task_status`
-- has nothing to move for a card the phone drew, and an answer to one has
-- nowhere to land but here.
--
-- A row is one answer as the phone logged it, with the card it answered. The
-- card is what lets the diary be read back on a phone whose own plan never
-- held it. It is a candidate, a template and its figures, never prose: the
-- phone draws the diary lines from it, as it does for every card it holds.
-- Nothing on the server reads it, and the engine is granted nothing here.
--
-- The ids inside are the account's wherever the phone knows them, so two
-- phones name the same card the same way. Where a planting never reached the
-- account the phone's own id stays, because no other name for it exists.
--
-- ---------------------------------------------------------------------------
-- Why there is no space or planting reference.
-- ---------------------------------------------------------------------------
--
-- Deleting a bed archives it and removing a planting ends it, and neither may
-- take the diary with it. A foreign key would either refuse the removal or
-- cascade the history away. The row hangs off the profile alone, so deleting
-- the account is the one thing that removes it, as `0043` asks.
--
-- ---------------------------------------------------------------------------
-- Why an answer is never changed.
-- ---------------------------------------------------------------------------
--
-- The answer log is a history: a later answer to the same card is a new row,
-- and the latest one stands. So the key is the card and the moment, an answer
-- sent twice is the same row, and there is no function that updates or deletes
-- one.

CREATE TABLE answers (
  profile_id   uuid        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  task_key     text        NOT NULL CHECK (task_key <> ''),
  occurred_at  timestamptz NOT NULL,
  answer       text        NOT NULL CHECK (answer IN ('done', 'declined', 'not-today', 'not-yet')),
  answered_on  date        NOT NULL,
  effective_on date,
  source       text        CHECK (source IN ('just-now', 'yesterday', 'picker')),
  last_of_it   boolean,
  card         jsonb       CHECK (card IS NULL OR jsonb_typeof(card) = 'object'),
  received_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, task_key, occurred_at),
  CHECK ((answer = 'done') = (effective_on IS NOT NULL AND source IS NOT NULL)),
  CHECK (answer = 'done' OR last_of_it IS NULL)
);

COMMENT ON TABLE answers IS
  'Every answer a gardener gave a card on a phone, with the card it answered. Never changed: a later answer to the same card is a new row and the latest stands.';

COMMENT ON COLUMN answers.task_key IS
  'The card''s id, with the space and planting named by the account''s ids wherever the phone held them.';

COMMENT ON COLUMN answers.card IS
  'The candidate the answer was given to, in the same ids as task_key. Read back by the phone to draw the diary; nothing on the server reads it.';

ALTER TABLE answers ENABLE ROW LEVEL SECURITY;

CREATE POLICY answers_owner_read ON answers FOR SELECT USING (
  profile_id = current_profile_id()
);

GRANT SELECT ON answers TO authenticated;

-- ---------------------------------------------------------------------------
-- Recording one.
-- ---------------------------------------------------------------------------
--
-- The phone retries an answer until the account takes it, so a request that
-- timed out and landed anyway must cost nothing: the second insert meets the
-- key and does nothing. That is why this write may be retried where the four
-- garden writes may not. It answers whether this call was the one that wrote
-- the row.
--
-- A malformed answer is refused by the casts and the checks above rather than
-- stored, and the phone records the refusal instead of trying again.
--
-- The profile comes from the session and never from the caller, and
-- `search_path` is pinned, because `SECURITY DEFINER` bypasses row level
-- security. No role gains an INSERT on the table; they gain this.
CREATE FUNCTION record_answer(p_answer jsonb) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'record_answer needs a signed-in caller';
  END IF;
  IF p_answer IS NULL OR jsonb_typeof(p_answer) <> 'object' THEN
    RAISE EXCEPTION 'an answer is recorded as an object';
  END IF;

  INSERT INTO answers (
    profile_id, task_key, occurred_at, answer, answered_on, effective_on, source, last_of_it, card
  )
  SELECT v_caller, a.task_key, a.occurred_at, a.answer, a.answered_on, a.effective_on, a.source,
         a.last_of_it, nullif(p_answer -> 'card', 'null'::jsonb)
  FROM jsonb_to_record(p_answer) AS a(
    task_key     text,
    occurred_at  timestamptz,
    answer       text,
    answered_on  date,
    effective_on date,
    source       text,
    last_of_it   boolean
  )
  ON CONFLICT (profile_id, task_key, occurred_at) DO NOTHING;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION record_answer(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION record_answer(jsonb) TO authenticated;
