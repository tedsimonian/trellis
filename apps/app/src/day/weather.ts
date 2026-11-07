import type { Task } from '@trellis/domain';
import { familyOf, templateIdOf } from '@trellis/task-engine';

import { FROST_FAMILY, WEATHER_TAGS } from './copy';

export interface WeatherTag {
  readonly word: string;
  readonly frost: boolean;
}

export function weatherTag(task: Task): WeatherTag | null {
  const family = familyOf(templateIdOf(task));
  const word = WEATHER_TAGS[family];
  return word === undefined ? null : { word, frost: family === FROST_FAMILY };
}
