import type { Task } from '@trellis/domain';

import { familyOrNone } from './catalogue';
import { FROST_FAMILY, WEATHER_TAGS } from './copy';

export interface WeatherTag {
  readonly word: string;
  readonly frost: boolean;
}

export function weatherTag(task: Task): WeatherTag | null {
  const family = familyOrNone(task.template_id);
  const word = family === null ? undefined : WEATHER_TAGS[family];
  return word === undefined ? null : { word, frost: family === FROST_FAMILY };
}
