-- What a plant looks like, which is the one fact no amount of arithmetic can
-- reach, and the first thing in this product with a stage to log.
--
-- Every one of the 35 curated crop records gates its second stage on
-- `entry_condition: { kind: user_observation }`. Time alone therefore carries a
-- planting to the first stage of its own spine and no further: `standingOn` in
-- `packages/task-engine/src/stage.ts` walks the spine and stops there, naming
-- the observation it is waiting for. Until something asked the gardener that
-- question, sixteen of the engine's nineteen rules had no stage to fire on and
-- a whole season of a real garden came out as watering.
--
-- `packages/task-engine/src/observe.ts` is the rule that asks it, and
-- `apps/app/src/season/observed.ts` is what the answer does to the plant on the
-- handset. This file is the half that has to survive a reinstall, and it is the
-- same shape `0023_a_seed_in_the_ground.sql` is for the half before it.
--
-- ---------------------------------------------------------------------------
-- What `planting_stage_events` is for.
-- ---------------------------------------------------------------------------
--
-- `0022_changing_a_bed_and_its_plants.sql` and `0023_a_seed_in_the_ground.sql`
-- each refused to write the first row of this table, and both said the same
-- thing: inventing one would be that file deciding what the log is for, and
-- neither had a stage that moved. A count is not a stage, and a seed going into
-- the ground parks a planting on the first stage of its own spine, which
-- `startingStageFor` had already parked it on before anything happened to it.
--
-- This file is the first write in the product that really moves a plant from
-- one stage to the next, so it is the first one with something true to log, and
-- it is therefore the one that decides. The decision:
--
--   **`planting_stage_events` is the plant's history: one row for each stage it
--   reached, saying which stage it came from, which it reached, who said so and
--   on what day it happened. It is append-only, `plantings` carries the head of
--   it, and nothing writes a row unless the plant really moved.**
--
-- Three things follow from that, and each is a refusal rather than a feature.
--
-- **It is a log of arrivals and never of observations.** A gardener who looks
-- and answers "not yet" has said something true and useful, and it goes
-- nowhere near this table: nothing moved, so there is no arrival to record. The
-- device keeps that answer in its own append-only answer log, which is where it
-- belongs, because what it settles is when to ask again rather than where the
-- plant stands. A row here always means the plant is somewhere new.
--
-- **It records the day, not the moment we heard.** `effective_at` is the day
-- the gardener looked, because that is the day the stage was entered and every
-- `elapsed_days` gate on the rest of the spine counts from it. `occurred_at`
-- defaults to `now()` and is what a phone that was out of signal for a week
-- moves rather than the day. The two columns were already there and this is
-- what they are for.
--
-- **It carries no evidence, and `evidence` stays null.** The only thing that
-- could go in it today is the question the gardener answered, which is curated
-- crop data rather than a fact about this plant, and a copy of it here would
-- drift the moment that record is re-curated. What the column is for is
-- something a person could be shown later and asked to judge: a photograph, or
-- a reading. The design system draws that route and the app has no image
-- understanding, so writing a sentence there now would be this file inventing
-- prose about an answer that already says everything it says.
--
-- The table needs no `actor_profile_id`, unlike `task_status_events`. A
-- planting is reached only through the space that holds it and a space carries
-- a profile, so the row's own lineage already names the gardener, and a second
-- copy of that could only ever disagree with it.
--
-- It stays unreadable by the signed-in role, which is the state 0006 left it
-- in. The reader that will choose its read privilege is the diary's
-- first-of-the-year badge, which `apps/app/src/diary/book.ts` names as waiting
-- on exactly this table and which nothing builds yet. Granting a read for a
-- reader that does not exist would be the same mistake in the other direction.
--
-- ---------------------------------------------------------------------------
-- Why the answer travels as a stage rather than as a task status.
-- ---------------------------------------------------------------------------
--
-- The reason 0023 gives, unchanged. `set_task_status` in 0015 opens by reading
-- the `tasks` row the answer names, there is no such row, and a season replayed
-- on the phone writes nothing to the account. So a completion cannot travel as
-- a task status until the engine produces seasons server side. What the
-- completion means can travel on its own, and here that is: the plant is
-- standing on this stage, since this day.
--
-- ---------------------------------------------------------------------------
-- What it deliberately does not do.
-- ---------------------------------------------------------------------------
--
-- It never moves a plant backwards, and it never moves one that is not in the
-- ground. Both are refusals rather than clamps; see the function's own notes.
--
-- It does not touch `status`, `started_at` or `source`. A plant that grows on is
-- still the same plant, started on the same day, from the same beginning.
-- `set_planting_sown` owns those three and this owns the stage, which is why
-- 0023 said an advance "is a different function rather than an argument to this
-- one".
--
-- It adds no column and no stage. `stage_key` already carries the whole spine
-- and `crop_stages` already carries each crop's own ordering of it.

