-- A job that only ever happens once, and the record that keeps it done.
--
-- A rule stops firing when answering it changes the garden in a way the rule
-- itself reads. Sowing writes `plantings.status`, an observation writes a stage,
-- a hardening-off day counts a day, an acquisition writes a supply mark, and
-- planting out moves the plant along its spine. Staking writes nothing at all,
-- so `ruleSupport` fired every seven days from the day the plant was tall enough
-- until the season ended: a cherry tomato walked alone through one recorded
-- season was handed twenty-six staking cards and answered every one of them
-- Done. Thinning has the same shape.
--
-- `REPEAT_BY_FAMILY` in `@trellis/domain` is where a family declares which of
-- the three it is, and `once_per_planting` is the value this table serves.
--
-- ---------------------------------------------------------------------------
-- Why the template and not the family.
-- ---------------------------------------------------------------------------
--
-- Because that is the rule this schema already keeps. `tasks` stores the
-- template a job was written from and nothing anywhere stores a task family;
-- `familyOf` derives it, and `0015_promotion_and_the_written_diary.sql` says so
-- in as many words. A column holding a family here would be a second answer to
-- the question of which family a job belongs to, and the two would drift.
--
-- The gate is still made on the family, in `oneTimeJobIsDone`, because two
-- templates can be one job in different words: planting out into a bed and
-- planting out under glass are `transplant.plant_out` and
-- `transplant.plant_out_greenhouse`.
--
-- ---------------------------------------------------------------------------
-- Why a table and not a column.
-- ---------------------------------------------------------------------------
--
-- The same reason `planting_supply_marks` is one. A plant carries an answer per
-- job, the jobs are open to growth, and a column per job would make every new
-- one-time family a migration on the widest table in the schema.
--
-- The primary key is the pair, so an answer that arrives twice is the same row
-- rather than a second one. The day kept is the first one: the fact is that the
-- work happened, and a request that landed twice must not move it. The
-- append-only record of the answers themselves is `task_status_events`.
--
-- ---------------------------------------------------------------------------
-- Who may write it.
-- ---------------------------------------------------------------------------
--
-- Nobody directly. `authenticated` gets SELECT under row level security and
-- EXECUTE on one `SECURITY DEFINER` function, which is the shape every
-- client-writable thing in this schema has.

CREATE TABLE planting_jobs_done (
  planting_id uuid NOT NULL REFERENCES plantings(id) ON DELETE CASCADE,
  template_id text NOT NULL,
  -- The day the work happened, which is the day a late completion asked the
  -- gardener for. A calendar date rather than an instant, because a garden day
  -- is what the diary files against and what every `elapsed_days` gate counts
  -- from.
  done_on     date NOT NULL,
  -- When we heard, which nothing reads and nothing shows. Here for the reason
  -- `said_at` is on `planting_supply_marks`: a row with no time on it cannot be
  -- reasoned about later at all.
  said_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (planting_id, template_id)
);

COMMENT ON TABLE planting_jobs_done IS
  'One row per finished job that only ever happens once to a plant. Read by oneTimeJobIsDone in @trellis/task-engine, which the validator consults before it releases a candidate of a once_per_planting family.';

ALTER TABLE planting_jobs_done ENABLE ROW LEVEL SECURITY;

-- Scoped through the planting to the space to the profile, which is the two
-- hops `planting_supply_marks` already takes.
CREATE POLICY planting_jobs_done_owner_read ON planting_jobs_done FOR SELECT USING (
  planting_id IN (
    SELECT p.id
      FROM plantings p
      JOIN garden_spaces s ON s.id = p.garden_space_id
     WHERE s.profile_id = current_profile_id()
  )
);

-- The engine reads every gardener's, as it does every other table it plans from.
CREATE POLICY planting_jobs_done_engine_read ON planting_jobs_done TO trellis_app USING (true);

GRANT SELECT ON planting_jobs_done TO authenticated;
GRANT SELECT ON planting_jobs_done TO trellis_app;

-- ---------------------------------------------------------------------------
-- The one write.
-- ---------------------------------------------------------------------------
--
-- The settled answer travels, never the press. A request that timed out and
-- landed anyway costs nothing and a later run carrying the same answer costs
-- nothing either, so it is idempotent by nature rather than by construction.
--
-- `DO NOTHING` rather than `DO UPDATE`, which is where this parts from
-- `set_supply_mark`. A supply mark is a state the gardener can take back; this
-- is a fact about a day that has already happened, and the first answer is the
-- one that is true.
--
-- Ownership is re-checked here by hand, because `SECURITY DEFINER` bypasses row
-- level security, and `search_path` is pinned for the same reason.

CREATE FUNCTION set_job_done(
  p_planting uuid,
  p_template text,
  p_done_on date
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_job_done needs a signed-in caller';
  END IF;

  SELECT p.id INTO v_owned
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  INSERT INTO planting_jobs_done (planting_id, template_id, done_on)
  VALUES (v_owned, p_template, p_done_on)
  ON CONFLICT (planting_id, template_id) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION set_job_done(uuid, text, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_job_done(uuid, text, date) TO authenticated;
