import AsyncStorage from '@react-native-async-storage/async-storage';
import type { UnitPreferences } from '@trellis/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { now } from '../clock';
import { answersFrom, answersKey, withAnswer } from './answers';
import { deviceDateOf } from './calendar';
import { probeReachability } from './reachability';
import { loadSeason } from './season';
import { dayScreen, type Answer, type Answers, type DayScreen, type Reachability } from './state';

/**
 * The Tasks screen's one piece of state, and the two things that can change it.
 *
 * The wall clock is read exactly once, here, which is the edge of the app. Every
 * function below this point takes the instant as an argument, which is the same
 * rule the engine is built on and the reason a season can be replayed at all.
 *
 * The stack is built once for the day and does not resort while the gardener is
 * working through it. That is a design system requirement rather than an
 * optimisation: a card that moved while it was being read would destroy the one
 * thing this screen is selling. It is held by memoising on the day, the units
 * and the answers, none of which reorders the stack.
 */

/** What the Tasks screen is given. */
export interface DayHandle {
  /** The screen, or null until device storage has been read. */
  readonly screen: DayScreen | null;
  /** Answers the job on the stage and advances to the next one. */
  readonly answer: (taskId: string, answer: Answer) => void;
  /** Tries the last failed save again. The one action the failed state offers. */
  readonly retry: () => void;
}

/** The season, read once for the life of the app. It is a bundled module. */
const SEASON = loadSeason();

/**
 * Follows the day the gardener is working through.
 *
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The screen and the two ways to change it.
 */
export function useDay(units: UnitPreferences): DayHandle {
  const clock = useMemo(() => now(), []);
  const today = useMemo(() => deviceDateOf(clock), [clock]);

  const [answers, setAnswers] = useState<Answers>({});
  const [ready, setReady] = useState(false);
  const [reachability, setReachability] = useState<Reachability>('unknown');
  const [saveFailed, setSaveFailed] = useState(false);
  const pending = useRef<Answers | null>(null);

  useEffect(() => {
    let subscribed = true;

    void AsyncStorage.getItem(answersKey(today)).then((stored) => {
      if (!subscribed) return;
      setAnswers(answersFrom(stored));
      setReady(true);
    });
    void probeReachability().then((result) => {
      if (subscribed) setReachability(result);
    });

    return () => {
      subscribed = false;
    };
  }, [today]);

  const store = useCallback(
    (next: Answers): void => {
      setAnswers(next);
      AsyncStorage.setItem(answersKey(today), JSON.stringify(next)).then(
        () => {
          pending.current = null;
          setSaveFailed(false);
        },
        () => {
          // The answer stays on screen. Nothing has been lost, which is what the
          // failed state says, and the retry sends the same set again.
          pending.current = next;
          setSaveFailed(true);
        },
      );
    },
    [today],
  );

  const screen = useMemo(
    () =>
      ready
        ? dayScreen({ season: SEASON, today, clock, units, answers, reachability, saveFailed })
        : null,
    [ready, today, clock, units, answers, reachability, saveFailed],
  );

  return {
    screen,
    answer: useCallback(
      (taskId: string, answer: Answer) => {
        store(withAnswer(answers, taskId, answer));
      },
      [answers, store],
    ),
    retry: useCallback(() => {
      const outstanding = pending.current;
      if (outstanding !== null) store(outstanding);
    }, [store]),
  };
}
