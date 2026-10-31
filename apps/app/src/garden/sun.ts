import type { GardenSpace } from '@trellis/domain';

import { sunHoursAnswerFor, sunHoursFrom, type SunHoursAnswer } from '../model/answers';
import { questionsFor } from './questions';

import type { Ask } from './ask';
import { THINGS_GROW_AND_FENCES_GO_UP } from './copy';

export function sunScreen(space: GardenSpace): Ask | null {
  const kind = space.containers[0]?.kind;
  if (kind === undefined) return null;
  const question = questionsFor(space.exposure, kind).find((asked) => asked.id === 'sunHours');
  if (question?.answered.kind !== 'choice') return null;
  return {
    title: question.title,
    body: question.body,
    answered: {
      kind: 'list',
      options: question.answered.options,
      standing: sunHoursAnswerFor(space.sun_hours_estimate),
    },
    note: THINGS_GROW_AND_FENCES_GO_UP,
  };
}

export function sunHoursOf(value: string): number | undefined {
  return sunHoursFrom(value as SunHoursAnswer);
}
