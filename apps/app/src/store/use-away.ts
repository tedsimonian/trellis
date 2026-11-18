import type { CalendarDay } from '@trellis/domain';
import { useEffect, useState } from 'react';

import { checkedIn, checkInShown, openingRecord, type AwayRecord } from './away-record';
import { readAwayRecord, writeAwayRecord } from './away-store';

export interface AwayHandle {
  readonly record: AwayRecord | null;
  readonly finishCheckIn: () => void;
  readonly markCheckInShown: () => void;
}

export function useAway(today: CalendarDay): AwayHandle {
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

  return {
    record,
    finishCheckIn: () => {
      if (record === null) return;
      const done = checkedIn(record);
      if (done === record) return;
      setRecord(done);
      void writeAwayRecord(done);
    },
    markCheckInShown: () => {
      if (record === null) return;
      const shown = checkInShown(record, today);
      if (shown === record) return;
      setRecord(shown);
      void writeAwayRecord(shown);
    },
  };
}
