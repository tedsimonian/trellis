import type { CalendarDay, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';

import { useAccount } from '../account/account';
import { deviceDateOf } from '../model/calendar';
import type { Season } from '../model/season';
import { bookRows } from '../diary/book';
import { logFailure } from '../crash/log';
import { useRecord, type RecordHandle } from '../store/answers';
import { useClock } from '../device/use-clock';
import { useSeason, useSeasonStore, type SeasonHandle } from '../store/season';
import { useSnackbar, type SaySnackbar } from '../ui/snackbar';

import { REMOVED } from './copy';
import { removalAsk, type RemovalAsk } from './ask';
import { removalSteps } from './post-removal';
import { typedNameMatches, type TypedName } from './typed-name';
import type { Removal } from '../model/what-goes';
import { performRemoval, type RemovalSteps } from './write';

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

function entriesIn(rows: readonly { readonly kind: string }[]): number {
  return rows.filter((row) => row.kind === 'entry' || row.kind === 'failure').length;
}

function leaveTheGarden(
  store: SeasonHandle,
  removal: Removal,
  today: CalendarDay,
  say: SaySnackbar,
): void {
  if (removal.kind === 'account') return;
  if (removal.kind === 'planting' && removal.ending !== undefined) {
    const { spaceId, plantingId, ending } = removal;
    store.end({ spaceId, plantingId, ending, on: today }, today);
    return;
  }
  store.remove(removal, today);
  say(REMOVED);
}

function accountEntries(
  removal: Removal,
  season: Season,
  record: RecordHandle,
  today: CalendarDay,
  units: UnitPreferences,
): number {
  const log = record.log;
  if (removal.kind !== 'account' || log === null) return 0;
  return entriesIn(bookRows(season, { log, cards: record.cards }, today, units));
}

export function useRemoval(
  removal: Removal,
  onDone: () => void,
  steps: RemovalSteps = removalSteps,
): RemovalHandle {
  const season = useSeason();
  const store = useSeasonStore();
  const record = useRecord();
  const clock = useClock();
  const { units } = useAccount();
  const say = useSnackbar();
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [typing, setTyping] = useState(false);
  const today = deviceDateOf(clock);
  const log = record.log;

  const entries = accountEntries(removal, season, record, today, units.preferences);
  const ask =
    log === null ? null : removalAsk({ season, log, today, removal, diaryEntries: entries });
  const typed = useTypedName(ask === null ? null : ask.typedName);
  const armed = ask !== null && typed.armed;

  const run = async (): Promise<void> => {
    setWorking(true);
    setFailed(false);
    const outcome = await performRemoval(
      steps,
      removal,
      { spaces: season.spaces, cellKey: season.climate.cell_key },
      clock.toISOString(),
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
    onDone();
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
      if (working || ask === null) return;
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
      if (!working) onDone();
    },
  };
}
