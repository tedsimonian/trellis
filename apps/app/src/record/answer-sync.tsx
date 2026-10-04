import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

import { OUTBOX_KEY } from '../device/device-keys';
import { useClock } from '../device/use-clock';
import type { AnswerLog } from '../model/answer-log';
import { wireCard, type AnsweredCards } from '../model/answered-cards';
import type { GardenIdentities } from '../model/identities';
import { candidatesById, type Season } from '../model/season';
import { useRecord } from '../store/answers';
import { useSeasonStore } from '../store/season';
import { readIdentities } from '../garden/identity-store';
import { heldSpacesFrom, type HeldSpace } from '../garden/link-space';
import { nameablePlantings } from '../garden/planting-naming';
import { readOwnSpaces } from '../garden/post-planting';

import { backFromTheAccount, towardTheAccount } from './account-ids';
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
import { drain } from './send';

export interface AnswerSyncHandle {
  readonly refused: ReturnType<typeof refusals>;
  readonly owing: boolean;
}

const NOTHING_OWED: AnswerSyncHandle = { refused: [], owing: false };

const AnswerSyncContext = createContext<AnswerSyncHandle>(NOTHING_OWED);

function groundFor(
  season: Season,
  cards: AnsweredCards,
  identities: GardenIdentities,
  held: readonly HeldSpace[],
): SendingGround {
  const candidates = candidatesById(season);
  return {
    ids: towardTheAccount(identities),
    heldSpaces: new Set(season.spaces.map((space) => space.id)),
    nameablePlantings: nameablePlantings(season.spaces, identities, held),
    cardOf: (taskId) => {
      const planned = candidates.get(taskId);
      return planned === undefined ? (cards[taskId] ?? null) : wireCard(planned);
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
    AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox)).catch(() => {
      // Storage refused.
    });
  }, [outbox]);

  return [outbox, setOutbox];
}

export function AnswerSyncProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const { season } = useSeasonStore();
  const { log, cards, arrive } = useRecord();
  const clock = useClock();
  const [outbox, setOutbox] = useStoredOutbox();
  const draining = useRef(false);
  const read = useRef<Date | null>(null);

  useEffect(() => {
    const synced = syncedFrom(season, log, outbox);
    if (synced === null || draining.current) return;
    if (stillOwed(synced.log, synced.outbox).length === 0) return;
    draining.current = true;
    void Promise.all([readIdentities(), readOwnSpaces()])
      .then(([identities, spaces]) =>
        drain(
          synced.log,
          synced.outbox,
          groundFor(synced.season, cards, identities, heldSpacesFrom(spaces.data)),
          postAnswer,
        ),
      )
      .then((delivered) => {
        setOutbox((current) => withDeliveries(current ?? {}, delivered));
      })
      .catch(() => {
        // Deliberately empty.
      })
      .finally(() => {
        draining.current = false;
      });
  }, [season, log, cards, outbox, clock, setOutbox]);

  useEffect(() => {
    const synced = syncedFrom(season, log, outbox);
    if (synced === null || read.current === clock) return;
    read.current = clock;
    const planned = candidatesById(synced.season);
    void Promise.all([readAccountAnswers(), readIdentities()])
      .then(([rows, identities]) => {
        if (rows === null) return;
        const arrived = arrivalsFrom(rows, backFromTheAccount(identities), (id) => planned.has(id));
        setOutbox((current) => withDeliveries(current ?? {}, arrived.sent));
        arrive(arrived.answers, arrived.cards);
      })
      .catch(() => {
        // Deliberately empty.
      });
  }, [season, log, outbox, clock, arrive, setOutbox]);

  return (
    <AnswerSyncContext.Provider value={handleFor(log, outbox)}>
      {children}
    </AnswerSyncContext.Provider>
  );
}

export function useAnswerSync(): AnswerSyncHandle {
  return useContext(AnswerSyncContext);
}
