import type { CalendarDay, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';

import { useAccount } from '../account/account';
import { deviceDateOf } from '../model/calendar';
import type { Season } from '../model/season';
import { bookRows, type DiaryRow } from '../diary/book';
import { logFailure } from '../crash/log';
import { useRecord, type RecordHandle } from '../store/answers';
import { useClock } from '../device/use-clock';
import { useSeason, useSeasonStore, type SeasonHandle } from '../store/season';
import { useSnackbar, type SaySnackbar } from '../ui/snackbar';

import { MARKED_AS, REMOVED } from './copy';
import { removalAsk, type RemovalAsk } from './ask';
import { removalSteps } from './post-removal';
import { signInProviderName } from '../you/provider';
import { typedNameMatches, type TypedName } from './typed-name';
import type { Removal } from '../model/what-goes';
import { performRemoval, type RemovalGarden, type RemovalSteps } from './write';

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

function useTypedName(asked: TypedName | null): {
  readonly value: string;
  readonly type: (next: string) => void;
  readonly armed: boolean;
} {
  const [value, setValue] = useState('');
  return { value, type: setValue, armed: typedNameMatches(asked, value) };
}

function entriesIn(rows: readonly DiaryRow[]): number {
  return rows.reduce((total, row) => total + (row.kind === 'day' ? row.items.length : 0), 0);
}

function settle(store: SeasonHandle, removal: Removal, today: CalendarDay): void {
  if (removal.kind === 'planting' && removal.ending !== undefined) {
    const { spaceId, plantingId, ending } = removal;
    store.end({ spaceId, plantingId, ending, on: today }, today);
    return;
  }
  store.remove(removal, today);
}

function doneWords(removal: Removal): string {
  return removal.kind === 'planting' && removal.ending !== undefined
    ? MARKED_AS[removal.ending]
    : REMOVED;
}

function leaveTheGarden(
  store: SeasonHandle,
  removal: Removal,
  today: CalendarDay,
  say: SaySnackbar,
): void {
  if (removal.kind === 'account') return;
  settle(store, removal, today);
  say(doneWords(removal));
}

function waitsForUndo(removal: Removal, ask: RemovalAsk): boolean {
  return removal.kind !== 'account' && ask.typedName === null;
}

interface HeldRemoval {
  readonly steps: RemovalSteps;
  readonly removal: Removal;
  readonly garden: RemovalGarden;
  readonly clock: Date;
  readonly failure: string;
  readonly provider: string;
}

async function removeAfterUndo(
  store: SeasonHandle,
  say: SaySnackbar,
  held: HeldRemoval,
): Promise<void> {
  const { steps, removal, garden, clock, provider } = held;
  const outcome = await performRemoval(steps, removal, garden, clock.toISOString(), provider);
  store.releaseRemoval(removal);
  if (outcome.kind === 'failed') {
    logFailure('removal', outcome.reason);
    say(held.failure);
    return;
  }
  for (const reason of outcome.unfinished) logFailure('removal', reason);
  settle(store, removal, deviceDateOf(clock));
}

function accountEntries(
  removal: Removal,
  season: Season,
  record: RecordHandle,
  today: CalendarDay,
  units: UnitPreferences,
): number {
  const log = record.shown;
  if (removal.kind !== 'account' || log === null) return 0;
  return entriesIn(
    bookRows(season, { log, cards: record.cards, changeable: new Set() }, today, units),
  );
}

export function useRemoval(
  removal: Removal,
  onDone: (end: RemovalEnd) => void,
  steps: RemovalSteps = removalSteps,
): RemovalHandle {
  const shown = useSeason();
  const store = useSeasonStore();
  const season = store.season ?? shown;
  const record = useRecord();
  const clock = useClock();
  const { units, session } = useAccount();
  const provider = signInProviderName(session.user.app_metadata.provider);
  const say = useSnackbar();
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [typing, setTyping] = useState(false);
  const [held, setHeld] = useState<RemovalAsk | null>(null);
  const today = deviceDateOf(clock);
  const log = record.shown;

  const entries = accountEntries(removal, shown, record, today, units.preferences);
  const ask =
    held ??
    (log === null
      ? null
      : removalAsk({ season: shown, log, today, removal, diaryEntries: entries }));
  const typed = useTypedName(ask === null ? null : ask.typedName);
  const armed = ask !== null && typed.armed;

  const holdForUndo = (asked: RemovalAsk): void => {
    const held: HeldRemoval = {
      steps,
      removal,
      garden: { spaces: season.spaces, cellKey: season.climate.cell_key },
      clock,
      failure: asked.failure.sentence,
      provider,
    };
    setHeld(asked);
    store.holdRemoval(removal, today);
    say(doneWords(removal), {
      write: () => {
        void removeAfterUndo(store, say, held);
      },
      undo: () => {
        store.releaseRemoval(removal);
      },
    });
    onDone('removed');
  };

  const run = async (): Promise<void> => {
    if (ask !== null && waitsForUndo(removal, ask)) {
      holdForUndo(ask);
      return;
    }
    setWorking(true);
    setFailed(false);
    const outcome = await performRemoval(
      steps,
      removal,
      { spaces: season.spaces, cellKey: season.climate.cell_key },
      clock.toISOString(),
      provider,
    );
    if (outcome.kind === 'failed') {
      logFailure('removal', outcome.reason);
      setWorking(false);
      setFailed(true);
      return;
    }
    for (const reason of outcome.unfinished) logFailure('removal', reason);
    leaveTheGarden(store, removal, today, say);
    setWorking(false);
    onDone('removed');
  };

  return {
    ask,
    working,
    failed,
    reading: log === null,
    typed: typed.value,
    type: typed.type,
    typing,
    begin: () => {
      if (working || held !== null || ask === null) return;
      if (ask.typedName === null) {
        void run();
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
      void run();
    },
    keep: () => {
      if (!working) onDone('kept');
    },
  };
}
