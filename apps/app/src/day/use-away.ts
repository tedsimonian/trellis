import { useEffect, useState } from 'react';

import { openingRecord, type AwayRecord } from './away';
import { readAwayRecord, writeAwayRecord } from './away-store';

export function useAway(today: string): AwayRecord | null {
  const [record, setRecord] = useState<AwayRecord | null>(null);

  useEffect(() => {
    let live = true;
    void readAwayRecord().then((stored) => {
      if (!live) return;
      const opened = openingRecord(stored, today);
      if (opened !== stored) void writeAwayRecord(opened);
      setRecord(opened);
    });
    return () => {
      live = false;
    };
  }, [today]);

  return record;
}
