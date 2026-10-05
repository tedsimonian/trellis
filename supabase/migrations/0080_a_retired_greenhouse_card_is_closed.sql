-- The released cards built from the four templates decisions/0042 retired.
--
-- The catalogue no longer holds `greenhouse.vent.excursion_likely`,
-- `greenhouse.condition.hold_band_unread`, `sow.direct.in_the_greenhouse` or
-- `sow.direct.in_a_greenhouse_planter`, so the engine and the phone both drop a
-- stored card naming one, and nothing would ever move it on from `released`.
-- Each is cancelled through `set_task_status`, the way
-- `0057_one_planting_reaches_one_sowing_rule.sql` closes cards a fix left behind, with
-- both diary lines in the shape `cancelledLines` writes in `apps/engine/src/copy.ts`.

DO $migration$
DECLARE
  v_card record;
  v_reason constant text := 'this card was written for a greenhouse in a way we no longer ask of it';
BEGIN
  FOR v_card IN
    SELECT id, headline
      FROM tasks
     WHERE status = 'released'
       AND template_id IN (
             'greenhouse.vent.excursion_likely',
             'greenhouse.condition.hold_band_unread',
             'sow.direct.in_the_greenhouse',
             'sow.direct.in_a_greenhouse_planter'
           )
  LOOP
    PERFORM set_task_status(
      v_card.id,
      'cancelled',
      'system',
      'precondition_false',
      v_reason,
      now(),
      'We cancelled "' || v_card.headline || '"',
      v_reason || '.'
    );
  END LOOP;
END;
$migration$;
