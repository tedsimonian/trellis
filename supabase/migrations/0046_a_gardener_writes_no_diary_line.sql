-- A gardener's answer carries no diary lines of its own.
--
-- `0015_promotion_and_the_written_diary.sql` states the rule this file makes
-- true. Read the long comment above `set_task_status` there first: a completion
-- files the task's own two lines, written from the template and capped by the
-- copy-length gate, and "the caller may not supply its own, because a client
-- that could write the diary could write anything into the one record the
-- product asks a gardener to trust".
--
-- The guard that enforced it reads the status rather than the actor, and one
-- transition walks around it.
--
-- ---------------------------------------------------------------------------
-- The side door.
-- ---------------------------------------------------------------------------
--
-- `trellis_status_change('released', 'cancelled', 'user')` answers `change`,
-- because `released` is not one of the terminal statuses that arm refusal, and
-- `authenticated` holds `EXECUTE` on the function. So a signed-in gardener may
-- cancel their own released task by hand.
--
-- On that path `v_writes` is true: the status is not `completed`, so the first
-- conjunct's `p_status = 'expired' AND p_actor = 'user'` does not hold, and the
-- second conjunct is vacuous. The `IF` that refuses caller-supplied lines is
-- therefore skipped, the `ELSIF` beside it *requires* both of them, and the
-- `CASE` in the insert takes its `ELSE` arm and writes `btrim(p_diary_headline)`
-- into `diary_entries` with `actor = 'user'`.
--
-- The result is arbitrary caller-written prose in a user-marked diary entry, on
-- the gardener's own task. It is not reachable from the app:
-- `apps/app/src/record/post-status.ts` passes neither field, and "I did not"
-- travels as `expired` plus `user`, which files nothing by design. Nothing this
-- product does today depends on the path, so closing it costs nothing.
--
-- The blast radius was always bounded and self-inflicted: the caller is read
-- from their own token, the task is checked against their own space, and what
-- they could write is their own diary. It is closed because it is the only
-- WRITE among three places gardener-typed text reaches somewhere it is read as
-- something else, and because no fence over a prompt can reach a row already in
-- the table. Captain's decision, 29 August 2026.
--
-- ---------------------------------------------------------------------------
-- What changes, which is the actor rather than the status.
-- ---------------------------------------------------------------------------
--
-- Two edits and no new mechanism.
--
-- A guard in front of everything else: a `user` call may supply neither line,
-- whatever status it names. That is the rule `0015` wrote down, said about the
-- actor it was always about. Reading the status instead is what left one
-- transition uncovered, and it would leave the next one uncovered too.
--
-- And `v_writes` says the same thing where it decides whether an entry is filed
-- at all: a `user` call that is not a completion files nothing. That
-- generalises `0015`'s own `expired AND user` clause rather than replacing it,
-- and it is what keeps a user cancellation answerable: the caller may not
-- supply the lines, so requiring them would refuse the transition by a second
-- route and with a message about diary prose nobody asked to write.
--
-- So a gardener cancelling their own task moves the status, appends the
-- `task_status_events` row that is the real record of it, and writes no diary
-- entry. The engine is untouched at every status: for `p_actor = 'engine'` both
-- expressions above are the ones `0015` shipped, term for term.
--
-- The `ELSIF` that requires both lines is now reachable by the engine alone,
-- which is what its own message already claims: a cancellation and an engine
-- expiry are the agent speaking about its own decision, and no template covers
-- them.
--
-- A gardener-written diary entry, if the product ever wants one, gets a named
-- function of its own rather than a side door on a status change. That is the
-- shape every other client write in this schema already takes.
CREATE OR REPLACE FUNCTION set_task_status(
  p_task           uuid,
  p_status         task_status,
  p_actor          status_actor,
  p_reason         status_reason,
  p_detail         text,
  p_effective      timestamptz,
  p_diary_headline text DEFAULT NULL,
  p_diary_note     text DEFAULT NULL
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_task    tasks;
  v_owner   uuid;
  v_caller  uuid := current_profile_id();
  v_verdict text;
  v_kind    diary_entry_kind;
  v_writes  boolean;
BEGIN
  SELECT t.* INTO v_task FROM tasks t WHERE t.id = p_task;
  IF v_task.id IS NULL THEN
    RAISE EXCEPTION 'task not found';
  END IF;
  SELECT g.profile_id INTO v_owner FROM garden_spaces g WHERE g.id = v_task.garden_space_id;

  IF p_actor = 'user' THEN
    IF v_owner IS DISTINCT FROM v_caller THEN
      RAISE EXCEPTION 'task does not belong to the current profile';
    END IF;
  ELSIF v_caller IS NOT NULL THEN
    RAISE EXCEPTION 'a signed-in caller may only act as the user';
  END IF;

  -- Whose words a supplied line would be, asked before anything else is decided.
  -- Caller-supplied lines are the agent explaining a decision no template covers,
  -- so only the engine may carry them. A gardener's answer is filed from the task
  -- itself or filed not at all.
  IF p_actor = 'user' AND (p_diary_headline IS NOT NULL OR p_diary_note IS NOT NULL) THEN
    RAISE EXCEPTION 'a gardener''s answer carries no diary lines of its own';
  END IF;

  IF p_effective > now()          THEN RAISE EXCEPTION 'completion time cannot be in the future'; END IF;
  IF p_effective < v_task.created_at THEN RAISE EXCEPTION 'completion time cannot precede the task'; END IF;

  v_verdict := trellis_status_change(v_task.status, p_status, p_actor);
  IF v_verdict = 'repeat' THEN
    RETURN false;
  END IF;
  IF v_verdict <> 'change' THEN
    RAISE EXCEPTION 'a task cannot go from % to % (actor %)', v_task.status, p_status, p_actor;
  END IF;

  -- Which entry this is, and therefore whose words it carries.
  v_kind := CASE p_status
    WHEN 'completed' THEN 'task_completed'
    WHEN 'cancelled' THEN 'task_cancelled'
    ELSE 'task_expired'
  END;
  -- Two reasons an entry is not written, and they are different reasons.
  -- Anything a gardener answers that is not a completion files nothing: a
  -- gardener saying they did not do something is a fact rather than an
  -- assumption, nothing happened in the garden to write down, and the lines that
  -- would say otherwise are refused above. A task with no diary lines is a
  -- confirmation, and answering a question is not something that happened in the
  -- garden either.
  v_writes := NOT (p_actor = 'user' AND p_status <> 'completed')
              AND (p_status <> 'completed' OR v_task.diary_headline IS NOT NULL);

  IF p_status = 'completed' OR NOT v_writes THEN
    IF p_diary_headline IS NOT NULL OR p_diary_note IS NOT NULL THEN
      RAISE EXCEPTION 'this entry is written from the task itself, so it takes no diary lines';
    END IF;
  ELSIF coalesce(btrim(p_diary_headline), '') = '' OR coalesce(btrim(p_diary_note), '') = '' THEN
    RAISE EXCEPTION 'a % needs both diary lines, because nothing else says why', p_status;
  END IF;

  UPDATE tasks SET status = p_status, status_changed_at = now() WHERE id = p_task;

  INSERT INTO task_status_events (
    task_id, from_status, to_status, actor, actor_profile_id,
    reason, reason_detail, effective_at
  )
  VALUES (
    p_task, v_task.status, p_status, p_actor,
    CASE WHEN p_actor = 'user' THEN v_caller ELSE NULL END,
    p_reason, p_detail, p_effective
  );

  IF v_writes THEN
    INSERT INTO diary_entries (
      garden_space_id, kind, effective_at, headline, body,
      task_id, planting_id, crop_version, actor
    )
    VALUES (
      v_task.garden_space_id, v_kind, p_effective,
      CASE WHEN p_status = 'completed' THEN v_task.diary_headline ELSE btrim(p_diary_headline) END,
      CASE WHEN p_status = 'completed' THEN v_task.diary_note     ELSE btrim(p_diary_note)     END,
      p_task, v_task.planting_id, v_task.crop_version, p_actor
    );
  END IF;

  RETURN true;
END;
$$;
