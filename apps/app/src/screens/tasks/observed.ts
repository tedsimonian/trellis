import type { TaskCandidate } from '@trellis/domain';
import {
  isFrostCheck,
  isHardeningCheckIn,
  isStageExit,
  isStageObservation,
} from '@trellis/task-engine';
import { useMemo } from 'react';

import { ANSWERED_LABELS, EXIT_LABELS, OBSERVED_LABELS, YES_NO_LABELS } from '../../day/copy';
import { watchesFlowers } from '../../day/flower-watch';
import { alreadyPlantedAnswerOf } from '../../day/hardening-check-in';
import { standingAnswers, type AnswerLog } from '../../model/answer-log';
import type { AnsweredCards } from '../../model/answered-cards';
import type { Answer } from '../../model/job-answer';
import { candidatesById, type Season } from '../../model/season';
import { useAnswerLog } from '../../store/answer-log';

function isObservation(templateId: string | undefined): boolean {
  return templateId !== undefined && (isStageObservation(templateId) || watchesFlowers(templateId));
}

function templateIdIn(
  cards: AnsweredCards,
  byId: ReadonlyMap<string, TaskCandidate>,
): (taskId: string) => string | undefined {
  return (taskId) => cards[taskId]?.template_id ?? byId.get(taskId)?.template_id;
}

function observedIn(
  cards: AnsweredCards,
  byId: ReadonlyMap<string, TaskCandidate>,
): (taskId: string) => boolean {
  const templateIdOf = templateIdIn(cards, byId);
  return (taskId) => isObservation(templateIdOf(taskId));
}

function hardeningLabels(templateId: string, planted: boolean): Readonly<Record<Answer, string>> {
  return planted ? { ...YES_NO_LABELS, done: alreadyPlantedAnswerOf(templateId) } : YES_NO_LABELS;
}

export function useObserved(season: Season): (taskId: string) => boolean {
  const { cards } = useAnswerLog();
  const byId = useMemo(() => candidatesById(season), [season]);
  return observedIn(cards, byId);
}

function alreadyPlantedIn(log: AnswerLog): ReadonlySet<string> {
  return new Set(
    standingAnswers(log)
      .filter((record) => record.answer === 'done' && record.lastOfIt === true)
      .map((record) => record.taskId),
  );
}

function templateLabels(
  templateId: string,
  plantedAlready: boolean,
): Readonly<Record<Answer, string>> | null {
  if (isHardeningCheckIn(templateId)) return hardeningLabels(templateId, plantedAlready);
  if (isStageExit(templateId)) return EXIT_LABELS;
  return isFrostCheck(templateId) ? YES_NO_LABELS : null;
}

export function useAnswerLabels(
  season: Season,
): (taskId: string) => Readonly<Record<Answer, string>> {
  const { cards, shown } = useAnswerLog();
  const byId = useMemo(() => candidatesById(season), [season]);
  const planted = useMemo(() => alreadyPlantedIn(shown ?? []), [shown]);
  const observed = observedIn(cards, byId);
  const templateIdOf = templateIdIn(cards, byId);
  return (taskId) => {
    const templateId = templateIdOf(taskId);
    const asked = templateId === undefined ? null : templateLabels(templateId, planted.has(taskId));
    if (asked !== null) return asked;
    return observed(taskId) ? OBSERVED_LABELS : ANSWERED_LABELS;
  };
}
