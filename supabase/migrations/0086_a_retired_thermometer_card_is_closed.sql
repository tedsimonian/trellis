-- The released cards built from the template decisions/0051 retired.
--
-- The catalogue no longer holds `greenhouse.read.min_max`, so the engine and
-- the phone both drop a stored card naming it, and nothing would ever move it
-- on from `released`. Each is cancelled through `set_task_status`, the way
-- `0080_a_retired_greenhouse_card_is_closed.sql` closes the cards
-- decisions/0042 retired.

DO $migration$
DECLARE
  v_card record;
  v_reason constant text := 'the app cannot take a thermometer reading yet';
BEGIN
  FOR v_card IN
    SELECT id, headline
      FROM tasks
     WHERE status = 'released'
       AND template_id = 'greenhouse.read.min_max'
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
