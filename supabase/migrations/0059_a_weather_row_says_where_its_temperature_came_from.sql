-- A stored weather row says where each of its temperatures came from, and
-- counts only the models that really answered.
--
-- Two facts the row could not state before, and both are the same fault: a
-- figure no source supplied, written where a source was silent.
--
-- The first is the member count. `member_count` is what tells a confident
-- forecast from a thin one, and the free multi-model path used to raise it to
-- one on a day no national model answered at all, so the one column able to
-- report the silence reported a model that does not exist. The count is now
-- the number of models that really answered, nought included, and the row for
-- such a night carries no frost probability rather than a nought that would
-- say every model agreed the night is safe. The check ties the two together in
-- both directions, so no later writer can put the floor back and none can
-- write a probability over a night nobody answered for either.
--
-- The second is the temperature. A day's stated temperature is the median of
-- the national models, falling back to Open-Meteo's own `best_match` aggregate
-- where none of them answered for that one. Those are different numbers:
-- `best_match` picks a different national model per location and was measured
-- 6 C under the other four at Seoul on 14 August 2026, which is the reason the
-- median was written in the first place. A row that does not say which of the
-- two it holds is a row a later reader has to assume about, so the row says.
--
-- One column per stated temperature rather than one for the pair. The minimum
-- and the maximum fall back on their own, and the minimum is the figure the
-- frost warning turns on, so a single label over both would let a maximum that
-- fell back mark a minimum that is a genuine median. A reader deciding whether
-- to trust the frost figure has to be able to read that figure's own
-- provenance and nothing else's.

ALTER TABLE weather_snapshots
  ADD COLUMN tmin_source temperature_source,
  ADD COLUMN tmax_source temperature_source;

COMMENT ON COLUMN weather_snapshots.tmin_source IS
  'Where tmin_c came from, and nothing about tmax_c: the median of the national models, the best_match aggregate it falls back to where none of them answered, or a reanalysis reading. A live forecast row really can hold best_match here, because a night no national model answered for keeps its place in the series; member_count is nought and frost_probability is null on such a row. Null here is an absence rather than a claim that the figure is a median, and it is what a row recorded before the column existed carries.';

COMMENT ON COLUMN weather_snapshots.tmax_source IS
  'Where tmax_c came from, and nothing about tmin_c: the median of the national models, the best_match aggregate it falls back to where none of them answered, or a reanalysis reading. Null on a row recorded before the column existed, which is an absence rather than a claim that the figure is a median.';

ALTER TABLE weather_snapshots
  ADD CONSTRAINT member_count_counts_a_member_that_answered
  CHECK (member_count IS NULL OR (member_count = 0) = (frost_probability IS NULL));

COMMENT ON COLUMN weather_snapshots.member_count IS
  'How many models or ensemble members gave a minimum temperature for this day. Nought is a real answer and it means none of them did, which is why the row beside it states no frost probability at all: a probability of nought would say every model agreed the night is safe when none of them spoke, and the frost warning is the one thing this product wakes a gardener for. Nothing may raise this to reach a floor. Null where the row predates the count.';
