-- Three things this schema described and could not yet do.
--
--   1. Promotion. Plan section 5.8 states that promotion is the only INSERT path
--      into `tasks`, and 0006 granted the engine table-level INSERT, so it was a
--      convention rather than a rule. It is a rule from here on.
--   2. The diary write. 0005 created `diary_entries` and said the entry is
--      "written in the same transaction as the event that caused it", and then
--      nothing wrote one. `set_task_status` moved a status and appended an event
--      and left the book empty.
--   3. The status lattice. `set_task_status` accepted every transition, so a
--      completed task could be un-completed, a cancellation could be repeated,
--      and a retried send from a phone that had been out of signal appended a
--      second event and would have filed a second diary entry for one job.
--
-- Everything here is additive except `set_task_status` itself, which is dropped
-- and rewritten because its return type changes. Nothing that landed is edited.

-- ---------------------------------------------------------------------------
-- 1. A diary entry is two lines, because the diary draws two.
-- ---------------------------------------------------------------------------

-- The design system's diary entry is "a date in the margin, a sentence in the
-- serif, and a line saying where", with the note under the serif line and two
-- lines as its ceiling. `tasks` has carried that pair since 0011, as
-- `diary_headline` and `diary_note`, and `diary_entries` carried one `body`
-- column, so filing a task's own words into the book would have had to join them
-- into a single string and the diary would have had to split them again to draw
-- itself. A string that is split on the way out is a two-column table with the
-- schema left out.
--
-- NOT NULL with no default, for the reason 0011 and 0014 give: nothing has ever
-- written this table at run time, so there is no back-fill and no row that could
-- be missing one, and a default would let a writer that forgot the column file
-- an entry with no line at the top of it.
ALTER TABLE diary_entries ADD COLUMN headline text NOT NULL;

-- ---------------------------------------------------------------------------
-- 1b. A task may have no diary lines at all, and exactly one family has none.
-- ---------------------------------------------------------------------------

-- 0011 made the pair NOT NULL because every template declared both and nothing
-- had ever written the table. `observe.confirm` is the template that does not,
-- and the reason is not an omission.
--
-- The diary records what happened in the garden. Answering a question is not
-- something that happened in the garden: it is how the record of something else
-- gets settled. A confirmation that filed its own entry would put "checked the
-- beetroot" beside "watered the beetroot" for one action, and the design
-- system's diary card is explicit that a diary which does that has become a log.
--
-- Nullable, and the check keeps the pair together, because a task with a
-- headline and no note would file an entry with nothing under the serif line.
ALTER TABLE tasks ALTER COLUMN diary_headline DROP NOT NULL;
ALTER TABLE tasks ALTER COLUMN diary_note     DROP NOT NULL;
ALTER TABLE tasks ADD CONSTRAINT diary_lines_together CHECK (
  (diary_headline IS NULL) = (diary_note IS NULL)
);

-- ---------------------------------------------------------------------------
-- 1c. A task may be about another task, and exactly one family is.
-- ---------------------------------------------------------------------------

-- `observe.confirm` asks the gardener what happened to a job whose window closed
-- with nothing said. Plan section 5.10, and it is the mechanism behind the
-- vision's rule that the user's input is always the source of truth: without it
-- the engine can only assume, and an assumption written as a fact is the failure
-- the whole `status_actor` vocabulary exists to prevent.
--
-- Answering the question writes a status on the job it asks about, so the
-- question has to name it. A typed column rather than a key inside `slot_values`,
-- because it is a reference and the database is where a reference is checked: a
-- confirmation pointing at a task that has been purged is a card whose two
-- answers both fail, and `ON DELETE CASCADE` removes the question with the job
-- rather than leaving it unanswerable.
--
-- Nullable, because every other family is about a plant and not about a job.
-- There is no constraint tying it to the family: the family is derived from
-- `template_id` in TypeScript and a `LIKE` over a template identifier is a
-- second definition of the same thing, in the place least able to keep up with
-- the catalogue. `familyOf` is the one definition, and `confirm.test.ts` is what
-- holds the rule.
--
-- The immutability trigger in 0005 covers this the day it lands, with no change
-- there, because it compares the whole row as jsonb minus the two mutable keys.
ALTER TABLE task_candidates ADD COLUMN subject_task_id uuid REFERENCES tasks(id) ON DELETE CASCADE;
ALTER TABLE tasks           ADD COLUMN subject_task_id uuid REFERENCES tasks(id) ON DELETE CASCADE;

-- A task never asks about itself, which a self-reference would let it do on a
-- row written by hand.
ALTER TABLE tasks ADD CONSTRAINT subject_is_another_task CHECK (subject_task_id <> id);

-- The read the app makes: given a job, is there a question open about it. One
-- row at a time and always by subject, so the index is on that column.
CREATE INDEX tasks_subject_idx ON tasks (subject_task_id) WHERE subject_task_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 2. The status lattice, written once over plain scalars.
-- ---------------------------------------------------------------------------

