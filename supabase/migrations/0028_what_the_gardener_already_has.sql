-- What the gardener already has, which is the answer that closes a seed job.
--
-- The acquisition family reads `supply_marks` off the planting and refuses to
-- raise a job for a supply already marked `have_it`. The card says so in as many
-- words: mark it off once it is here, and this job closes. Nothing anywhere ever
-- wrote that mark, so the reading was never exercised and a seed job the
-- gardener had satisfied was indistinguishable from one nobody had touched.
--
-- The phone writes it now. This is where the answer lands so that it survives
-- the handset: a mark kept only on the device is lost by a sign-out and by a
-- reinstall, and every job the gardener had closed comes straight back, which is
-- the defect again one sign-out later.
--
-- ---------------------------------------------------------------------------
-- Why a table and not a column.
-- ---------------------------------------------------------------------------
--
-- One plant carries an answer per kind of supply, and the kinds are open to
-- growth: `supply_kind` holds five today and the catalogue is where a sixth
-- would be added. A column per kind would make each addition a migration on the
-- widest table in the schema, and a jsonb bag would put a closed vocabulary
-- somewhere Postgres cannot check it. A row per plant per kind is what
-- `packages/domain/src/garden.ts` already models and what the phone already
-- sends.
--
-- The primary key is that pair, so a mark restated is the same row rather than a
-- second one. What the gardener said last is what stands: this is a fact about
-- their shed rather than a history of it, and the append-only record of the
-- answer that produced it is `task_status_events`.
--
-- `not_said` is storable and nothing writes it. It is a genuine third answer and
-- the only way to it is never having said anything, which is the absence of a
-- row; keeping it in the type means the column and the vocabulary the engine
-- reads are the same three values rather than two of them and a gap.
--
-- ---------------------------------------------------------------------------
-- Who may write it.
-- ---------------------------------------------------------------------------
--
-- Nobody directly. The signed-in role gets SELECT under row level security and
-- EXECUTE on one function, exactly as it has on every other per-person table:
-- `authenticated` holds no INSERT, UPDATE or DELETE anywhere in this schema, and
-- a new client-writable thing is a new `SECURITY DEFINER` function of this shape
-- rather than a new grant.

CREATE TABLE planting_supply_marks (
  planting_id uuid NOT NULL REFERENCES plantings(id) ON DELETE CASCADE,
  supply      supply_kind NOT NULL,
  mark        readiness_mark NOT NULL,
  -- When the gardener last said it. Not read by any rule: the mark is the
  -- answer and the day they gave it settles nothing about the garden. It is
  -- here because a row with no time on it cannot be reasoned about later at all.
  said_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (planting_id, supply)
);

COMMENT ON TABLE planting_supply_marks IS
  'What the gardener has said about already owning one kind of supply for one planting. Read by readinessMarkFor in @trellis/domain, which the acquisition rule consults before raising a job.';

ALTER TABLE planting_supply_marks ENABLE ROW LEVEL SECURITY;

-- Scoped through the planting to the space to the profile, which is the same
-- two hops `planting_stage_events` would take and the same predicate
-- `plantings_owner_read` makes one hop further up.
CREATE POLICY planting_supply_marks_owner_read ON planting_supply_marks FOR SELECT USING (
  planting_id IN (
    SELECT p.id
      FROM plantings p
      JOIN garden_spaces s ON s.id = p.garden_space_id
     WHERE s.profile_id = current_profile_id()
  )
);

-- The engine reads every gardener's, as it does every other table it plans from.
CREATE POLICY planting_supply_marks_engine_read ON planting_supply_marks TO trellis_app USING (true);

GRANT SELECT ON planting_supply_marks TO authenticated;
GRANT SELECT ON planting_supply_marks TO trellis_app;

-- ---------------------------------------------------------------------------
-- The one write.
-- ---------------------------------------------------------------------------
--
-- The settled answer travels, never the press, which is the rule every other
-- setter in this schema keeps: a request that timed out and landed anyway costs
-- nothing, and a later run carrying the same answer costs nothing either. So it
-- is idempotent by nature rather than by construction, and an answer that could
-- not be sent stays owed rather than being abandoned.
--
-- Ownership is re-checked here by hand, because `SECURITY DEFINER` bypasses row
-- level security, and `search_path` is pinned for the same reason.

CREATE FUNCTION set_supply_mark(
  p_planting uuid,
  p_supply supply_kind,
  p_mark readiness_mark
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
    RAISE EXCEPTION 'set_supply_mark needs a signed-in caller';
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

  INSERT INTO planting_supply_marks (planting_id, supply, mark)
  VALUES (v_owned, p_supply, p_mark)
  ON CONFLICT (planting_id, supply)
  DO UPDATE SET mark = excluded.mark, said_at = now();
END;
$$;

REVOKE ALL ON FUNCTION set_supply_mark(uuid, supply_kind, readiness_mark) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_supply_mark(uuid, supply_kind, readiness_mark) TO authenticated;
