import { useEffect, useRef } from 'react';

import { deviceDateOf } from '../../model/calendar';
import { useClock } from '../../device/use-clock';
import { useSeasonStore } from '../../store/season';
import { useLatest } from '../../store/use-latest';

import { readCell } from '../../backend/climate-cells';
import { storedCellAnswer } from '../../backend/stored-cell';

export function useStoredCell(): void {
  const { season, adoptClimate } = useSeasonStore();
  const clock = useClock();
  const asked = useRef<string | null>(null);
  const adopt = useLatest(adoptClimate);
  const climate = season?.climate ?? null;

  useEffect(() => {
    if (climate === null || asked.current === climate.cell_key) return;
    const cellKey = climate.cell_key;
    asked.current = cellKey;
    void readCell(cellKey)
      .catch(() => null)
      .then((answer) => {
        if (asked.current !== cellKey) return;
        const stored = storedCellAnswer(climate, answer);
        if (stored.kind === 'unread') {
          asked.current = null;
          return;
        }
        if (stored.adopt !== null) adopt.current(stored.adopt, deviceDateOf(clock));
      });
  }, [climate, clock, adopt]);
}
