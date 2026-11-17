import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

import { ANSWER_READ_CURSOR_KEY, OUTBOX_KEY } from '../device/device-keys';
import { useClock } from '../device/use-clock';
import type { AnswerLog } from '../model/answer-log';
import { wireCard, type AnsweredCards } from '../model/answered-cards';
import type { AccountNames, AccountIds } from '../model/account-id-ledger';
import { candidatesById, type Season } from '../model/season';
import { useAnswerLog, type AnswerLogHandle } from '../store/answer-log';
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

type SetOutbox = React.Dispatch<React.SetStateAction<Outbox | null>>;

function useStoredOutbox(): [Outbox | null, SetOutbox] {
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

interface DrainInputs {
  readonly season: Season | null;
  readonly log: AnswerLog | null;
  readonly cards: AnsweredCards;
  readonly outbox: Outbox | null;
  readonly clock: Date;
  readonly setOutbox: SetOutbox;
}

function useAnswerDrain({ season, log, cards, outbox, clock, setOutbox }: DrainInputs): void {
  const draining = useRef(false);
  const latestLog = useRef(log);
  const [missed, setMissed] = useState(0);

  useEffect(() => {
    latestLog.current = log;
  }, [log]);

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
}

async function readArrived(season: Season, cursor: string | null) {
  const [rows, account] = await Promise.all([
    readAccountAnswers(readFromOf(cursor)),
    readAccountView(season),
  ]);
  const ids = restoringIds(season, account);
  return rows === null || ids === null ? null : { rows, arrived: arrivalsFrom(rows, ids) };
}

interface ReadState {
  readonly lastRead: Date | null;
  readonly clock: Date;
  readonly reading: boolean;
}

function readIsDue({ lastRead, clock, reading }: ReadState): boolean {
  return lastRead !== clock && !reading;
}

interface ReadInputs {
  readonly season: Season | null;
  readonly log: AnswerLog | null;
  readonly outbox: Outbox | null;
  readonly cursor: string | null | undefined;
  readonly clock: Date;
  readonly caughtUp: number;
  readonly arrive: AnswerLogHandle['arrive'];
  readonly advanceCursor: (cursor: string | null) => void;
  readonly setOutbox: SetOutbox;
}

function useAnswerRead(inputs: ReadInputs): void {
  const { season, log, outbox, cursor, clock, caughtUp } = inputs;
  const { arrive, advanceCursor, setOutbox } = inputs;
  const read = useRef<Date | null>(null);
  const reading = useRef(false);
  const latestCaughtUp = useRef(caughtUp);
  const [missedRead, setMissedRead] = useState(0);

  useEffect(() => {
    latestCaughtUp.current = caughtUp;
  }, [caughtUp]);

  useEffect(() => {
    const synced = syncedFrom(season, log, outbox);
    if (synced === null || cursor === undefined) return;
    if (!readIsDue({ lastRead: read.current, clock, reading: reading.current })) return;
    reading.current = true;
    const readFrom = caughtUp;
    void readArrived(synced.season, cursor)
      .then((found) => {
        if (found === null) return;
        read.current = clock;
        setOutbox((current) => withDeliveries(current ?? {}, found.arrived.sent));
        arrive(found.arrived.answers, found.arrived.cards);
        advanceCursor(cursorAfter(cursor, found.rows));
      })
      .catch(ignoreFailure)
      .finally(() => {
        reading.current = false;
        if (latestCaughtUp.current !== readFrom) setMissedRead((count) => count + 1);
      });
  }, [season, log, outbox, cursor, clock, caughtUp, missedRead, arrive, advanceCursor, setOutbox]);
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

  useAnswerDrain({ season, log, cards, outbox, clock, setOutbox });
  useAnswerRead({
    season,
    log,
    outbox,
    cursor,
    clock,
    caughtUp,
    arrive,
    advanceCursor,
    setOutbox,
  });

  return (
    <AnswerSyncContext.Provider value={handleFor(log, outbox)}>
      {children}
    </AnswerSyncContext.Provider>
  );
}

export function useAnswerSync(): AnswerSyncHandle {
  return useContext(AnswerSyncContext);
}
