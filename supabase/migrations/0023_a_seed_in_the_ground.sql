-- The one thing a gardener does that a `plantings` row could never be told.
--
-- `planting_status` has two halves. A planting is `planned` while a crop and a
-- space are chosen and nothing is in the ground, and `active` once it is
-- growing. Every write before this file states that column at creation and none
-- of them changes it afterwards: `create_garden` in 0017, `add_planting` in
-- 0018 and `add_space` in 0021 each write a planting whole, and the two setters
-- in 0022 change what a bed is for and how many plants stand in a group.
--
-- Pull request 176 joined the two halves on the handset: answering a sowing job
-- Done puts that seed in the ground. It said plainly what it could not do, and
-- this file is that half. Both device stores go with the app, so a reinstall
-- read the garden back out of these rows and found every planting `planned`
-- again, and the whole season went back to offering the sowing job the gardener
-- had already done.
--
-- `apps/app/src/garden/comes-back-after-a-reinstall.test.ts` is where the seed
-- is shown staying in the ground across a reinstall, against these migrations.
--
-- ---------------------------------------------------------------------------
-- Why the completion itself does not travel, and this does.
-- ---------------------------------------------------------------------------
--
-- `set_task_status` in 0015 is the write path for an answer, and it opens by
-- reading the `tasks` row the answer names. There is no such row. A season is
-- replayed on the phone at the end of onboarding and the engine writes nothing
-- to the account, `tasks.candidate_id` requires a `task_candidates` row beside
-- it, and `authenticated` holds no privilege on either table. So a completion
-- cannot travel as a task status until the engine produces seasons server side,
-- and the identifier a phone mints for a job could never be made to agree with
-- a row that does not exist.
--
-- What the completion means can travel on its own, which is what this is: the
-- seed is in the ground, on the day the gardener says they put it there.
--
-- ---------------------------------------------------------------------------
-- What it deliberately does not do.
-- ---------------------------------------------------------------------------
--
-- It takes no stage. Every curated record's first stage is `sown` and a
-- `planned` planting is already parked on it by `startingStageFor` before
-- anything has happened to it, so the answer changes the status and the two
-- dates rather than the spelling of the key. A stage parameter would let a
-- caller claim a plant is fruiting, and a stage machine that walks the rest of
-- the spine is its own piece of work with its own write path: an advance keeps
-- `status` where it is and never touches `started_at`, so it is a different
-- function rather than an argument to this one.
--
-- It writes no `planting_stage_events` row. That table is still ungranted and
-- unwritten by anything, for the reason 0022 gives: inventing its first row
-- would be this file deciding what the log is for. There would be nothing to
-- say either, since the stage the planting stands on does not move.

-- ---------------------------------------------------------------------------
-- A seed the gardener put in the ground.
-- ---------------------------------------------------------------------------
--
-- Ownership is re-checked by hand, because SECURITY DEFINER bypasses row level
-- security, and the row is found by its identifier and the caller's profile in
-- one predicate, so a request naming somebody else's plant is refused in the
-- same words one naming nothing at all gets. A planting is reached through the
-- space that holds it, because a planting carries no profile of its own. A bed
-- the gardener has put behind them takes no change, for the reason 0018 refuses
-- to plant into one. All of that is 0022's shape, unchanged.
--
-- **A repeat is not a failure**, which is the one thing here 0022 had no need
-- of. A phone in a garden with no signal sends again when it has one, and the
-- send that already landed has to leave the outbox rather than sit in it for
-- ever. So only a `planned` planting moves, and a planting already standing in
-- the ground is left exactly as it is and answered without complaint. That also
-- makes this safe against a stage machine arriving later: a plant that has grown
-- past `sown` is never pulled back to it.
--
-- **The day travels, not the moment we heard.** A job answered after its window
-- has closed is asked which day the work happened on, and that day is what
-- `started_at` has to hold, because succession counts its interval from the day
-- the gardener sowed. It arrives as the instant `@trellis/db/garden` already
-- writes a planting's dates as, which is noon UTC of the garden's own calendar
-- day, so the reader turns it back into the same day everywhere.
--
-- The future guard is a calendar day with one day of slack rather than `now()`,
-- and the slack is what timezones cost: noon UTC of a gardener's own today is
-- ahead of `now()` for every garden east of UTC. A day is enough for all of
-- them and still refuses a claim about next week.

CREATE FUNCTION set_planting_sown(p_planting uuid, p_on timestamptz) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_planting_sown needs a signed-in caller';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'a seed went into the ground on a day, and this names none';
  END IF;
  IF p_on::date > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'a seed cannot have gone into the ground after today';
  END IF;

  UPDATE plantings p
     SET status           = 'active',
         started_at       = p_on,
         stage_entered_at = p_on
    FROM garden_spaces s
   WHERE p.id = p_planting
     AND s.id = p.garden_space_id
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL
     AND p.status = 'planned';
  IF FOUND THEN
    RETURN;
  END IF;

  -- Nothing moved, and there are two reasons it might not have. The seed is
  -- already in the ground, which is a repeat and is answered by saying nothing.
  -- Or this gardener has no such plant, which is refused.
  PERFORM 1
     FROM plantings p
     JOIN garden_spaces s ON s.id = p.garden_space_id
    WHERE p.id = p_planting
      AND s.profile_id = v_caller
      AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION set_planting_sown(uuid, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_planting_sown(uuid, timestamptz) TO authenticated;
