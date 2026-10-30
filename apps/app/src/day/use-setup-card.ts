import type { CalendarDay } from '@trellis/domain';
import { useEffect, useState } from 'react';

import {
  hiddenSetupCard,
  openingSetupCard,
  setupCardIsOnTasks,
  type SetupCardRecord,
} from './setup-card';
import { readSetupCard, writeSetupCard } from './setup-card-store';

export interface SetupCardHandle {
  readonly onTasks: boolean;
  readonly hide: () => void;
}

export function useSetupCard(today: CalendarDay, unanswered: readonly string[]): SetupCardHandle {
  const [record, setRecord] = useState<SetupCardRecord | null>(null);
  const unansweredKey = [...unanswered].sort().join('\n');

  useEffect(() => {
    if (unansweredKey === '') return;
    const ids = unansweredKey.split('\n');
    let live = true;
    void readSetupCard().then((stored) => {
      if (!live) return;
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
    hide: () => {
      if (record === null) return;
      const hidden = hiddenSetupCard(record);
      setRecord(hidden);
      void writeSetupCard(hidden);
    },
  };
}
