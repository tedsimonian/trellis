import type { Task } from '@trellis/domain';
import { familyOf } from '@trellis/task-engine';

import { FROST_FAMILY, WEATHER_TAGS } from './copy';

export interface WeatherTag {
  readonly word: string;
  readonly frost: boolean;
}

export function weatherTag(task: Task): WeatherTag | null {
  const family = familyOf(task.template_id);
  const word = WEATHER_TAGS[family];
  return word === undefined ? null : { word, frost: family === FROST_FAMILY };
}
