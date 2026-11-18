import type { CalendarDay, UnitPreferences } from '@trellis/domain';
import { useEffect, useState } from 'react';

import { useAccount } from '../account/account';
import { deviceDateOf } from '../model/calendar';
import type { Season } from '../model/season';
import { bookRows, type DiaryRow } from '../diary/book';
import { logFailure } from '../model/log';
import { useAnswerLog, type AnswerLogHandle } from '../store/answer-log';
import { useClock } from '../device/use-clock';
import { useSeason, useSeasonStore, type SeasonHandle } from '../store/season';
import { useSnackbar } from '../ui/snackbar';

import { useSensors } from '../sensors/use-sensors';
import { removalAsk, type RemovalAsk } from './ask';
import { removalSteps } from './post-removal';
import { signInProviderName } from '../account/provider';
import { typedNameMatches } from './typed-name';
import type { Removal } from '../model/what-goes';
import {
  performRemoval,
  type RemovalOutcome,
  type RemovalRequest,
  type RemovalSteps,
} from './write';

export type RemovalEnd = 'removed' | 'kept';

export interface RemovalHandle {
  readonly ask: RemovalAsk | null;
  readonly working: boolean;
  readonly failed: boolean;
  readonly reading: boolean;
  readonly typed: string;
  readonly type: (next: string) => void;
  readonly typing: boolean;
  readonly begin: () => void;
  readonly stopTyping: () => void;
  readonly armed: boolean;
  readonly act: () => void;
  readonly keep: () => void;
}

function useTypedName(ask: RemovalAsk | null): {
  readonly value: string;
  readonly type: (next: string) => void;
  readonly armed: boolean;
} {
  const [value, setValue] = useState('');
  return {
    value,
    type: setValue,
    armed: ask !== null && typedNameMatches(ask.typedName, value),
  };
}

function entriesIn(rows: readonly DiaryRow[]): number {
  return rows.reduce((total, row) => total + (row.kind === 'day' ? row.items.length : 0), 0);
}

function waitsForUndo(removal: Removal, ask: RemovalAsk): boolean {
  return removal.kind !== 'account' && ask.typedName === null;
}

interface RemovalOnThePhone {
  readonly store: SeasonHandle;
  readonly removal: Removal;
  readonly today: CalendarDay;
  readonly onTakenOut?: () => void;
}

function takeOutOfTheSeason({ store, removal, today, onTakenOut }: RemovalOnThePhone): void {
  if (removal.kind === 'account') return;
  store.remove(removal, today);
  onTakenOut?.();
}

/**
 * Logs why the account refused the removal, or what it left unfinished, and takes a removed space, container or planting out of the season on the phone.
 *
 * @returns whether the account removed it
 */
function finishRemoval(outcome: RemovalOutcome, onThePhone: RemovalOnThePhone): boolean {
  if (outcome.kind === 'failed') {
    logFailure('removal', outcome.reason);
    return false;
  }
  for (const reason of outcome.unfinished) logFailure('removal', reason);
  takeOutOfTheSeason(onThePhone);
  return true;
}

interface HoldForUndo {
  readonly pendingAsk: RemovalAsk | null;
  readonly holdForUndo: (asked: RemovalAsk) => void;
}

function useHoldForUndo(
  request: RemovalRequest,
  today: CalendarDay,
  onHeld: () => void,
): HoldForUndo {
  const store = useSeasonStore();
  const say = useSnackbar();
  const [pendingAsk, setPendingAsk] = useState<RemovalAsk | null>(null);
  const { removal } = request;

  const removeAfterUndo = async (failure: string): Promise<void> => {
    const outcome = await performRemoval(request);
    store.releaseRemoval(removal);
    if (!finishRemoval(outcome, { store, removal, today })) say(failure);
  };

  const holdForUndo = (asked: RemovalAsk): void => {
    setPendingAsk(asked);
    store.holdRemoval(removal, today);
    say(asked.done, {
      write: () => {
        void removeAfterUndo(asked.failure.sentence);
      },
      undo: () => {
        store.releaseRemoval(removal);
      },
    });
    onHeld();
  };

  return { pendingAsk, holdForUndo };
}

function accountEntries(
  removal: Removal,
  season: Season,
  answerLog: AnswerLogHandle,
  today: CalendarDay,
  units: UnitPreferences,
): number {
  const log = answerLog.shown;
  if (removal.kind !== 'account' || log === null) return 0;
  const written = { log, cards: answerLog.cards, changeable: new Set<string>() };
  return entriesIn(bookRows({ season, written, today, units }));
}

function useShownAsk(
  removal: Removal,
  season: Season,
  answerLog: AnswerLogHandle,
  today: CalendarDay,
  units: UnitPreferences,
): RemovalAsk | null {
  const { sensors, refresh } = useSensors();
  useEffect(refresh, [refresh]);
  const log = answerLog.shown;
  if (log === null) return null;
  const diaryEntries = accountEntries(removal, season, answerLog, today, units);
  return removalAsk({ season, log, today, removal, diaryEntries, sensors: sensors.length });
}

export function useRemoval(
  removal: Removal,
  onDone: (end: RemovalEnd) => void,
  steps: RemovalSteps = removalSteps,
): RemovalHandle {
  const shown = useSeason();
  const store = useSeasonStore();
  const season = store.season ?? shown;
  const answerLog = useAnswerLog();
  const clock = useClock();
  const { units, session } = useAccount();
  const say = useSnackbar();
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [typing, setTyping] = useState(false);
  const today = deviceDateOf(clock);
  const request: RemovalRequest = {
    steps,
    removal,
    garden: { spaces: season.spaces, cellKey: season.climate.cell_key },
    on: clock.toISOString(),
    provider: signInProviderName(session.user.app_metadata.provider),
  };
  const { pendingAsk, holdForUndo } = useHoldForUndo(request, today, () => {
    onDone('removed');
  });

  const shownAsk = useShownAsk(removal, shown, answerLog, today, units.preferences);
  const ask = pendingAsk ?? shownAsk;
  const typed = useTypedName(ask);
  const { armed } = typed;
  const underway = working || pendingAsk !== null;

  const removeNow = async (): Promise<void> => {
    if (ask === null) return;
    if (waitsForUndo(removal, ask)) {
      holdForUndo(ask);
      return;
    }
    setWorking(true);
    setFailed(false);
    const removed = finishRemoval(await performRemoval(request), {
      store,
      removal,
      today,
      onTakenOut: () => {
        say(ask.done);
      },
    });
    setWorking(false);
    if (!removed) {
      setFailed(true);
      return;
    }
    onDone('removed');
  };

  return {
    ask,
    working,
    failed,
    reading: answerLog.shown === null,
    typed: typed.value,
    type: typed.type,
    typing,
    begin: () => {
      if (underway || ask === null) return;
      if (ask.typedName === null) {
        void removeNow();
        return;
      }
      setTyping(true);
    },
    stopTyping: () => {
      if (!working) setTyping(false);
    },
    armed,
    act: () => {
      if (!armed || working) return;
      void removeNow();
    },
    keep: () => {
      if (!working) onDone('kept');
    },
  };
}
