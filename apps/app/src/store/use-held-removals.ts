import type { CalendarDay, SensorRainDay } from '@trellis/domain';
import { useMemo, useState } from 'react';

import type { Removal } from '../model/what-goes';
import type { WireSeededSeason } from '../model/wire-season';
import { withHeldRemovals, type HeldRemoval } from './season-folds';

export interface RemovalsHeld {
  readonly shownWire: WireSeededSeason | null;
  readonly holdRemoval: (removal: Removal, today: CalendarDay) => void;
  readonly releaseRemoval: (removal: Removal) => void;
}

export function useHeldRemovals(
  wire: WireSeededSeason | null,
  answeredTaskIds: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): RemovalsHeld {
  const [held, setHeld] = useState<readonly HeldRemoval[]>([]);
  const shownWire = useMemo(
    () => withHeldRemovals(wire, held, answeredTaskIds, sensorDays),
    [wire, held, answeredTaskIds, sensorDays],
  );
  return {
    shownWire,
    holdRemoval: (removal, today) => {
      setHeld((current) => [...current, { removal, today }]);
    },
    releaseRemoval: (removal) => {
      setHeld((current) => current.filter((one) => one.removal !== removal));
    },
  };
}
