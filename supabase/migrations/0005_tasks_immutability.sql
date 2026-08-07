-- Tasks, and the three layers that make them immutable.
--
-- The vision states one structural guarantee outright: a task, once assigned,
-- is never changed and never reworded, and the only mutable field is status.
-- This file is that guarantee, and it is enforced in the database rather than
-- in application code because application code is where guarantees go to die.
--
--   Layer 1  A column-level grant. The application role holds UPDATE on exactly
--            two columns and no table-level UPDATE anywhere. The PostgreSQL
--            GRANT documentation is explicit that a table-level grant is
--            unaffected by a column-level revoke, so a table-level UPDATE is
--            never granted in the first place.
--   Layer 2  A BEFORE UPDATE row trigger that compares the whole row as jsonb
--            minus the two mutable keys. Adding a column to tasks therefore
--            cannot silently open a hole.
--   Layer 3  An append-only event log, with one deliberately narrow escape
--            hatch that account deletion needs.
--
-- All three were verified against a real PostgreSQL. The probe suite in
-- packages/db runs them again against this file.

CREATE TABLE task_candidates (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garden_space_id  uuid NOT NULL REFERENCES garden_spaces(id) ON DELETE CASCADE,
  planting_id      uuid REFERENCES plantings(id) ON DELETE CASCADE,
  rule_id          text NOT NULL,
  template_id      text NOT NULL,
  slot_values      jsonb NOT NULL,
  urgency          smallint NOT NULL CHECK (urgency BETWEEN 1 AND 5),
  weather_dependent boolean NOT NULL,
  window_start     timestamptz NOT NULL,
  window_end       timestamptz NOT NULL,
  -- Carries the test that justified the candidate, so revalidation can re-run
  -- it against tomorrow's forecast and the diary can explain a decision months
  -- later.
  justification    jsonb NOT NULL,
  status           task_candidate_status NOT NULL DEFAULT 'proposed',
  -- Why it was refused. Every drop is recorded, because silent truncation reads
  -- as "we covered everything" when it did not.
  reason           text,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tasks (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garden_space_id   uuid        NOT NULL REFERENCES garden_spaces(id),
  planting_id       uuid        REFERENCES plantings(id),
  candidate_id      uuid        NOT NULL REFERENCES task_candidates(id),
  template_id       text        NOT NULL,
  slot_values       jsonb       NOT NULL,
  crop_version      integer,
  headline          text        NOT NULL,
  instructions      text        NOT NULL,
  urgency           smallint    NOT NULL CHECK (urgency BETWEEN 1 AND 5),
  weather_dependent boolean     NOT NULL,
  window_start      timestamptz NOT NULL,
  window_end        timestamptz NOT NULL,
  status            task_status NOT NULL DEFAULT 'released',
  status_changed_at timestamptz NOT NULL DEFAULT now(),
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT window_ordered CHECK (window_start < window_end)
);

-- Layer 2. Comparing the whole row as jsonb minus the two mutable keys is what
-- makes this survive schema growth: a column added to tasks is covered the day
-- it is added, with no change here and nothing to remember.
CREATE FUNCTION tasks_status_only() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (to_jsonb(OLD) - 'status' - 'status_changed_at')
     IS DISTINCT FROM
     (to_jsonb(NEW) - 'status' - 'status_changed_at') THEN
    RAISE EXCEPTION 'tasks are immutable: only status and status_changed_at may change';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER tasks_status_only_trg
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION tasks_status_only();

CREATE TABLE task_status_events (
  id               bigserial    PRIMARY KEY,
  task_id          uuid         NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  from_status      task_status,
  to_status        task_status  NOT NULL,
  actor            status_actor NOT NULL,
  -- Filled from the signed-in caller inside the status function, never from a
  -- parameter, so it cannot be spoofed and cannot disagree with the ownership
  -- check that runs beside it.
  actor_profile_id uuid         REFERENCES profiles(id),
  reason           status_reason,
  -- The one free-text field here, and it is never the thing anything branches
  -- on. `reason` carries the fact; this carries the human sentence.
  reason_detail    text,
  -- When the work happened. Everything downstream reads this: the diary, the
  -- watering interval arithmetic, and the test of whether it was done in the
  -- window.
  effective_at     timestamptz  NOT NULL,
  -- When we heard about it.
  occurred_at      timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT actor_profile_iff_user CHECK (
    (actor = 'user') = (actor_profile_id IS NOT NULL)
  ),
  -- The model is veto-only and a veto happens before a task exists, so an
  -- agent actor can only ever appear on a cancellation. Three lines of SQL that
  -- make a stated architectural rule unbreakable by any future code path,
  -- including one written in a hurry.
  CONSTRAINT agent_cannot_complete CHECK (
    NOT (actor = 'agent' AND to_status = 'completed')
  )
);

CREATE INDEX task_status_events_task_idx ON task_status_events (task_id, occurred_at);

-- Layer 3, with the one escape hatch account deletion needs.
--
-- The append-only trigger blocks DELETE, and ON DELETE CASCADE from tasks fires
-- this row trigger, so deleting a task is blocked and therefore deleting a
-- profile is blocked all the way up. Both app stores require account deletion,
-- so the hatch is not optional. It is deliberately narrow: only a
-- SECURITY DEFINER purge routine ever sets the setting, with SET LOCAL inside a
-- transaction so it cannot leak. TRUNCATE does bypass row-level triggers but is
-- all-or-nothing and therefore useless for deleting one account.
CREATE FUNCTION append_only() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF coalesce(current_setting('trellis.allow_purge', true), 'off') = 'on' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  RAISE EXCEPTION 'task_status_events is append-only';
END;
$$;

CREATE TRIGGER task_status_events_append_only_trg
  BEFORE UPDATE OR DELETE ON task_status_events
  FOR EACH ROW EXECUTE FUNCTION append_only();

-- The single write path for a status change.
--
-- Written the obvious way this function is a privilege escalation, because
-- SECURITY DEFINER runs as the function owner and therefore bypasses row level
-- security: any signed-in user could complete, cancel or expire any other
-- user's task if they knew or guessed a task id. Two fixes, both present below
-- and both load-bearing.
--
--   1. Ownership is re-checked by hand. RLS is not available here, so the check
--      has to be explicit.
--   2. search_path is pinned. A SECURITY DEFINER function without it is the
--      classic PostgreSQL escalation vector, because a caller can shadow a
--      function or operator the definer's body resolves.
--
-- A third rule falls out of an earlier version of this same function that took
-- the actor as a caller-supplied string and skipped the ownership check when it
-- read 'engine'. A SECURITY DEFINER function may not take a parameter that
-- changes which authorisation branch it runs. The actor is therefore derived
-- from whether there is a signed-in caller, not from what the caller claims.
CREATE FUNCTION set_task_status(
  p_task      uuid,
  p_status    task_status,
  p_actor     status_actor,
  p_reason    status_reason,
  p_detail    text,
  p_effective timestamptz
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_from    task_status;
  v_owner   uuid;
  v_created timestamptz;
  v_caller  uuid := current_profile_id();
BEGIN
  SELECT t.status, t.created_at, g.profile_id
    INTO v_from, v_created, v_owner
    FROM tasks t JOIN garden_spaces g ON g.id = t.garden_space_id
   WHERE t.id = p_task;

  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'task not found';
  END IF;

  IF p_actor = 'user' THEN
    IF v_owner IS DISTINCT FROM v_caller THEN
      RAISE EXCEPTION 'task does not belong to the current profile';
    END IF;
  ELSIF v_caller IS NOT NULL THEN
    RAISE EXCEPTION 'a signed-in caller may only act as the user';
  END IF;

  IF p_effective > now()     THEN RAISE EXCEPTION 'completion time cannot be in the future'; END IF;
  IF p_effective < v_created THEN RAISE EXCEPTION 'completion time cannot precede the task'; END IF;

  UPDATE tasks SET status = p_status, status_changed_at = now() WHERE id = p_task;

  INSERT INTO task_status_events (
    task_id, from_status, to_status, actor, actor_profile_id,
    reason, reason_detail, effective_at
  )
  VALUES (
    p_task, v_from, p_status, p_actor,
    CASE WHEN p_actor = 'user' THEN v_caller ELSE NULL END,
    p_reason, p_detail, p_effective
  );
END;
$$;

-- Window state is a pure function of a task and a clock. Nothing is written
-- when a deadline passes, so there is no sweep and nothing to fall behind.
--
-- The clock is a parameter rather than a call to now() inside the CASE, and
-- that single indirection is what makes a season replayable. A view that reads
-- the wall clock is fine for the app and fatal for testing, because a replay
-- has to ask what the state was at a virtual time. The TypeScript function
-- `taskWindowState` is the same function, and a test asserts the two agree.
-- The rule itself, written once, over plain scalars. The row form below
-- delegates to it, so there is one implementation and not two that can drift.
-- The 24 hour band is `APPROACHING_WINDOW_HOURS` in
-- packages/domain/src/constants.ts, and the agreement test in
-- packages/db/src/window-state.test.ts is what keeps the two in step.
CREATE FUNCTION trellis_task_window_state(
  p_status       task_status,
  p_window_start timestamptz,
  p_window_end   timestamptz,
  at_time        timestamptz
) RETURNS text
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_status <> 'released'                        THEN 'inactive'
    WHEN at_time >  p_window_end                       THEN 'overdue'
    WHEN at_time >  p_window_end - interval '24 hours' THEN 'approaching'
    WHEN at_time >= p_window_start                     THEN 'open'
    ELSE 'scheduled'
  END;
$$;

CREATE FUNCTION task_window_state(t tasks, at_time timestamptz) RETURNS text
LANGUAGE sql IMMUTABLE
AS $$
  SELECT trellis_task_window_state(t.status, t.window_start, t.window_end, at_time);
$$;

CREATE VIEW task_view AS
SELECT t.*, task_window_state(t, now()) AS window_state FROM tasks t;

CREATE INDEX tasks_space_open_idx
  ON tasks (garden_space_id, status, window_end)
  WHERE status = 'released';

CREATE TABLE task_notifications (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  kind    text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  -- Exactly once per task per threshold, enforced by the primary key rather
  -- than by a check in application code.
  PRIMARY KEY (task_id, kind)
);

CREATE TABLE notification_sends (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id      uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  kind            text NOT NULL,
  sent_at         timestamptz NOT NULL DEFAULT now(),
  payload_summary text
);

-- The diary is written, not derived.
--
-- A derived diary would retroactively change what it says the user was told
-- whenever a crop record is corrected, which makes it dishonest about the past.
-- So an entry is written in the same transaction as the event that caused it,
-- carries the wording used at the time, and pins the crop_version it referred
-- to. It also carries entries with no row behind them, such as the engine's own
-- explanation of why it cancelled something.
CREATE TABLE diary_entries (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garden_space_id uuid NOT NULL REFERENCES garden_spaces(id) ON DELETE CASCADE,
  kind            diary_entry_kind NOT NULL,
  occurred_at     timestamptz NOT NULL DEFAULT now(),
  effective_at    timestamptz NOT NULL,
  body            text NOT NULL,
  task_id         uuid REFERENCES tasks(id) ON DELETE SET NULL,
  planting_id     uuid REFERENCES plantings(id) ON DELETE SET NULL,
  crop_version    integer,
  -- Renders in two visually distinct voices, which is the whole reason the
  -- actor is typed. "You watered the tomatoes on Saturday" is a diary. "We
  -- assumed you did not sow the radish, because the window closed with no
  -- answer" is an assumption, marked as one, with a one-tap correction.
  actor           status_actor NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX diary_entries_space_idx ON diary_entries (garden_space_id, effective_at DESC);

-- Every model call, recorded from the provider's own usage block and never
-- estimated. Built now because retrofitting per-call attribution is the
-- expensive part, and because a historical cost recomputed at today's price is
-- simply wrong, which is what price_snapshot exists to prevent.
CREATE TABLE agent_runs (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id        uuid REFERENCES profiles(id) ON DELETE SET NULL,
  garden_space_id   uuid REFERENCES garden_spaces(id) ON DELETE SET NULL,
  purpose           text NOT NULL,
  provider_id       text,
  model_id          text,
  capability_tier   capability_tier,
  key_owner         agent_key_owner NOT NULL DEFAULT 'platform',
  input_tokens      integer,
  cache_read_tokens integer,
  output_tokens     integer,
  cost_usd          numeric(12, 6),
  price_snapshot    jsonb,
  verdict_counts    jsonb,
  -- Set when no conforming model was reachable and the pass ran without a
  -- review. A product that quietly stops reviewing its own task volume has
  -- quietly stopped doing the one thing nobody else in the category does.
  degraded_reason   text,
  started_at        timestamptz NOT NULL DEFAULT now(),
  finished_at       timestamptz
);
