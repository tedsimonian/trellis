import type { TaskCandidate } from '@trellis/domain';
import { isHardeningCheckIn, isStageObservation } from '@trellis/task-engine';
import { useMemo } from 'react';

import { ANSWERED_LABELS, OBSERVED_LABELS, YES_NO_LABELS } from '../../day/copy';
import { watchesFlowers } from '../../day/flower-watch';
import type { AnsweredCards } from '../../model/answered-cards';
import type { Answer } from '../../model/job-answer';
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

export function useAnswerLabels(
  season: Season,
): (taskId: string) => Readonly<Record<Answer, string>> {
  const { cards } = useRecord();
  const byId = useMemo(() => candidatesById(season), [season]);
  const observed = observedIn(cards, byId);
  return (taskId) => {
    const templateId = cards[taskId]?.template_id ?? byId.get(taskId)?.template_id;
    if (templateId !== undefined && isHardeningCheckIn(templateId)) return YES_NO_LABELS;
    return observed(taskId) ? OBSERVED_LABELS : ANSWERED_LABELS;
  };
}
