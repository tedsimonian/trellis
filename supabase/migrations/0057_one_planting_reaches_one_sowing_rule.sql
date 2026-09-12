-- The two sowing cards one plant could be holding, and what becomes of them.
--
-- `ruleSowDirect` and `ruleSowIndoor` in `packages/task-engine/src/generate.ts`
-- were gated on the planting's status and source, the crop's published
-- propagation methods and the place, and neither read
-- `plantings.raised_under_cover`. Sixteen of the thirty-five curated records
-- publish both ways of starting, so one planting of any of them reached both
-- rules, and `RULES` runs the direct sowing first. Which of the two a gardener
-- was handed was rule order, and rule order is not a source of truth.
--
-- `sowingRouteFor` settles it now, off the planting's own answer, and one
-- planting reaches one sowing rule. This file is what that leaves behind.
--
-- ---------------------------------------------------------------------------
-- What is contradictory here, and what is merely silent.
-- ---------------------------------------------------------------------------
--
-- A `plantings` row is not contradictory. `raised_under_cover` has three states
-- and null is a genuine third answer, which `0024` added the column to be able
-- to say. A planting nobody has answered for is a silence, and the way to
-- respect a silence is not to fill it in: a backfill here would be the product
-- deciding where somebody's seed went, which is the whole fault this branch
-- exists to remove.
--
-- The contradiction is in `tasks`. Two released sowing cards on one plant say
-- two different things about where it is being sown, and both of them were on
-- the gardener's list at once. Those are the rows this file deals with, and it
-- deals with them in the two ways the corrected rule already decides between.
--
--   1. **The gardener answered, and one card says the other thing.** Their own
--      answer settles it, which is what the fix made true, so the card that
--      contradicts it goes and the card that agrees with it stays. No guess is
--      made: the answer is read off the row they wrote.
--
--   2. **The gardener never answered, and the plant holds both cards.** Neither
--      can be stood behind. Taking one and leaving the other would be the rule
--      order this branch removed, wearing a migration's clothes, so both go.
--
-- A plant holding one card and no answer is left alone. It may be a crop whose
-- record states one way of starting, where nobody was ever asked because there
-- was never a question, and the corrected rule sows it exactly as before.
--
-- `task_candidates` is untouched. A candidate is the record of what a pass
-- proposed on a day, both of these really were proposed, and rewriting that
-- would make the ledger lie about a pass that has already run.
--
-- ---------------------------------------------------------------------------
-- Why the cards are cancelled and not deleted.
-- ---------------------------------------------------------------------------
--
-- `set_task_status` is the only way a task moves, and `cancelled` is the status
-- for a job that should not be done because conditions changed. Deleting would
-- need the purge hatch in `0005`, which is account deletion's alone and is
-- deliberately narrow, and it would take the record of what the gardener was
-- shown with it. A card that vanished with nothing in the book is what `0015`
-- refuses, and it refuses it here too: a cancellation is not accepted without
-- both diary lines.
--
-- So this file writes two sentences, which `0015` otherwise reserves to
-- TypeScript. The reservation is about the running write paths, where SQL
-- authoring copy would walk around the template catalogue, the copy caps and
-- the units layer. Neither line carries a figure, both are the shape
-- `cancelledLines` in `apps/engine/src/copy.ts` writes, and `set_task_status`
-- requires them of whoever calls it. There is no other door.
--
-- The actor is `system`, which the catalogue defines as a migration, a backfill
-- or an account purge. The reason is `precondition_false`: the card's own
-- precondition is that this plant is started this way, and it is not.
--
-- ---------------------------------------------------------------------------
-- How a sowing card is recognised.
-- ---------------------------------------------------------------------------
--
-- By the `rule_id` on the candidate it was promoted from, which is the rule's
-- own identifier written by the engine. Not by a pattern over `template_id`: a
-- `LIKE` there would be a second definition of what a family is, where
-- `familyOf` is the one definition. Naming the two rules is naming what this
-- branch changed.

DO $migration$
DECLARE
  v_card record;
BEGIN
  FOR v_card IN
    WITH sowing_card AS (
      SELECT t.id,
             t.headline,
             t.planting_id,
             -- Which of the two ways of starting this card is about. True is
             -- the tray and false is the bed, which is the pair
             -- `BEGINNING_BY_ROUTE` writes onto a planting.
             (c.rule_id = 'sow.indoor.open_window') AS under_cover,
             p.raised_under_cover
        FROM tasks t
        JOIN task_candidates c ON c.id = t.candidate_id
        JOIN plantings p       ON p.id = t.planting_id
       WHERE t.status = 'released'
         AND c.rule_id IN ('sow.direct.open_window', 'sow.indoor.open_window')
    )
    SELECT id,
           headline,
           'you had already said where this one is started, and this card asked for the other way'
             AS reason
      FROM sowing_card
     WHERE raised_under_cover IS NOT NULL
       AND raised_under_cover <> under_cover
    UNION ALL
    SELECT card.id,
           card.headline,
           'this plant had two cards on it asking for two different ways of starting it, and only you can say which is yours'
             AS reason
      FROM sowing_card card
     WHERE card.raised_under_cover IS NULL
       AND EXISTS (
             SELECT 1
               FROM sowing_card other
              WHERE other.planting_id = card.planting_id
                AND other.under_cover <> card.under_cover
           )
  LOOP
    PERFORM set_task_status(
      v_card.id,
      'cancelled',
      'system',
      'precondition_false',
      v_card.reason,
      now(),
      'We cancelled "' || v_card.headline || '"',
      v_card.reason || '.'
    );
  END LOOP;
END;
$migration$;
