import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

import { ANSWER_READ_CURSOR_KEY, OUTBOX_KEY } from '../device/device-keys';
import { useClock } from '../device/use-clock';
import type { AnswerLog } from '../model/answer-log';
import { wireCard, type AnsweredCards } from '../model/answered-cards';
import type { AccountNames, AccountIds } from '../model/account-id-ledger';
import { candidatesById, type Season } from '../model/season';
import { useAnswerLog } from '../store/answer-log';
import { useSeasonStore } from '../store/season';
import { readAccountNames, readAccountIds } from '../garden/sync/account-id-store';
import { accountSpaceRowsFrom, type AccountSpaceRow } from '../garden/sync/link-space';
import { nameablePlantings, nameableSpaces } from '../garden/sync/account-naming';
import { readMeasuredCell } from '../garden/sync/measured-cell-store';
import { readOwnSpaces } from '../garden/read-own-spaces';

import { backFromTheAccount, towardTheAccount, type AccountIdMap } from './account-ids';
import { arrivalsFrom } from './arrivals';
import {
  outboxFrom,
  refusals,
  stillOwed,
  withDeliveries,
  type Outbox,
  type SendingGround,
} from './outbox';
import { postAnswer } from './post-answer';
import { readAccountAnswers } from './read-answers';
import { cursorAfter, cursorFrom, readFromOf } from './read-cursor';
import { drain } from './send';
import { ignoreFailure } from '../crash/log';

export interface AnswerSyncHandle {
  readonly refused: ReturnType<typeof refusals>;
  readonly owing: boolean;
}

const NOTHING_OWED: AnswerSyncHandle = { refused: [], owing: false };

const AnswerSyncContext = createContext<AnswerSyncHandle>(NOTHING_OWED);

interface AccountView {
  readonly accountIds: AccountIds;
  readonly accountRows: readonly AccountSpaceRow[];
  readonly names: AccountNames;
  readonly cellKey: string | null;
}

function groundFor(season: Season, cards: AnsweredCards, account: AccountView): SendingGround {
  const candidates = candidatesById(season);
  const { accountIds, accountRows } = account;
  return {
    ids: towardTheAccount(accountIds),
    nameableSpaces: nameableSpaces(
      season.spaces,
      accountIds,
      accountRows,
      account.names,
      account.cellKey,
    ),
    nameablePlantings: nameablePlantings(season.spaces, accountIds, accountRows, account.cellKey),
    cardOf: (taskId) => {
      const planned = candidates.get(taskId);
      return cards[taskId] ?? (planned === undefined ? null : wireCard(planned));
    },
  };
}

interface Synced {
  readonly season: Season;
  readonly log: AnswerLog;
  readonly outbox: Outbox;
}

function syncedFrom(
  season: Season | null,
  log: AnswerLog | null,
  outbox: Outbox | null,
): Synced | null {
  if (season === null || log === null || outbox === null) return null;
  return { season, log, outbox };
}

async function readAccountView(season: Season): Promise<AccountView | null> {
  const [accountIds, spaces, names, cell] = await Promise.all([
    readAccountIds(),
    readOwnSpaces(),
    readAccountNames(),
    readMeasuredCell(season.climate.cell_key),
  ]);
  if (spaces.error !== null) return null;
  return {
    accountIds,
    accountRows: accountSpaceRowsFrom(spaces.data),
    names,
    cellKey: cell?.cell_key ?? null,
  };
}

function restoringIds(season: Season, account: AccountView | null): AccountIdMap | null {
  if (account === null) return null;
  const ground = groundFor(season, {}, account);
  if (ground.nameableSpaces.size > 0 || ground.nameablePlantings.size > 0) return null;
  return backFromTheAccount(account.accountIds);
}

function handleFor(log: AnswerLog | null, outbox: Outbox | null): AnswerSyncHandle {
  if (log === null || outbox === null) return NOTHING_OWED;
  return { refused: refusals(log, outbox), owing: stillOwed(log, outbox).length > 0 };
}

