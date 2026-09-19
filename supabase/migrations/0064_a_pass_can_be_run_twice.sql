-- A daily pass can be run twice.
--
-- Inngest retries a failed step, so a pass re-runs from its beginning and that
-- is ordinary operation rather than an exception. Two halves make the pass safe
-- under it, and both are needed for the sentence to be true.
--
-- **The candidate carries the key of the pass that proposed it.** It is
-- `candidateId` from packages/task-engine/src/generate.ts, which is the space,
-- the planting, the family and the day, and the pass clock beside it. The
-- family carries a variant where one planting can raise that family twice in a
-- pass - a confirmation is asked once per unanswered task - and the variant is
-- what keeps those two apart. The clock is read inside an Inngest step, so it
-- is one value for a run and the same on every retry of it. A retry therefore
-- computes the key the first attempt computed and its insert lands on the row
-- already there rather than beside it, and `one_task_per_candidate` in 0015
-- finally has one candidate row to be unique over instead of a fresh one per
-- attempt.
--
-- The clock rather than the day alone, because a pass is not the only thing
-- that runs one. `runSpacePass` is also reached from `trellis/forecast.changed`,
-- and that pass is meant to reach a different answer on the same day: a card
-- released this morning is superseded and replaced when the weather moves under
-- it. Keyed by the day, that second pass would read as a retry of the first and
-- the replacement card would never be written. Keyed by the run, it is what it
-- is.
--
-- It also makes the stored row the record of what a pass decided, and that is
-- what holds the model still. The reviewer is a model and a model re-judges:
-- the same candidate can be vetoed on one call and approved on the next. Once
-- a pass has written its candidate rows, its retry reads them back before it
-- calls the reviewer, so a candidate that already carries a verdict is neither
-- judged again nor billed again, and a veto cannot become a card on the second
-- attempt. An attempt that fails before those rows land calls the model again,
-- and the second `agent_runs` row is then the honest cost of a call that really
-- happened twice.
--
-- A candidate the retry recovers is rebuilt from that row rather than from the
-- regeneration beside it. Generation reads the garden again, so a planting that
-- moved between attempts can send a rule to a different template, and the copy
-- is rendered from the candidate while the task is written from the row. The
-- template, the slot values, the urgency, the weather dependence and the window
-- are therefore all read back, so the card the gardener is shown and the row it
-- was promoted from say the same thing.
--
-- A recovered candidate then passes the render guard every other one passes.
-- The row it was rebuilt from can name a template a deploy has since changed
-- under it, and decisions/0001 says a record whose prose will not render costs
-- that record and nothing more rather than the pass and every space after it.
--
-- Nullable, because a row written before this migration has no key and a unique
-- index does not compare nulls.
--
-- **Promotion returns the task it already made.** A retry reaches
-- `promote_candidate` with a candidate row that by now has a task. Raising
-- there would fail a step whose work was already done and strand every space
-- later in that hour's loop, so it returns the existing task id and appends no
-- second release event. Everything 0015 established stands: the six copy fields
-- are required, the window and the space are read off the candidate rather than
-- the caller, and `approved` is the only status with a path to a task.

ALTER TABLE task_candidates ADD COLUMN candidate_key text;

CREATE UNIQUE INDEX task_candidates_candidate_key_idx
  ON task_candidates (candidate_key);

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
  IF coalesce(btrim(p_card_body), '') = ''         THEN RAISE EXCEPTION 'a task needs a card body'; END IF;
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
    btrim(p_headline), btrim(p_card_body), btrim(p_instructions),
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
