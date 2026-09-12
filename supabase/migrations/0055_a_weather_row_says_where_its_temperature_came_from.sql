-- A stored weather row says where each of its temperatures came from, and
-- counts only the models that really answered.
--
-- Two facts the row could not state before, and both are the same fault: a
-- figure no source supplied, written where a source was silent.
--
-- The first is the member count. `member_count` is what tells a confident
-- forecast from a thin one, and the free multi-model path used to raise it to
-- one on a day no national model answered at all, so the one column able to
-- report the silence reported a model that does not exist. The edge now drops
-- such a day rather than storing it, which leaves every stored row with at
-- least one member behind it; the check says so, so no later writer can put
-- the floor back.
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
  'Where tmin_c came from, and nothing about tmax_c: the median of the national models, the best_match aggregate it falls back to where none of them answered, or a reanalysis reading. The live forecast path never writes best_match here, because a day no national model gave a minimum for is dropped rather than stored. Null on a row recorded before the column existed, which is an absence rather than a claim that the figure is a median.';

COMMENT ON COLUMN weather_snapshots.tmax_source IS
  'Where tmax_c came from, and nothing about tmin_c: the median of the national models, the best_match aggregate it falls back to where none of them answered, or a reanalysis reading. Null on a row recorded before the column existed, which is an absence rather than a claim that the figure is a median.';

ALTER TABLE weather_snapshots
  ADD CONSTRAINT member_count_counts_a_member_that_answered
  CHECK (member_count IS NULL OR member_count > 0);
