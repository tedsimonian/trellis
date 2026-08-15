import type { Task } from '@trellis/domain';
import { familyOf } from '@trellis/task-engine';

import { FROST_FAMILY, WEATHER_TAGS } from './copy';

/**
 * Which weather closes a job's window, if any.
 *
 * Its own module because three surfaces have to give the same answer and two of
 * them would otherwise import each other: the card's status, the window bar's
 * fill and its closing hatch are three drawings of one fact, and the design
 * system says outright that the three may never disagree.
 *
 * **It is not the same question as `weather_dependent`.** Watering is read off
 * the rain and hardening off is read off the temperature, so the engine marks
 * both, and neither is closed by an event. The design system's cold hue is the
 * two events it names, "closed by a frost" and "closed by a run of hot days",
 * and `component-status-line.html` states that its six statuses are everything
 * the generator can put on a card.
 */

/** The weather that closes a window: the word naming it, and whether it is frost. */
export interface WeatherTag {
  readonly word: string;
  /** True for frost, which decides which of the two glyphs the status carries. */
  readonly frost: boolean;
}

/**
 * The tag naming the weather that closes this window, or null where none does.
 *
 * An icon may replace a word only for back, close and camera, so weather always
 * carries its word, and the glyph is drawn beside that word rather than in place
 * of it. The family is what the engine already decided, and `familyOf` is how
 * anything downstream reads it back off a written task.
 *
 * @param task - The released task.
 * @returns The tag, or null.
 */
export function weatherTag(task: Task): WeatherTag | null {
  const family = familyOf(task.template_id);
  const word = WEATHER_TAGS[family];
  return word === undefined ? null : { word, frost: family === FROST_FAMILY };
}
