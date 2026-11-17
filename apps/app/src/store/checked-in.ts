import type { CalendarDay } from '@trellis/domain';

import type { WireSeededSeason } from '../model/wire-season';
import { withStillTending } from '../model/season-changes';
import { withHardeningSettled, withPlantedOutSettled } from './hardening-settled';
import { withStageCorrected, type StageCorrection } from './corrected';
import {
  withEndingConfirmed,
  withEndingResumed,
  withPlantingEnded,
  type BringBack,
  type Ending,
} from './ended';

export interface CheckInChanges {
  readonly endings: readonly Ending[];
  readonly corrections: readonly StageCorrection[];
  readonly settled: readonly BringBack[];
  readonly resumed: readonly BringBack[];
  readonly confirmed: readonly BringBack[];
  readonly spoken: readonly string[];
}

export function withCheckInApplied(
  wire: WireSeededSeason,
  changes: CheckInChanges,
  answered: ReadonlySet<string>,
  on: CalendarDay,
): WireSeededSeason {
  const ended = changes.endings.reduce(
    (carried, ending) => withPlantingEnded(carried, ending, answered),
    wire,
  );
  const corrected = changes.corrections.reduce(
    (carried, correction) => withStageCorrected(carried, correction, answered),
    ended,
  );
  const plantedOut = withPlantedOutSettled(corrected, changes.corrections, answered, on);
  const settled = withHardeningSettled(plantedOut, changes.settled, answered, on);
  const resumed = changes.resumed.reduce(
    (carried, back) => withEndingResumed(carried, back, on),
    settled,
  );
  return changes.confirmed.reduce((carried, back) => withEndingConfirmed(carried, back), resumed);
}

export function withCheckInSpoken(
  wire: WireSeededSeason,
  changes: CheckInChanges,
  on: CalendarDay,
): WireSeededSeason {
  return changes.spoken.reduce((carried, spaceId) => withStillTending(carried, spaceId, on), wire);
}
