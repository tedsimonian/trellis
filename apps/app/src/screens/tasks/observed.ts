import type { TaskCandidate } from '@trellis/domain';
import { isStageObservation } from '@trellis/task-engine';
import { useMemo } from 'react';

import { watchesFlowers } from '../../day/flower-watch';
import type { AnsweredCards } from '../../model/answered-cards';
import { candidatesById, type Season } from '../../model/season';
import { useRecord } from '../../store/answer-record';

function isObservation(templateId: string | undefined): boolean {
  return templateId !== undefined && (isStageObservation(templateId) || watchesFlowers(templateId));
}

function observedIn(
  cards: AnsweredCards,
  byId: ReadonlyMap<string, TaskCandidate>,
): (taskId: string) => boolean {
  return (taskId) => isObservation(cards[taskId]?.template_id ?? byId.get(taskId)?.template_id);
}

export function useObserved(season: Season): (taskId: string) => boolean {
  const { cards } = useRecord();
  const byId = useMemo(() => candidatesById(season), [season]);
  return observedIn(cards, byId);
}
