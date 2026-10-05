-- The engine reads the answers a gardener gave on the phone.
--
-- `decisions/0050` holds why and how a phone answer finds the server task it
-- answers. Until this file nothing on the server read `answers`, so the engine
-- withdrew and replaced weather tasks the gardener had already answered, asked
-- whether they had done one, and named it in the daily message.
--
-- The engine reads a space's answers by the space and the window the answered
-- card names, so the index is on those two fields of the card. An answer with
-- no card names neither and is never read.
--
-- Nothing here writes. A task the phone answered is filed through
-- `set_task_status`, as every other status change is.

CREATE POLICY answers_engine_read ON answers TO trellis_app USING (true);

GRANT SELECT ON answers TO trellis_app;

CREATE INDEX answers_by_space_and_window ON answers (
  (card ->> 'garden_space_id'),
  (card ->> 'window_end')
);

COMMENT ON COLUMN answers.card IS
  'The candidate the answer was given to, in the same ids as task_key. Read back by the phone to draw the diary, and by the engine to find the task it answers.';