-- ---------------------------------------------------------------------------
-- The append-only trigger, told which table it is guarding.
-- ---------------------------------------------------------------------------
--
-- Layer 3 of `0005_tasks_immutability.sql`, reused rather than copied. The body
-- is unchanged and so is the one escape hatch account deletion needs: only a
-- SECURITY DEFINER purge routine ever sets `trellis.allow_purge`, with
-- SET LOCAL inside a transaction so it cannot leak. All that moves is the
-- message, which named `task_status_events` from a function that is about to
-- guard two tables. A second copy of the function would be a second copy of the
-- hatch, and a hatch is the last thing in this schema that should exist twice.
CREATE OR REPLACE FUNCTION append_only() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF coalesce(current_setting('trellis.allow_purge', true), 'off') = 'on' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER planting_stage_events_append_only_trg
  BEFORE UPDATE OR DELETE ON planting_stage_events
  FOR EACH ROW EXECUTE FUNCTION append_only();

-- Read by the plant and in the order it grew, which is the only way anything
-- ever asks for these rows: what has this plant done, oldest first.
CREATE INDEX planting_stage_events_planting_idx
  ON planting_stage_events (planting_id, effective_at);

-- ---------------------------------------------------------------------------
-- A plant the gardener has looked at.
-- ---------------------------------------------------------------------------
--
-- Ownership is re-checked by hand, because SECURITY DEFINER bypasses row level
-- security, and the row is found by its identifier and the caller's profile in
-- one predicate, so a request naming somebody else's plant is refused in the
-- same words one naming nothing at all gets. A planting is reached through the
-- space that holds it, because a planting carries no profile of its own. A bed
-- the gardener has put behind them takes no change. All of that is 0022's
-- shape and 0023's, unchanged.
--
-- **Forward only, by the spine's own order.** `stage_key` is declared `ordered`
-- in `data/enums/stage_key.yaml` and 0001 writes it as a Postgres enum in that
-- order, so `>` on the type is the spine read forwards and needs no second
-- table to agree with. A claim at or behind where the plant already stands
-- writes nothing and is answered without complaint, for the reason 0023
-- answers a repeated sowing: a phone in a garden with no signal sends again
-- when it has one, and the send that already landed has to leave the outbox
-- rather than sit in it for ever.
--
-- That rule is right for every record this product has and wrong for a
-- perennial, whose second year runs `dormant` then `bud_break` then back to
-- `vegetative`, which is backwards in enum order. Perennials are post-v1 per
-- plan section 7.4.3 and no curated record cycles, so the honest thing is to
-- refuse the case rather than to build for it: when they arrive the comparison
-- becomes the crop's own `crop_stages.ordinal` within `year_index`, which those
-- columns are already carrying for exactly that.
--
-- **A plant that is not in the ground is refused rather than ignored.** The
-- account holds every planting `planned` until a sowing lands, so a stage
-- arriving for one that is still `planned` means the two sends have arrived out
-- of order or the first never arrived at all. Answering it quietly would let
-- the phone mark the advance as told and drop it; refusing leaves it owed, and
-- the next run carries the sowing and then the stage. `plantOwes` in
-- `apps/app/src/garden/edits.ts` lists them in that order for the same reason.
--
-- **The day travels, not the moment we heard.** `effective_at` and
-- `stage_entered_at` both take the day the gardener looked, as the instant
-- `@trellis/db/garden` already writes a planting's dates as, which is noon UTC
-- of the garden's own calendar day. The future guard is a calendar day with one
-- day of slack rather than `now()`, and the slack is what timezones cost: noon
-- UTC of a gardener's own today is ahead of `now()` for every garden east of
-- UTC.
CREATE FUNCTION advance_planting_stage(
  p_planting uuid,
  p_to       stage_key,
  p_on       timestamptz
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_from   stage_key;
  v_status planting_status;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'advance_planting_stage needs a signed-in caller';
  END IF;
  IF p_to IS NULL THEN
    RAISE EXCEPTION 'a plant reached a stage, and this names none';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'a plant reached a stage on a day, and this names none';
  END IF;
  IF p_on::date > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'nobody can have looked at a plant after today';
  END IF;

  SELECT p.current_stage_key, p.status
    INTO v_from, v_status
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  IF v_status <> 'active' THEN
    RAISE EXCEPTION 'a plant that is not in the ground has not reached a stage';
  END IF;

  -- At or behind where it already stands. Nothing moved, nothing is logged, and
  -- the caller is answered: this is the repeat, not a disagreement.
  IF p_to <= v_from THEN
    RETURN;
  END IF;

  UPDATE plantings
     SET current_stage_key = p_to,
         stage_entered_at  = p_on
   WHERE id = p_planting;

  INSERT INTO planting_stage_events (planting_id, from_stage, to_stage, actor, effective_at)
       VALUES (p_planting, v_from, p_to, 'user', p_on);
END;
$$;

REVOKE ALL ON FUNCTION advance_planting_stage(uuid, stage_key, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION advance_planting_stage(uuid, stage_key, timestamptz) TO authenticated;