function useStoredOutbox(): [Outbox | null, React.Dispatch<React.SetStateAction<Outbox | null>>] {
  const [outbox, setOutbox] = useState<Outbox | null>(null);
  const stored = useRef<Outbox | null>(null);

  useEffect(() => {
    let subscribed = true;
    void AsyncStorage.getItem(OUTBOX_KEY).then((raw) => {
      if (!subscribed) return;
      const read = outboxFrom(raw);
      stored.current = read;
      setOutbox((current) => withDeliveries(read, current ?? {}));
    });
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    if (outbox === null || stored.current === null || outbox === stored.current) return;
    stored.current = outbox;
    AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox)).catch(ignoreFailure);
  }, [outbox]);

  return [outbox, setOutbox];
}

function useStoredCursor(
  logStored: boolean,
): [string | null | undefined, (cursor: string | null) => void] {
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const persisted = useRef<string | null>(null);

  useEffect(() => {
    let subscribed = true;
    void AsyncStorage.getItem(ANSWER_READ_CURSOR_KEY)
      .then((raw) => {
        if (!subscribed) return;
        const read = cursorFrom(raw);
        persisted.current = read;
        setCursor(read);
      })
      .catch(() => {
        if (subscribed) setCursor(null);
      });
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    if (!logStored || cursor === undefined || cursor === null || cursor === persisted.current)
      return;
    persisted.current = cursor;
    AsyncStorage.setItem(ANSWER_READ_CURSOR_KEY, cursor).catch(ignoreFailure);
  }, [cursor, logStored]);

  return [cursor, setCursor];
}

export function AnswerSyncProvider({
  caughtUp,
  children,
}: {
  readonly caughtUp: number;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const { season } = useSeasonStore();
  const { log, cards, arrive, stored } = useAnswerLog();
  const clock = useClock();
  const [outbox, setOutbox] = useStoredOutbox();
  const [cursor, advanceCursor] = useStoredCursor(stored);
  const draining = useRef(false);
  const latestLog = useRef(log);
  const [missed, setMissed] = useState(0);
  const read = useRef<Date | null>(null);
  const reading = useRef(false);
  const latestCaughtUp = useRef(caughtUp);
  const [missedRead, setMissedRead] = useState(0);

  useEffect(() => {
    latestLog.current = log;
  }, [log]);

  useEffect(() => {
    latestCaughtUp.current = caughtUp;
  }, [caughtUp]);

  useEffect(() => {
    const synced = syncedFrom(season, log, outbox);
    if (synced === null || draining.current) return;
    if (stillOwed(synced.log, synced.outbox).length === 0) return;
    draining.current = true;
    void readAccountView(synced.season)
      .then((account) =>
        account === null
          ? {}
          : drain(synced.log, synced.outbox, groundFor(synced.season, cards, account), postAnswer),
      )
      .then((delivered) => {
        setOutbox((current) => withDeliveries(current ?? {}, delivered));
      })
      .catch(ignoreFailure)
      .finally(() => {
        draining.current = false;
        if (latestLog.current !== synced.log) setMissed((count) => count + 1);
      });
  }, [season, log, cards, outbox, clock, missed, setOutbox]);

  useEffect(() => {
    const synced = syncedFrom(season, log, outbox);
    if (synced === null || cursor === undefined || read.current === clock || reading.current)
      return;
    reading.current = true;
    const readFrom = caughtUp;
    void Promise.all([readAccountAnswers(readFromOf(cursor)), readAccountView(synced.season)])
      .then(([rows, account]) => {
        const ids = restoringIds(synced.season, account);
        if (rows === null || ids === null) return;
        read.current = clock;
        const arrived = arrivalsFrom(rows, ids);
        setOutbox((current) => withDeliveries(current ?? {}, arrived.sent));
        arrive(arrived.answers, arrived.cards);
        advanceCursor(cursorAfter(cursor, rows));
      })
      .catch(ignoreFailure)
      .finally(() => {
        reading.current = false;
        if (latestCaughtUp.current !== readFrom) setMissedRead((count) => count + 1);
      });
  }, [season, log, outbox, cursor, clock, caughtUp, missedRead, arrive, advanceCursor, setOutbox]);

  return (
    <AnswerSyncContext.Provider value={handleFor(log, outbox)}>
      {children}
    </AnswerSyncContext.Provider>
  );
}

export function useAnswerSync(): AnswerSyncHandle {
  return useContext(AnswerSyncContext);
}
