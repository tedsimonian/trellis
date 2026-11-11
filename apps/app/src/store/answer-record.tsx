import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { recordAnalytics } from '../analytics/use-analytics';
import { now } from '../device/clock';
import { ANSWERED_CARDS_KEY, ANSWER_LOG_KEY } from '../device/device-keys';
import {
  answersFrom,
  settledTasks,
  stamp,
  withAnswerLogged,
  withAnswersArrived,
  type AnswerDraft,
  type AnswerLog,
  type AnswerRecord,
} from '../model/answer-log';
import {
  answeredCardsFrom,
  withCardsAnswered,
  withCardsArrived,
  withCardsKept,
  NO_ANSWERED_CARDS,
  type AnsweredCards,
} from '../model/answered-cards';
import type { HeldWrite } from '../ui/snackbar';
import { ignoreFailure } from '../crash/log';

export interface RecordHandle {
  readonly log: AnswerLog | null;
  readonly shown: AnswerLog | null;
  readonly cards: AnsweredCards;
  readonly append: (draft: AnswerDraft) => void;
  readonly hold: (drafts: readonly AnswerDraft[]) => HeldWrite;
  readonly arrive: (answers: readonly AnswerRecord[], cards: AnsweredCards) => void;
  readonly keepCards: (cards: AnsweredCards) => void;
  readonly answerCards: (cards: AnsweredCards) => void;
  readonly saveFailed: boolean;
  readonly stored: boolean;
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
  const [held, setHeld] = useState<readonly (readonly AnswerRecord[])[]>([]);
  const [stored, setStored] = useState<AnswerLog | null>(null);
  const cards = useAnsweredCards(log);
  const ready = cards.loaded ? log : null;
  const shown = useMemo(() => shownLog(ready, held), [ready, held]);

  useEffect(() => {
    let subscribed = true;
    void AsyncStorage.getItem(ANSWER_LOG_KEY).then((raw) => {
      if (!subscribed) return;
      const read = answersFrom(raw);
      setStored(read);
      setLog(read);
    });
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    if (log === null || log === stored || saveFailed) return;

    let current = true;
    AsyncStorage.setItem(ANSWER_LOG_KEY, JSON.stringify(log)).then(
      () => {
        if (!current) return;
        setStored(log);
        setSaveFailed(false);
      },
      () => {
        if (current) setSaveFailed(true);
      },
    );

    return () => {
      current = false;
    };
  }, [log, stored, saveFailed]);

  const write = (answers: readonly AnswerRecord[]): void => {
    for (const answer of answers) recordAnalytics({ name: 'job.answered', answer: answer.answer });
    setLog((current) => answers.reduce(withAnswerLogged, current ?? []));
    setSaveFailed(false);
  };

  const value: RecordHandle = {
    log: ready,
    shown,
    cards: cards.held,
    saveFailed,
    stored: ready !== null && ready === stored,
    append: (draft) => {
      // Read before the update rather than inside it: React may run a state updater more than once,
      // and each run would stamp a different moment.
      write([stamp(draft, now())]);
    },
    hold: (drafts) => {
      const at = now();
      const answers = drafts.map((draft) => stamp(draft, at));
      setHeld((current) => [...current, answers]);
      const release = (): void => {
        setHeld((current) => current.filter((one) => one !== answers));
      };
      return {
        write: () => {
          release();
          write(answers);
        },
        undo: release,
      };
    },
    arrive: (answers, arrived) => {
      cards.arrive(arrived, answers);
      setLog((current) => (current === null ? current : withAnswersArrived(current, answers)));
    },
    keepCards: (kept) => {
      cards.keep(kept);
    },
    answerCards: (answered) => {
      cards.answer(answered);
    },
    retry: () => {
      setSaveFailed(false);
    },
  };

  return <RecordContext.Provider value={value}>{children}</RecordContext.Provider>;
}

interface CardsHandle {
  readonly held: AnsweredCards;
  readonly loaded: boolean;
  readonly arrive: (arrived: AnsweredCards, arriving: readonly AnswerRecord[]) => void;
  readonly keep: (kept: AnsweredCards) => void;
  readonly answer: (answered: AnsweredCards) => void;
}

function useAnsweredCards(log: AnswerLog | null): CardsHandle {
  const [held, setHeld] = useState<AnsweredCards | null>(null);
  const stored = useRef<AnsweredCards | null>(null);
  const [loaded, setLoaded] = useState(false);
  const latestLog = useRef(log);

  useEffect(() => {
    latestLog.current = log;
  }, [log]);

  useEffect(() => {
    let subscribed = true;
    void AsyncStorage.getItem(ANSWERED_CARDS_KEY).then((raw) => {
      if (!subscribed) return;
      const read = answeredCardsFrom(raw);
      stored.current = read;
      setLoaded(true);
      setHeld((current) => withCardsKept(read, current ?? NO_ANSWERED_CARDS));
    });
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    if (held === null || stored.current === null || held === stored.current) return;
    stored.current = held;
    AsyncStorage.setItem(ANSWERED_CARDS_KEY, JSON.stringify(held)).catch(ignoreFailure);
  }, [held]);

  return {
    held: held ?? NO_ANSWERED_CARDS,
    loaded,
    arrive: (arrived, arriving) => {
      setHeld((current) =>
        withCardsArrived(current ?? NO_ANSWERED_CARDS, arrived, arriving, latestLog.current ?? []),
      );
    },
    keep: (kept) => {
      setHeld((current) => withCardsKept(current ?? NO_ANSWERED_CARDS, kept));
    },
    answer: (answered) => {
      setHeld((current) => withCardsAnswered(current ?? NO_ANSWERED_CARDS, answered));
    },
  };
}

function shownLog(
  log: AnswerLog | null,
  held: readonly (readonly AnswerRecord[])[],
): AnswerLog | null {
  if (log === null || held.length === 0) return log;
  return [...log, ...held.flat()];
}

export function useRecord(): RecordHandle {
  const record = useContext(RecordContext);
  if (record === null) {
    throw new Error('useRecord was called outside RecordProvider.');
  }
  return record;
}

export function useSettledJobs(): ReadonlySet<string> {
  const log = useContext(RecordContext)?.log ?? NOTHING_ANSWERED;
  return useMemo(() => settledTasks(log), [log]);
}

const NOTHING_ANSWERED: AnswerLog = [];
