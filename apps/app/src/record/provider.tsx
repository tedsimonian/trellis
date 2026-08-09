import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { now } from '../clock';
import {
  ANSWER_LOG_KEY,
  answersFrom,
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
 * @param props.children - The tab shell.
 */
export function RecordProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const [log, setLog] = useState<AnswerLog | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const pending = useRef<AnswerLog | null>(null);

  useEffect(() => {
    let subscribed = true;
    void AsyncStorage.getItem(ANSWER_LOG_KEY).then((stored) => {
      if (subscribed) setLog(answersFrom(stored));
    });
    return () => {
      subscribed = false;
    };
  }, []);

  const store = useCallback((next: AnswerLog): void => {
    setLog(next);
    AsyncStorage.setItem(ANSWER_LOG_KEY, JSON.stringify(next)).then(
      () => {
        pending.current = null;
        setSaveFailed(false);
      },
      () => {
        // The answer stays on screen. Nothing has been lost, which is what the
        // failed state says, and the retry sends the same log again.
        pending.current = next;
        setSaveFailed(true);
      },
    );
  }, []);

  const value = useMemo<RecordHandle>(
    () => ({
      log,
      saveFailed,
      append: (draft) => {
        // The second and last wall-clock read in the app, and it belongs here:
        // when we heard about an answer is a property of the store rather than
        // of the screen that collected it. What the gardener said about when the
        // work happened is a calendar date and comes in on the draft.
        store(withAnswer(log ?? [], stamp(draft, now())));
      },
      retry: () => {
        const outstanding = pending.current;
        if (outstanding !== null) store(outstanding);
      },
    }),
    [log, saveFailed, store],
  );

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
