import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

import { recordAnalytics } from '../analytics/use-analytics';
import { now } from '../device/clock';
import { ANSWERED_CARDS_KEY, ANSWER_LOG_KEY } from '../device/device-keys';
import {
  answersFrom,
  settledTasks,
  stamp,
  withAnswer,
  withAnswersArrived,
  type AnswerDraft,
  type AnswerLog,
  type AnswerRecord,
} from '../model/answer-log';
import {
  answeredCardsFrom,
  withCardsArrived,
  NO_ANSWERED_CARDS,
  type AnsweredCards,
} from '../model/answered-cards';

export interface RecordHandle {
  readonly log: AnswerLog | null;
  readonly cards: AnsweredCards;
  readonly append: (draft: AnswerDraft) => void;
  readonly arrive: (answers: readonly AnswerRecord[], cards: AnsweredCards) => void;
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
  const cards = useAnsweredCards();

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
    cards: cards.held,
    saveFailed,
    append: (draft) => {
      // Read before the update rather than inside it: React may run a state updater more than once,
      // and each run would stamp a different moment.
      const answer = stamp(draft, now());
      recordAnalytics({ name: 'job.answered', answer: draft.answer });
      setLog((current) => withAnswer(current ?? [], answer));
      setSaveFailed(false);
    },
    arrive: (answers, arrived) => {
      cards.arrive(arrived);
      setLog((current) => (current === null ? current : withAnswersArrived(current, answers)));
    },
    retry: () => {
      setSaveFailed(false);
    },
  };

  return <RecordContext.Provider value={value}>{children}</RecordContext.Provider>;
}

interface CardsHandle {
  readonly held: AnsweredCards;
  readonly arrive: (arrived: AnsweredCards) => void;
}

function useAnsweredCards(): CardsHandle {
  const [held, setHeld] = useState<AnsweredCards | null>(null);
  const stored = useRef<AnsweredCards | null>(null);

  useEffect(() => {
    let subscribed = true;
    void AsyncStorage.getItem(ANSWERED_CARDS_KEY).then((raw) => {
      if (!subscribed) return;
      const read = answeredCardsFrom(raw);
      stored.current = read;
      setHeld((current) => withCardsArrived(read, current ?? NO_ANSWERED_CARDS));
    });
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    if (held === null || stored.current === null || held === stored.current) return;
    stored.current = held;
    AsyncStorage.setItem(ANSWERED_CARDS_KEY, JSON.stringify(held)).catch(() => {
      // Storage refused.
    });
  }, [held]);

  return {
    held: held ?? NO_ANSWERED_CARDS,
    arrive: (arrived) => {
      setHeld((current) => withCardsArrived(current ?? NO_ANSWERED_CARDS, arrived));
    },
  };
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
