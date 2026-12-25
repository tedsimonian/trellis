CREATE FUNCTION public.rebuild_list_people()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', person.id,
      'clerk_user_id', person.clerk_user_id,
      'country_code', person.country_code,
      'spaces', (
        SELECT count(*) FROM rebuild.spaces AS space WHERE space.person_id = person.id
      ),
      'containers', (
        SELECT count(*) FROM rebuild.containers AS container WHERE container.person_id = person.id
      ),
      'plantings', (
        SELECT count(*) FROM rebuild.plantings AS planting WHERE planting.person_id = person.id
      )
    ) ORDER BY person.created_at)
    FROM rebuild.people AS person
    WHERE person.deleted_at IS NULL
  ), '[]'::jsonb);
END;
$$;

CREATE FUNCTION public.rebuild_list_journal_usage()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', answer.id,
      'person_id', answer.person_id,
      'task_id', answer.task_id,
      'outcome', answer.outcome,
      'reason', answer.reason,
      'answered_at', answer.answered_at,
      'action_name', task.action_name,
      'wording', task.wording
    ) ORDER BY answer.answered_at DESC)
    FROM rebuild.journal_answers AS answer
    JOIN rebuild.journal_tasks AS task ON task.id = answer.task_id
  ), '[]'::jsonb);
END;
$$;

CREATE FUNCTION public.rebuild_record_journal_answer(
  p_person_id uuid,
  p_task_id uuid,
  p_outcome text,
  p_reason text,
  p_note text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_task rebuild.journal_tasks%ROWTYPE;
  v_answer_id uuid;
  v_status text;
BEGIN
  IF p_outcome IS NULL OR p_outcome NOT IN ('done', 'declined', 'not-today', 'not-yet') THEN
    RAISE EXCEPTION 'rebuild_record_journal_answer needs a known outcome';
  END IF;
  SELECT * INTO v_task
  FROM rebuild.journal_tasks
  WHERE id = p_task_id AND person_id = p_person_id;
  IF v_task.id IS NULL THEN
    RAISE EXCEPTION 'rebuild_record_journal_answer found no task';
  END IF;
  SELECT id INTO v_answer_id
  FROM rebuild.journal_answers
  WHERE task_id = p_task_id AND person_id = p_person_id
  ORDER BY answered_at DESC
  LIMIT 1;
  IF v_answer_id IS NOT NULL THEN
    RETURN jsonb_build_object('id', v_answer_id, 'already_recorded', true);
  END IF;
  INSERT INTO rebuild.journal_answers (task_id, person_id, outcome, reason)
  VALUES (p_task_id, p_person_id, p_outcome, p_reason)
  RETURNING id INTO v_answer_id;
  v_status := CASE WHEN p_outcome = 'done' THEN 'completed' ELSE 'cancelled' END;
  UPDATE rebuild.journal_tasks SET status = v_status WHERE id = p_task_id;
  IF p_note IS NOT NULL AND p_note <> '' THEN
    INSERT INTO rebuild.journal_notes (day_id, person_id, body)
    VALUES (v_task.day_id, p_person_id, p_note);
  END IF;
  RETURN jsonb_build_object('id', v_answer_id, 'already_recorded', false);
END;
$$;

REVOKE ALL ON FUNCTION public.rebuild_list_people() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_list_journal_usage() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_record_journal_answer(uuid, uuid, text, text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.rebuild_list_people() TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_list_journal_usage() TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_record_journal_answer(uuid, uuid, text, text, text) TO service_role;
