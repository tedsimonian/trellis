import type { CalendarDay } from '@trellis/domain';
import { useEffect, useState } from 'react';

import {
  hiddenSetupCard,
  openingSetupCard,
  setupCardIsOnTasks,
  setupCardIsSettled,
  type SetupCardRecord,
} from './setup-card';
import { readSetupCard, writeSetupCard } from './setup-card-store';

export interface SetupCardHandle {
  readonly onTasks: boolean;
  readonly settled: boolean;
  readonly hide: () => void;
}

export function useSetupCard(today: CalendarDay, unanswered: readonly string[]): SetupCardHandle {
  const [record, setRecord] = useState<SetupCardRecord | null>(null);
  const unansweredKey = [...unanswered].sort().join('\n');

  useEffect(() => {
    let live = true;
    void readSetupCard().then((stored) => {
      if (!live) return;
      if (unansweredKey === '') {
        setRecord(stored);
        return;
      }
      const ids = unansweredKey.split('\n');
      const opened = openingSetupCard(stored, ids, today);
      if (opened !== stored) void writeSetupCard(opened);
      setRecord(opened);
    });
    return () => {
      live = false;
    };
  }, [today, unansweredKey]);

  return {
    onTasks: record !== null && setupCardIsOnTasks(record, today),
    settled: record !== null && setupCardIsSettled(record, today, unanswered.length),
    hide: () => {
      if (record === null) return;
      const hidden = hiddenSetupCard(record);
      setRecord(hidden);
      void writeSetupCard(hidden);
    },
  };
}
