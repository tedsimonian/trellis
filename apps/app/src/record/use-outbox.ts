import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TaskStatus } from '@trellis/domain';
import { useEffect, useRef, useState } from 'react';

import type { SeasonOrigin } from '../day/season';
import { OUTBOX_KEY } from '../device-keys';

import type { AnswerLog } from './answers';
import { outboxFrom, refusals, stillOwed, type Outbox } from './outbox';
import { postStatus } from './post-status';
import { drain, type PostStatus } from './send';

/**
 * The outbox, drained.
 *
 * It is a hook rather than a provider because only one thing reads it: the
 * refusals, which one surface draws. The log above it is the shared state and it
 * already has a provider; this is the transport under it.
 *
 * **It sends nothing while the season came from the device.** There is no
 * scheduler yet, so a season replayed on the phone at the end of onboarding has
 * no `tasks` row behind any of its jobs, and every send would be a request to be
 * told the identifier means nothing. `Season.origin` is what the scheduler slice
 * flips, and this is the one place that reads it.
 *
 * That gate is not a synchronisation gap waiting to be opened, and removing it
 * before the rows exist would burn every answer as a terminal refusal.
 * `set_task_status` reads the `tasks` row an answer names and raises where there
 * is none, `tasks.candidate_id` requires a `task_candidates` row beside it, and
 * `authenticated` holds no privilege on either table, so nothing a phone could
 * send would find a row to agree with. What a completion *means* travels
 * separately and already does: a seed going into the ground is a change to a
 * `plantings` row, which `garden/edits.ts` carries through the write path
 * `0023_a_seed_in_the_ground.sql` opened.
 */

/** What the surfaces above can see of the transport. */
export interface OutboxHandle {
  /**
   * Answers the database would not take, in the order they were given.
   *
   * The one delivery state a person has to see. Everything else here is
   * bookkeeping nobody should ever read, and a product that reported its own
   * retries would be talking about itself.
   */
  readonly refused: ReturnType<typeof refusals>;
  /** True while an answer is still owed, which the caller need not draw. */
  readonly owing: boolean;
}

/** Everything the drain has to be told, so the hook itself decides nothing. */
export interface OutboxInput {
  /** Everything the gardener has answered, or null until the device has answered. */
  readonly log: AnswerLog | null;
  /** Where the season came from, which decides whether anything is owed at all. */
  readonly origin: SeasonOrigin;
  /** What the device believes each job's status is, for the local lattice. */
  readonly statusOf: (taskId: string) => TaskStatus | null;
  /** The call that reaches the database. Injected so a test can be the network. */
  readonly post?: PostStatus;
}

/**
 * Whether there is anything to send this moment.
 *
 * Three conditions and they fail for three different reasons: a drain already in
 * flight would send the same answers twice, a season the device replayed for
 * itself has no row behind any of its jobs, and an empty outbox is the ordinary
 * case that must cost nothing.
 *
 * @param log - Everything the gardener has answered.
 * @param outbox - What has already finished travelling.
 * @param origin - Where the season came from.
 * @param busy - True while a drain is already running.
 * @returns True when a drain would carry something.
 */
function readyToSend(log: AnswerLog, outbox: Outbox, origin: SeasonOrigin, busy: boolean): boolean {
  if (busy || origin !== 'database') return false;
  return stillOwed(log, outbox).length > 0;
}

/**
 * What the surfaces above can see, from the two halves this hook holds.
 *
 * Both are null until the log and the store have each been read, and until then
 * there is nothing owed and nothing refused rather than an unknown of either.
 *
 * @param log - Everything the gardener has answered, or null.
 * @param outbox - What has finished travelling, or null.
 * @returns The handle.
 */
function handleFor(log: AnswerLog | null, outbox: Outbox | null): OutboxHandle {
  if (log === null || outbox === null) return { refused: [], owing: false };
  return { refused: refusals(log, outbox), owing: stillOwed(log, outbox).length > 0 };
}

/**
 * Holds the outbox and drains it when there is something to send.
 *
 * The store is read once and written after every drain, and the write follows
 * the settled value rather than being computed beside it, which is the same rule
 * the three other stores in this app keep.
 *
 * One drain at a time, held in a ref rather than in state, because a second
 * drain starting while the first is in flight would send the same answers twice
 * and neither would be wrong to. That ref is written from the effect and never
 * during a render, which is the whole of what a ref is for.
 *
 * `statusOf` is an ordinary dependency and is not held in a ref. The React
 * Compiler keeps it stable for as long as the log behind it is unchanged, and
 * the log is already a dependency here, so a hand-held latest copy would be
 * memoisation this app does not do.
 *
 * @param input - The log, the origin, the believed statuses and the call.
 * @returns What the surfaces above can see.
 */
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
        // Storage refused, or the call threw where it should have answered. The
        // outbox on the device is stale by exactly the sends that landed, and a
        // stale outbox costs one round of repeats rather than a lost answer.
      })
      .finally(() => {
        draining.current = false;
      });
  }, [log, outbox, origin, statusOf, post]);

  return handleFor(log, outbox);
}
