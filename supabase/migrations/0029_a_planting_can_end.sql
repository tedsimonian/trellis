-- A planting can end, which nothing in the product could say until now.
--
-- `data/enums/planting_status.yaml` has declared `harvested`, `failed` and
-- `removed` terminal since the catalogue was written, and no code path in the
-- app, the engine or this schema ever wrote one. Onboarding writes `planned`,
-- `set_planting_sown` writes `active`, and there the lifecycle stopped. A radish
-- measured in walkthrough 5 reached its harvest stage on 17 May and was still
-- being asked for on 12 August: seventeen harvest cards, every one answered
-- done, and thirty-two heat-protection cards for the same finished plant. Two of
-- the four highest-volume job families in every measured season existed only
-- because nothing could end.
--
-- `packages/task-engine/src/end.ts` is the rule and this is the half that has to
-- survive a reinstall, which is the same shape `0026_what_a_plant_looks_like.sql`
-- is for the stage before it. Without this file a gardener who finished a crop,
-- reinstalled, and signed back in would get the finished plant back, standing,
-- with every job it had stopped asking for.
--
-- ---------------------------------------------------------------------------
-- What ends a plant, and who says so.
-- ---------------------------------------------------------------------------
--
-- Three authors, and each writes a different one of the three values.
--
-- **The crop record ends the plants one picking takes.** `harvest_method` is
-- `lift_whole` on a radish and `single_cut` on a cabbage, and
-- `data/enums/harvest_method.yaml` wrote that vocabulary for exactly this: its
-- own summary says the value "decides whether `harvest` is one task or a
-- repeating one and therefore how the task volume for the crop behaves". The
-- first completed harvest ends such a plant with nobody asked, and the status is
-- `harvested`.
--
-- **The gardener ends the rest.** No figure in any record can say when a
-- particular cherry tomato has stopped fruiting, so the harvest card carries an
-- answer saying that was the last of it. That is also `harvested`: the work
-- happened and the crop was taken.
--
-- **The first autumn frost ends a tender crop.** A plant that reached its
-- harvest stage is `harvested`, because a season of picking is finished and
-- taken. A plant the frost caught before it ever produced is `failed`, which is
-- this catalogue's own "died or never produced".
--
-- `removed` is granted here and nothing writes it yet. It is "pulled out
-- deliberately", which is a decision rather than an outcome, and the MVP has no
-- surface on which a gardener says it: the harvest card is the only place a
-- plant can be ended from, and a gardener standing at one has harvested rather
-- than removed. It is in the check below rather than left out, because the
-- function's whole job is to say which of the terminal values may be written and
-- a value silently absent reads as an oversight.
--
-- ---------------------------------------------------------------------------
-- Four refusals.
-- ---------------------------------------------------------------------------
--
-- **Only a growing plant can end.** A `planned` planting has nothing in the
-- ground, so ending one would be recording the end of something that never
-- began; it is refused rather than ignored, for the reason
-- `advance_planting_stage` refuses one, so the answer stays owed on the phone
-- and the next run carries the sowing first and the ending after it.
--
-- **An ending is not amended.** A plant already at a terminal value is answered
-- rather than rewritten, which is what makes a retry safe: a phone that was in a
-- garden with no signal retries what it could not send, and the retry that
-- landed the first time has to leave the outbox rather than sit in it for ever.
-- The second answer being different is not a disagreement worth an exception:
-- the plant is over either way, and the first answer is the one that was made
-- while the gardener was standing over it.
--
-- **Only a terminal value may be written.** The check names the three by hand
-- rather than trusting the caller, because the type carries `overwintering` and
-- `dormant` too and both are alive: `overwintering` "generates protection tasks"
-- and `dormant` is "alive, above-ground growth gone". Neither is an ending, both
-- are declared for the post-v1 perennial pass, and a client that sent one would
-- be taking a plant out of the product's sight while it was still growing.
--
-- **The day travels, not the moment we heard.** `ended_at` takes the day the
-- gardener's own calendar was on, as the instant `@trellis/db/garden` already
-- writes a planting's dates as, which is noon UTC of that day. The future guard
-- is a calendar day with one day of slack rather than `now()`, and the slack is
-- what timezones cost: noon UTC of a gardener's own today is ahead of `now()`
-- for every garden east of UTC. That is the same guard, for the same reason,
-- that `advance_planting_stage` makes.
--
-- ---------------------------------------------------------------------------
-- The column.
-- ---------------------------------------------------------------------------
--
-- `status` alone would say a plant is over and never when, and the day matters
-- for the same reason `stage_entered_at` does: it is the day the gardener's own
-- record says the plant stopped, and a diary written across a season reads
-- against days. It is nullable because every planting written before this
-- existed has no ending, and because a growing plant has none either.

ALTER TABLE plantings
  ADD COLUMN IF NOT EXISTS ended_at timestamptz;

COMMENT ON COLUMN plantings.ended_at IS
  'The day this planting ended, where it has. Null on every plant still growing.';

-- ---------------------------------------------------------------------------
-- The one write.
-- ---------------------------------------------------------------------------
--
-- Ownership is re-checked here by hand, because `SECURITY DEFINER` bypasses row
-- level security, and `search_path` is pinned for the same reason.

CREATE FUNCTION end_planting(
  p_planting uuid,
  p_status   planting_status,
  p_on       timestamptz
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_status planting_status;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'end_planting needs a signed-in caller';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('harvested', 'failed', 'removed') THEN
    RAISE EXCEPTION 'a planting ends harvested, failed or removed';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'a planting ended on a day, and this names none';
  END IF;
  IF p_on::date > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'nothing can have ended after today';
  END IF;

  SELECT p.status INTO v_status
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  -- Already over. Nothing is written and the caller is answered: this is the
  -- repeat, not a disagreement.
  IF v_status IN ('harvested', 'failed', 'removed') THEN
    RETURN;
  END IF;

  IF v_status <> 'active' THEN
    RAISE EXCEPTION 'a plant that is not in the ground has not ended';
  END IF;

  UPDATE plantings
     SET status   = p_status,
         ended_at = p_on
   WHERE id = p_planting;
END;
$$;

REVOKE ALL ON FUNCTION end_planting(uuid, planting_status, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION end_planting(uuid, planting_status, timestamptz) TO authenticated;
