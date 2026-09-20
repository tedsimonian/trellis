import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

import { recordAnalytics } from '../analytics/use-analytics';
import { now } from '../device/clock';
import { ANSWER_LOG_KEY } from '../device/device-keys';
import {
  answersFrom,
  settledTasks,
  stamp,
  withAnswer,
  type AnswerDraft,
  type AnswerLog,
} from '../model/answer-log';

export interface RecordHandle {
  readonly log: AnswerLog | null;
  readonly append: (draft: AnswerDraft) => void;
  readonly saveFailed: boolean;
  readonly retry: () => void;
}

const RecordContext = createContext<RecordHandle | null>(null);

export function RecordProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const [log, setLog] = useState<AnswerLog | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const stored = useRef<AnswerLog | null>(null);

  useEffect(() => {
    let subscribed = true;
    void AsyncStorage.getItem(ANSWER_LOG_KEY).then((raw) => {
      if (!subscribed) return;
      const read = answersFrom(raw);
      stored.current = read;
      setLog(read);
    });
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    if (log === null || log === stored.current || saveFailed) return;

    let current = true;
    AsyncStorage.setItem(ANSWER_LOG_KEY, JSON.stringify(log)).then(
      () => {
        if (!current) return;
        stored.current = log;
        setSaveFailed(false);
      },
      () => {
        if (current) setSaveFailed(true);
      },
    );

    return () => {
      current = false;
    };
  }, [log, saveFailed]);

  const value: RecordHandle = {
    log,
    saveFailed,
    append: (draft) => {
      // Read before the update rather than inside it: React may run a state updater more than once,
      // and each run would stamp a different moment.
      const answer = stamp(draft, now());
      recordAnalytics({ name: 'job.answered', answer: draft.answer });
      setLog((current) => withAnswer(current ?? [], answer));
      setSaveFailed(false);
    },
    retry: () => {
      setSaveFailed(false);
    },
  };

  return <RecordContext.Provider value={value}>{children}</RecordContext.Provider>;
}

export function useRecord(): RecordHandle {
  const record = useContext(RecordContext);
  if (record === null) {
    throw new Error('useRecord was called outside RecordProvider.');
  }
  return record;
}

export function useSettledJobs(): ReadonlySet<string> {
  const record = useContext(RecordContext);
  return settledTasks(record?.log ?? NOTHING_ANSWERED);
}

const NOTHING_ANSWERED: AnswerLog = [];
