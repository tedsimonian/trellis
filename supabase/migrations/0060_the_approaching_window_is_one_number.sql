-- The band that makes a card approaching is one number, declared in one place.
--
-- `0005_tasks_immutability.sql` wrote it as the literal `interval '24 hours'`
-- inside `trellis_task_window_state`, and `APPROACHING_WINDOW_HOURS` in
-- `packages/domain/src/constants.ts` wrote the same twenty-four hours again.
-- Nothing held the two together. Changing the constant moved the engine and
-- left the database where it was, so a card stopped matching its own badge and
-- no check failed, because the gate reads TypeScript and not SQL.
--
-- A migration is applied history, so 0005 is left alone and the band moves out
-- of it. `trellis_approaching_window()` is the whole of what this database
-- knows about the number: one line holding one literal, replaced by one
-- migration when the constant moves. `trellis_task_window_state` calls it and
-- is otherwise the rule 0005 shipped, arm for arm, with the same signature and
-- the same volatility, so `task_window_state` and `task_view` above it are
-- untouched.
--
-- `tools/codegen` reads the newest declaration of this function and fails the
-- `generate:check` gate step when its hours differ from the constant. The
-- generator cannot write the agreement itself, because writing it means writing
-- a migration and a migration is history; it names the disagreement and the new
-- number is written by hand, here, in a file numbered after this one. That file
-- repeats the `trellis_approaching_window()` declaration below and nothing else;
-- the window rule under it already calls the function and stays as it is.
--
-- The function is IMMUTABLE and its body is a constant, so Postgres folds it
-- into the caller and the view costs what it cost before.
CREATE OR REPLACE FUNCTION trellis_approaching_window() RETURNS interval
LANGUAGE sql IMMUTABLE
AS $$ SELECT interval '24 hours' $$;

CREATE OR REPLACE FUNCTION trellis_task_window_state(
  p_status       task_status,
  p_window_start timestamptz,
  p_window_end   timestamptz,
  at_time        timestamptz
) RETURNS text
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_status <> 'released'                                 THEN 'inactive'
    WHEN at_time >  p_window_end                                THEN 'overdue'
    WHEN at_time >  p_window_end - trellis_approaching_window() THEN 'approaching'
    WHEN at_time >= p_window_start                              THEN 'open'
    ELSE 'scheduled'
  END;
$$;
