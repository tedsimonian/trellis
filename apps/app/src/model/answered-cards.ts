import type { TaskCandidate } from '@trellis/domain';
import { z } from 'zod';

import type { WireCandidate } from './wire-season';

const cardSchema = z.looseObject({
  id: z.string().min(1),
  garden_space_id: z.string().min(1),
  planting_id: z.string().min(1).nullable(),
  subject_task_id: z.string().min(1).nullable(),
  template_id: z.string().min(1),
  window_start: z.iso.datetime({ offset: true }),
  window_end: z.iso.datetime({ offset: true }),
});

export type AnsweredCards = Readonly<Record<string, WireCandidate>>;

export const NO_ANSWERED_CARDS: AnsweredCards = {};

export function cardFrom(said: unknown): WireCandidate | null {
  const parsed = cardSchema.safeParse(said);
  return parsed.success ? (parsed.data as unknown as WireCandidate) : null;
}

export function answeredCardsFrom(stored: string | null): AnsweredCards {
  if (stored === null) return NO_ANSWERED_CARDS;
  try {
    const held = z.record(z.string(), z.unknown()).parse(JSON.parse(stored));
    return Object.fromEntries(
      Object.entries(held).flatMap(([id, said]) => {
        const card = cardFrom(said);
        return card === null ? [] : [[id, card]];
      }),
    );
  } catch {
    return NO_ANSWERED_CARDS;
  }
}

export function withCardsArrived(cards: AnsweredCards, arrived: AnsweredCards): AnsweredCards {
  const fresh = Object.keys(arrived).filter((id) => cards[id] === undefined);
  return fresh.length === 0 ? cards : { ...arrived, ...cards };
}

export function withCardsAnswered(cards: AnsweredCards, answered: AnsweredCards): AnsweredCards {
  return Object.keys(answered).length === 0 ? cards : { ...cards, ...answered };
}

export function cardAsAnswered(
  byId: ReadonlyMap<string, TaskCandidate>,
  cards: AnsweredCards,
  taskId: string,
): TaskCandidate | undefined {
  const shown = cards[taskId];
  return shown === undefined ? byId.get(taskId) : revivedCard(shown);
}

export function revivedCard(card: WireCandidate): TaskCandidate {
  return {
    ...card,
    window_start: new Date(card.window_start),
    window_end: new Date(card.window_end),
  };
}

export function wireCard(candidate: TaskCandidate): WireCandidate {
  return {
    ...candidate,
    window_start: candidate.window_start.toISOString(),
    window_end: candidate.window_end.toISOString(),
  };
}
