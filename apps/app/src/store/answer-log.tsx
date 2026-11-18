import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { recordAnalytics } from '../analytics/use-analytics';
import { now } from '../device/clock';
import { ANSWERED_CARDS_KEY, ANSWER_LOG_KEY } from '../device/device-keys';
import { useStoredOnPhone } from '../device/use-stored-on-phone';
import {
  answersFrom,
  answeredTaskIds,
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
import type { UndoableWrite } from '../ui/snackbar';
import { useLatest } from './use-latest';

export interface AnswerLogHandle {
  readonly log: AnswerLog | null;
  readonly shown: AnswerLog | null;
  readonly cards: AnsweredCards;
  readonly append: (draft: AnswerDraft) => void;
  readonly hold: (drafts: readonly AnswerDraft[]) => UndoableWrite;
  readonly arrive: (answers: readonly AnswerRecord[], cards: AnsweredCards) => void;
  readonly keepCards: (cards: AnsweredCards) => void;
  readonly answerCards: (cards: AnsweredCards) => void;
  readonly saveFailed: boolean;
  readonly stored: boolean;
  readonly retry: () => void;
}

const AnswerLogContext = createContext<AnswerLogHandle | null>(null);

export function AnswerLogProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const [log, setLog] = useState<AnswerLog | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [pending, setPending] = useState<readonly (readonly AnswerRecord[])[]>([]);
  const [stored, setStored] = useState<AnswerLog | null>(null);
  const cards = useAnsweredCards(log);
  const ready = cards.ready;
  const shown = useMemo(() => shownLog(ready, pending), [ready, pending]);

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

  const value: AnswerLogHandle = {
    log: ready,
    shown,
    cards: cards.current,
    saveFailed,
    stored: ready !== null && ready === stored,
    append: (draft) => {
      write([stamp(draft, now())]);
    },
    hold: (drafts) => {
      const at = now();
      const answers = drafts.map((draft) => stamp(draft, at));
      setPending((current) => [...current, answers]);
      const release = (): void => {
        setPending((current) => current.filter((one) => one !== answers));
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
    keepCards: cards.keep,
    answerCards: cards.answer,
    retry: () => {
      setSaveFailed(false);
    },
  };

  return <AnswerLogContext.Provider value={value}>{children}</AnswerLogContext.Provider>;
}

interface CardsHandle {
  readonly current: AnsweredCards;
  readonly ready: AnswerLog | null;
  readonly arrive: (arrived: AnsweredCards, arriving: readonly AnswerRecord[]) => void;
  readonly keep: (kept: AnsweredCards) => void;
  readonly answer: (answered: AnsweredCards) => void;
}

function useAnsweredCards(log: AnswerLog | null): CardsHandle {
  const latestLog = useLatest(log);
  const [cards, changeCards, loaded] = useStoredOnPhone(
    ANSWERED_CARDS_KEY,
    answeredCardsFrom,
    NO_ANSWERED_CARDS,
    withCardsKept,
  );

  return {
    current: cards,
    ready: loaded ? log : null,
    arrive: (arrived, arriving) => {
      changeCards((current) =>
        withCardsArrived(current, arrived, arriving, latestLog.current ?? []),
      );
    },
    keep: (kept) => {
      changeCards((current) => withCardsKept(current, kept));
    },
    answer: (answered) => {
      changeCards((current) => withCardsAnswered(current, answered));
    },
  };
}

function shownLog(
  log: AnswerLog | null,
  pending: readonly (readonly AnswerRecord[])[],
): AnswerLog | null {
  if (log === null || pending.length === 0) return log;
  return [...log, ...pending.flat()];
}

export function useAnswerLog(): AnswerLogHandle {
  const answerLog = useContext(AnswerLogContext);
  if (answerLog === null) {
    throw new Error('useAnswerLog was called outside AnswerLogProvider.');
  }
  return answerLog;
}

export function useAnsweredTaskIds(): ReadonlySet<string> {
  const log = useContext(AnswerLogContext)?.log ?? NOTHING_ANSWERED;
  return useMemo(() => answeredTaskIds(log), [log]);
}

const NOTHING_ANSWERED: AnswerLog = [];
