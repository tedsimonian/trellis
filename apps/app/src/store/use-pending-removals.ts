import type { CalendarDay, SensorRainDay } from '@trellis/domain';
import { useMemo, useState } from 'react';

import type { Removal } from '../model/what-goes';
import type { WireSeededSeason } from '../model/wire-season';
import { withPendingRemovals, type PendingRemoval } from './season-folds';

export interface PendingRemovalsHandle {
  readonly shownWire: WireSeededSeason | null;
  readonly holdRemoval: (removal: Removal, today: CalendarDay) => void;
  readonly releaseRemoval: (removal: Removal) => void;
}

export function usePendingRemovals(
  wire: WireSeededSeason | null,
  answeredTaskIds: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): PendingRemovalsHandle {
  const [pending, setPending] = useState<readonly PendingRemoval[]>([]);
  const shownWire = useMemo(
    () => withPendingRemovals(wire, pending, { answered: answeredTaskIds, sensorDays }),
    [wire, pending, answeredTaskIds, sensorDays],
  );
  return {
    shownWire,
    holdRemoval: (removal, today) => {
      setPending((current) => [...current, { removal, today }]);
    },
    releaseRemoval: (removal) => {
      setPending((current) => current.filter((one) => one.removal !== removal));
    },
  };
}