-- The shape `trellis_task_window_state` established in 0005: the rule itself
-- over scalars, so the function that enforces it and the TypeScript that has to
-- predict it can be run against each other. `statusChangeVerdict` in
-- packages/domain/src/status.ts is the same function, and the agreement test in
-- packages/db/src/status-lattice.test.ts runs both over every combination of
-- from, to and actor.
--
-- Three answers rather than a boolean, because a repeat and a refusal are
-- different events. A phone that was in a garden with no signal retries what it
-- could not send, and the retry of a completion that already landed must not
-- append a second event or file a second diary entry; it must also not look like
-- a failure, or the answer would sit in the outbox for ever.
--
-- The fourth rule is the one that comes from the vision rather than from
-- engineering, and it is the reason this is a lattice and not a state machine: a
-- completion beats a cancellation and an expiry, but only the gardener's. The
-- engine assumed the job was not done, the gardener says it was, and the
-- gardener wins, because the user's input is always the source of truth. Both
-- events stay in the log, and the pair is the evidence that the assumption was
-- wrong.
CREATE FUNCTION trellis_status_change(
  p_from  task_status,
  p_to    task_status,
  p_actor status_actor
) RETURNS text
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    -- A task is only ever released by promotion, and `pending` is reserved and
    -- unwritten per plan section 4.9.
    WHEN p_to IN ('released', 'pending')                          THEN 'refused'
    WHEN p_from = p_to                                            THEN 'repeat'
    -- A completion is a fact the gardener reported. Nothing overrides it.
    WHEN p_from = 'completed'                                     THEN 'refused'
    WHEN p_from NOT IN ('completed', 'cancelled', 'expired')      THEN 'change'
    WHEN p_to = 'completed' AND p_actor = 'user'                  THEN 'change'
    ELSE 'refused'
  END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Promotion, and the revoke that makes it the only door.
-- ---------------------------------------------------------------------------

-- One task per candidate, said by the schema rather than by the function.
--
-- Promotion has to be idempotent, because the pass that calls it runs daily and
-- a retry after a partial failure is ordinary operation. Left to the function it
-- would be a SELECT followed by an INSERT, which two concurrent passes can both
-- pass. A unique constraint cannot be raced.
--
-- It also removes the need for a `promoted` value in `task_candidate_status`.
-- Whether a candidate has been promoted is exactly whether a task cites it, so
-- reading it off the data is one fact where a status column would be two that
-- can disagree.
ALTER TABLE tasks ADD CONSTRAINT one_task_per_candidate UNIQUE (candidate_id);

