-- A card can be its headline alone.
--
-- The question asked the day after a heat run is a headline with no body line,
-- so `promote_candidate` no longer refuses an empty card body. Everything else
-- 0064 holds stands: the headline, the instructions and the success criterion
-- are still required, and a retry still returns the task it already made.

CREATE OR REPLACE FUNCTION promote_candidate(
  p_candidate         uuid,
  p_headline          text,
  p_card_body         text,
  p_instructions      text,
  p_diary_headline    text,
  p_diary_note        text,
  p_success_criterion text,
  p_crop_version      integer
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_candidate task_candidates;
  v_task      uuid;
BEGIN
  SELECT * INTO v_candidate FROM task_candidates WHERE id = p_candidate;

  IF v_candidate.id IS NULL THEN
    RAISE EXCEPTION 'candidate not found';
  END IF;
  IF v_candidate.status <> 'approved' THEN
    RAISE EXCEPTION 'only an approved candidate is promoted, and this one is %', v_candidate.status;
  END IF;

  IF coalesce(btrim(p_headline), '') = ''          THEN RAISE EXCEPTION 'a task needs a headline'; END IF;
  IF coalesce(btrim(p_instructions), '') = ''      THEN RAISE EXCEPTION 'a task needs instructions'; END IF;
  IF coalesce(btrim(p_success_criterion), '') = '' THEN RAISE EXCEPTION 'a task needs a success criterion'; END IF;
  IF (nullif(btrim(p_diary_headline), '') IS NULL) <> (nullif(btrim(p_diary_note), '') IS NULL) THEN
    RAISE EXCEPTION 'a task carries both diary lines or neither';
  END IF;

  INSERT INTO tasks (
    garden_space_id, planting_id, candidate_id, template_id, slot_values,
    crop_version, headline, card_body, instructions, diary_headline, diary_note,
    success_criterion, urgency, weather_dependent, window_start, window_end,
    subject_task_id
  )
  VALUES (
    v_candidate.garden_space_id, v_candidate.planting_id, v_candidate.id,
    v_candidate.template_id, v_candidate.slot_values, p_crop_version,
    btrim(p_headline), coalesce(btrim(p_card_body), ''), btrim(p_instructions),
    nullif(btrim(p_diary_headline), ''), nullif(btrim(p_diary_note), ''),
    btrim(p_success_criterion),
    v_candidate.urgency, v_candidate.weather_dependent,
    v_candidate.window_start, v_candidate.window_end,
    v_candidate.subject_task_id
  )
  ON CONFLICT ON CONSTRAINT one_task_per_candidate DO NOTHING
  RETURNING id INTO v_task;

  IF v_task IS NULL THEN
    SELECT id INTO v_task FROM tasks WHERE candidate_id = v_candidate.id;
    RETURN v_task;
  END IF;

  INSERT INTO task_status_events (task_id, from_status, to_status, actor, effective_at)
  VALUES (v_task, NULL, 'released', 'engine', now());

  RETURN v_task;
END;
$$;
