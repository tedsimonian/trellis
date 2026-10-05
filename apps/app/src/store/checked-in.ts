import type { CalendarDay } from '@trellis/domain';

import type { WireSeededSeason } from '../generated/seeded-season';
import { withStillTending } from '../model/season';
import { withStageCorrected, type StageCorrection } from './corrected';
import { withPlantingEnded, type Ending } from './ended';

export interface CheckInChanges {
  readonly endings: readonly Ending[];
  readonly corrections: readonly StageCorrection[];
  readonly spoken: readonly string[];
}

export function withCheckInApplied(
  wire: WireSeededSeason,
  changes: CheckInChanges,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const ended = changes.endings.reduce(
    (held, ending) => withPlantingEnded(held, ending, answered),
    wire,
  );
  return changes.corrections.reduce(
    (held, correction) => withStageCorrected(held, correction, answered),
    ended,
  );
}

export function withCheckInSpoken(
  wire: WireSeededSeason,
  changes: CheckInChanges,
  on: CalendarDay,
): WireSeededSeason {
  return changes.spoken.reduce((held, spaceId) => withStillTending(held, spaceId, on), wire);
}