-- The only INSERT path into `tasks`.
--
-- What it takes and what it refuses to take is the whole design. The six copy
-- fields are parameters, because language is written in TypeScript from a
-- template and no model and no SQL writes a word of it. Everything else is read
-- off the candidate row: the space, the planting, the template, the slot values,
-- the urgency, whether it is weather dependent, and both ends of the window. So
-- promotion cannot move a task into another gardener's space, cannot widen a
-- window the validator sized, and cannot promote a candidate under a template
-- other than its own. A synthesis step that got the wrong candidate produces a
-- task with mismatched words, which is visible; one that could also carry its
-- own window would produce a task nothing could trace.
--
-- `approved` and nothing else, because that is what plan section 5.8 says
-- promotion reads. The review pass is advisory and veto-only, and this is the
-- line that makes "it cannot approve what the validator rejected" true: a
-- `rejected` or `vetoed` candidate has no path to a task at all.
--
-- SECURITY DEFINER for the reason every other write path here is: the INSERT
-- privilege is revoked below and no caller gains one, they gain this. The engine
-- is the only role granted it. The phone is not, and there is nothing here for
-- it: a client that could promote could hand itself work the validator refused.
CREATE FUNCTION promote_candidate(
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

  -- Six fields and every one of them required. A task with no card body is a
  -- card that cannot be drawn, and a task with no success criterion is a job the
  -- gardener cannot tell worked. The columns are already NOT NULL; this catches
  -- the emptier failure of a synthesis step that returned a blank string.
  IF coalesce(btrim(p_headline), '') = ''          THEN RAISE EXCEPTION 'a task needs a headline'; END IF;
  IF coalesce(btrim(p_card_body), '') = ''         THEN RAISE EXCEPTION 'a task needs a card body'; END IF;
  IF coalesce(btrim(p_instructions), '') = ''      THEN RAISE EXCEPTION 'a task needs instructions'; END IF;
  IF coalesce(btrim(p_success_criterion), '') = '' THEN RAISE EXCEPTION 'a task needs a success criterion'; END IF;
  -- The diary pair is optional and travels together. Both absent is the
  -- confirmation family, which files no entry; one of the two is a synthesis
  -- step halfway through writing an entry.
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
  RETURNING id INTO v_task;

  -- The release event, so the log's first row for every task is how it began.
  -- `actor = 'engine'` because releasing is the deterministic pipeline acting,
  -- and `effective_at` is now because releasing is not backdated work.
  INSERT INTO task_status_events (task_id, from_status, to_status, actor, effective_at)
  VALUES (v_task, NULL, 'released', 'engine', now());

  RETURN v_task;
END;
$$;

-- No diary entry here, deliberately.
--
-- `diary_entry_kind` carries `task_released` and this does not write one. The
-- design system's diary draws the day's plan as a band below today, read from
-- the day's own tasks, rather than as written rows: a book with one entry per
-- job the product asked for would bury the entries about what actually happened
-- in the garden under the ones about what was suggested. `task_released` stays
-- declared and unwritten, which is the same posture `pending` takes in
-- `task_status`, and for the same stated reason.

-- Layer 1 of the immutability design said the application role holds no
-- table-level UPDATE on `tasks`. This is the other half: it holds no INSERT
-- either. Promotion is now the only door, and it is a door that reads the
-- candidate rather than trusting its caller.
REVOKE INSERT ON tasks FROM trellis_app;

REVOKE ALL ON FUNCTION promote_candidate(uuid, text, text, text, text, text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION promote_candidate(uuid, text, text, text, text, text, text, integer) TO trellis_app;

-- ---------------------------------------------------------------------------
-- 4. The status change, with the lattice and the diary entry on it.
-- ---------------------------------------------------------------------------

-- Dropped rather than replaced, because the return type changes from void to
-- boolean and PostgreSQL will not replace a function across that. The grant in
-- 0006 goes with it and is re-issued below.
DROP FUNCTION set_task_status(uuid, task_status, status_actor, status_reason, text, timestamptz);

-- The single write path for a status change, now writing the book as well as
-- the log.
--
-- Everything 0005 established is unchanged and still load bearing: ownership is
-- re-checked by hand because SECURITY DEFINER bypasses row level security, the
-- search path is pinned, the actor is derived from whether there is a signed-in
-- caller rather than from what the caller claims, and `effective_at` cannot be
-- in the future or precede the task. Three things are new.
--
-- **It returns whether anything changed.** A repeat is not a failure. A phone
-- that was in a garden with no signal retries what it could not send, and the
-- retry of a completion that already landed has to be told "already done" rather
-- than either appending a second event or raising, because raising would leave
-- the answer in the outbox for ever. `trellis_status_change` decides.
--
-- **It writes the diary entry in the same transaction.** Plan section 4.5: the
-- diary is written rather than derived, so that correcting a crop record cannot
-- retroactively change what the gardener was told. Written in a second statement
-- from the application it would be a second transaction, and a crash between the
-- two would leave a completed task with no entry, which is the same dishonesty
-- arriving by a different road.
--
-- **Where the words come from depends on which entry it is**, and that is the
-- part worth reading twice.
--
--   A completion files the task's own two lines. They were written from the
--   template the task was written from, in the past tense, and capped by the
--   copy-length gate. The caller may not supply its own, because a client that
--   could write the diary could write anything into the one record the product
--   asks a gardener to trust.
--
--   A cancellation and an engine expiry are the agent speaking about its own
--   decision, and no template covers them, so the caller supplies both lines and
--   the call is refused without them. Plan section 5.7 is explicit that a
--   cancelled task "does not silently vanish" and carries "one line of plain text
--   saying why", and a nullable parameter is how that becomes optional in
--   practice and then absent in a hurry.
--
--   A user expiry files nothing. `diary_entry_kind.task_expired` says a window
--   closing is an assumption "where the actor is the engine". A gardener saying
--   they did not do something is a fact, not an assumption, and nothing happened
--   in the garden to write down: the record simply closes.
CREATE FUNCTION set_task_status(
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
  -- A gardener saying they did not do something is a fact rather than an
  -- assumption, and nothing happened in the garden to write down. A task with no
  -- diary lines is a confirmation, and answering a question is not something
  -- that happened in the garden either.
  v_writes := NOT (p_status = 'expired' AND p_actor = 'user')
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

REVOKE ALL ON FUNCTION set_task_status(uuid, task_status, status_actor, status_reason, text, timestamptz, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_task_status(uuid, task_status, status_actor, status_reason, text, timestamptz, text, text) TO authenticated;
-- The engine holds it too, and from here on it is how the engine writes a
-- status: it already had the column grant and the event insert, but neither of
-- those files the diary entry that has to land in the same transaction.
GRANT EXECUTE ON FUNCTION set_task_status(uuid, task_status, status_actor, status_reason, text, timestamptz, text, text) TO trellis_app;

-- The diary lane, newest first, for one space. The one read the app makes.
CREATE INDEX diary_entries_task_idx ON diary_entries (task_id);
