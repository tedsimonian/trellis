-- A "Done" on a hardening-off card can say the gardener did it every day since
-- the last one.
--
-- The phone counts every day since the last Done when it reads this, so the
-- account keeps the answer or a second phone would count one day.
--
-- Null where the answer was not that one, as `last_of_it` is.

ALTER TABLE answers
  ADD COLUMN every_day boolean,
  ADD CONSTRAINT answers_every_day_only_when_done CHECK (answer = 'done' OR every_day IS NULL);

CREATE OR REPLACE FUNCTION record_answer(p_answer jsonb) RETURNS boolean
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
    profile_id, task_key, occurred_at, answer, answered_on, effective_on, source, last_of_it,
    every_day, card, sow_again
  )
  SELECT v_caller, a.task_key, a.occurred_at, a.answer, a.answered_on, a.effective_on, a.source,
         a.last_of_it, a.every_day, nullif(p_answer -> 'card', 'null'::jsonb),
         nullif(p_answer -> 'sow_again', 'null'::jsonb)
  FROM jsonb_to_record(p_answer) AS a(
    task_key     text,
    occurred_at  timestamptz,
    answer       text,
    answered_on  date,
    effective_on date,
    source       text,
    last_of_it   boolean,
    every_day    boolean
  )
  ON CONFLICT (profile_id, task_key, occurred_at) DO NOTHING;

  RETURN FOUND;
END;
$$;
