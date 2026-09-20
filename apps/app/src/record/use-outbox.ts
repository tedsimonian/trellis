import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TaskStatus } from '@trellis/domain';
import { useEffect, useRef, useState } from 'react';

import type { SeasonOrigin } from '../model/season';
import { OUTBOX_KEY } from '../device/device-keys';

import type { AnswerLog } from '../model/answer-log';
import { outboxFrom, refusals, stillOwed, type Outbox } from './outbox';
import { postStatus } from './post-status';
import { drain, type PostStatus } from './send';

export interface OutboxHandle {
  readonly refused: ReturnType<typeof refusals>;
  readonly owing: boolean;
}

export interface OutboxInput {
  readonly log: AnswerLog | null;
  readonly origin: SeasonOrigin;
  readonly statusOf: (taskId: string) => TaskStatus | null;
  readonly post?: PostStatus;
}

function readyToSend(log: AnswerLog, outbox: Outbox, origin: SeasonOrigin, busy: boolean): boolean {
  if (busy || origin !== 'database') return false;
  return stillOwed(log, outbox).length > 0;
}

function handleFor(log: AnswerLog | null, outbox: Outbox | null): OutboxHandle {
  if (log === null || outbox === null) return { refused: [], owing: false };
  return { refused: refusals(log, outbox), owing: stillOwed(log, outbox).length > 0 };
}

export function useOutbox(input: OutboxInput): OutboxHandle {
  const { log, origin, statusOf, post = postStatus } = input;
  const [outbox, setOutbox] = useState<Outbox | null>(null);
  const draining = useRef(false);

  useEffect(() => {
    let subscribed = true;
    void AsyncStorage.getItem(OUTBOX_KEY).then((raw) => {
      if (subscribed) setOutbox(outboxFrom(raw));
    });
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    if (log === null || outbox === null) return;
    if (!readyToSend(log, outbox, origin, draining.current)) return;

    draining.current = true;
    void drain(log, outbox, statusOf, post)
      .then(async (result) => {
        if (result.outbox === outbox) return;
        setOutbox(result.outbox);
        await AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(result.outbox));
      })
      .catch(() => {
        // Deliberately empty.
      })
      .finally(() => {
        draining.current = false;
      });
  }, [log, outbox, origin, statusOf, post]);

  return handleFor(log, outbox);
}
