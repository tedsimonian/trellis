import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

import { recordAnalytics } from '../analytics/use-analytics';
import { now } from '../clock';
import { ANSWER_LOG_KEY } from '../device-keys';
import {
  answersFrom,
  settledTasks,
  stamp,
  withAnswer,
  type AnswerDraft,
  type AnswerLog,
} from './answers';

/**
 * The one copy of what the gardener has answered, for every screen behind the
 * tab bar.
 *
 * It is here rather than inside the Tasks screen because the Diary reads the
 * same log. A hook called in two screens would give each of them its own copy,
 * and a job marked done on the Tasks tab would be missing from the Diary until
 * the app was restarted.
 *
 * The store fails the way the design system's failure state describes: the
 * answer stays on screen, nothing is lost, and the one action offered sends the
 * same log again.
 */

/** What every screen behind the tab bar can read and change. */
export interface RecordHandle {
  /** Everything answered so far, or null until device storage has been read. */
  readonly log: AnswerLog | null;
  /** Appends one answer, stamped with the moment it arrived. */
  readonly append: (draft: AnswerDraft) => void;
  /** True when the last append could not be written down. */
  readonly saveFailed: boolean;
  /** Tries the last failed save again. The one action the failed state offers. */
  readonly retry: () => void;
}

const RecordContext = createContext<RecordHandle | null>(null);

/**
 * Holds the answer log for the screens under it.
 *
 * The log React holds is the only copy, and the write follows it rather than
 * being computed beside it. Each answer is folded into whatever React has rather
 * than into the log the screen was drawn from, so two answers in one tick keep
 * both; and because the write is driven by the settled log, the device gets that
 * same pair rather than one of them.
 *
 * That is also what replaced the outstanding-log ref the retry used to hold. The
 * log in state already is the outstanding one, so the failed state is exactly
 * "what React holds has not reached the device", and the retry is the app
 * leaving that state.
 *
 * @param props.children - The tab shell.
 */
export function RecordProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const [log, setLog] = useState<AnswerLog | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  // The log device storage is known to hold. Anything else is a write owed.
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
    // Nothing to write before the read lands, and nothing to write when the
    // device already holds this log. Nothing to write while the app sits in the
    // failed state either: one gardener action is one attempt, and the two
    // actions that leave that state are answering again and tapping retry.
    if (log === null || log === stored.current || saveFailed) return;

    // Disarmed by the cleanup below when a later answer starts its own write, so
    // an earlier write landing late cannot report on a log that is no longer the
    // one on screen.
    let current = true;
    AsyncStorage.setItem(ANSWER_LOG_KEY, JSON.stringify(log)).then(
      () => {
        if (!current) return;
        stored.current = log;
        setSaveFailed(false);
      },
      () => {
        // The answer stays on screen. Nothing has been lost, which is what the
        // failed state says, and the retry sends the same log again.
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
      // The second and last wall-clock read in the app, and it belongs here:
      // when we heard about an answer is a property of the store rather than of
      // the screen that collected it. What the gardener said about when the work
      // happened is a calendar date and comes in on the draft.
      //
      // Read before the update rather than inside it, because an updater has to
      // be pure: React may run it more than once for a single answer, and each
      // run would stamp a different moment.
      const answer = stamp(draft, now());
      // The one place the product measures whether the day gets answered, and it
      // is here for the reason the stamp above is: every answer the gardener
      // gives passes through this one call, from the day's own card and from the
      // task detail view behind it, so nothing has to be instrumented twice and
      // no surface can be added that quietly measures nothing. What travels is
      // the word off the closed list in `answers.ts` and nothing else: not which
      // job it was, not which plant, not which day.
      recordAnalytics({ name: 'job.answered', answer: draft.answer });
      setLog((current) => withAnswer(current ?? [], answer));
      // Answering again is trying again. The log is cumulative, so the write
      // this releases carries whatever the failed one was carrying as well.
      setSaveFailed(false);
    },
    retry: () => {
      setSaveFailed(false);
    },
  };

  return <RecordContext.Provider value={value}>{children}</RecordContext.Provider>;
}

/**
 * The answer log, from inside a screen.
 *
 * @returns The log and the two ways to change it.
 * @throws {Error} When called outside the provider, which is a wiring mistake
 *         rather than a state a running app can reach.
 */
export function useRecord(): RecordHandle {
  const record = useContext(RecordContext);
  if (record === null) {
    throw new Error('useRecord was called outside RecordProvider.');
  }
  return record;
}

/**
 * The jobs an answer has already closed, for a surface that may sit above the log.
 *
 * `SeasonProvider` is the one caller and it needs this to rebuild a plan without
 * replacing a card the gardener has already finished with. It is not
 * `useRecord`, because a season mounted with no record over it is a season
 * nobody has answered anything in: there is no log to have answered into, so
 * none is the true answer rather than a stand-in for one.
 *
 * @returns The identifiers of the settled jobs, or none.
 */
export function useSettledJobs(): ReadonlySet<string> {
  const record = useContext(RecordContext);
  return settledTasks(record?.log ?? NOTHING_ANSWERED);
}

/** The log of a screen with no record over it, which has nothing in it. */
const NOTHING_ANSWERED: AnswerLog = [];
