import type { ColorRole } from '@trellis/design-tokens';
import { taskWindowState, type Task } from '@trellis/domain';
import { familyOf } from '@trellis/task-engine';

import { weekdayName } from './calendar';
import { isConfirmation } from './confirmation';
import { FROST_FAMILY, NOTHING_WRITTEN_DOWN, WEATHER_TAGS, deadlineKicker } from './copy';
import { daysLeft, lastUsableDate, overdueSentence, spentShare } from './window';

/**
 * A task card, as decisions rather than as drawing.
 *
 * The design system's rule for this component is that kind and urgency are the
 * same axis, so there is no urgency badge anywhere in the product: the status
 * ladder is ordered by the kind of pressure a job is under, and that already
 * says how much it matters. This module is that mapping, and the card component
 * reads it rather than working it out again.
 *
 * Size is not part of that mapping. Every card on the day is set at one step,
 * which is why nothing here decides a headline's size; see `ui/task-card`.
 */

/** The status hues, as the design system names them. */
export type StatusRole = 'late' | 'cold' | 'due' | 'growth' | 'rest';

/**
 * The colour role each status hue fills a shape with.
 *
 * A role name rather than a colour, which is why it sits on this side of the
 * split: it is the same mapping wherever a status is drawn, and the two places
 * that draw one, the task card's rule and the season sheet's mark, must never
 * disagree about which hue a status is.
 */
export const STATUS_BASE_ROLE: Readonly<Record<StatusRole, ColorRole>> = {
  late: 'status.late.base',
  cold: 'status.cold.base',
  due: 'status.due.base',
  growth: 'status.growth.base',
  rest: 'status.rest.base',
};

/** The colour role each status hue writes its own words in. */
export const STATUS_INK_ROLE: Readonly<Record<StatusRole, ColorRole>> = {
  late: 'status.late.ink',
  cold: 'status.cold.ink',
  due: 'status.due.ink',
  growth: 'status.growth.ink',
  rest: 'status.rest.ink',
};

/**
 * The share of a window that has to be spent before a routine job's rule turns
 * ochre. The same threshold the window bar's fill uses, because they are the
 * same statement drawn twice.
 */
const CLOSING_FROM_SPENT_SHARE = 0.75;

/**
 * Which hue the card's status rule carries.
 *
 * Straight from the task card: rust is late, blue is weather you cannot argue
 * with, ochre is a window closing, green is routine, slate is a deliberate hold.
 * Frost and heat are both weather nobody argues with, so both take the blue.
 *
 * @param task - The released task.
 * @param at - The instant the day is being drawn at.
 * @returns The status role, which is a colour role prefix in the token set.
 */
export function statusRole(task: Task, at: Date): StatusRole {
  // A question is not work and carries no pressure, so it takes the quietest hue
  // in the set rather than turning rust the moment its own window runs on.
  // `voice-confirmation.html` draws it with no status class at all and a dashed
  // rule in `border.strong`, which is the card saying the same thing: this is a
  // gap in the record and not a job going wrong.
  if (isConfirmation(task)) return 'rest';
  if (taskWindowState(task, at) === 'overdue') return 'late';
  if (task.weather_dependent) return 'cold';
  return spentShare(task, at) >= CLOSING_FROM_SPENT_SHARE ? 'due' : 'growth';
}

/**
 * The glyph a status kicker carries, or none where the icon set draws none.
 *
 * Four of them, and every one is a pairing the design system already draws: an
 * alert beside a job that is late, the flake beside a frost, a leaf beside work
 * that is simply growing, and the question mark beside a gap in the record.
 * Heat is the fourth weather the engine generates and the set names no glyph for
 * it, so a heat kicker carries its words alone. That is allowed and a fifth
 * glyph is not: an icon may replace a word only for back, close and camera, so a
 * word without a glyph is a complete statement and a glyph nobody drew is an
 * invention.
 */
export type StatusMark = 'alert' | 'frost' | 'leaf' | 'question' | null;

/** The kicker over a card on the day: when the job runs out, and in which ink. */
export interface StatusKicker {
  /** The phrase, at the kicker step and in capitals. */
  readonly phrase: string;
  /** The glyph before it, or null where the set draws none for this weather. */
  readonly mark: StatusMark;
  /** Which status hue writes it, which is the hue the card's own rule carries. */
  readonly role: StatusRole;
}

/**
 * The line above the headline on the day, which says when the job runs out.
 *
 * The one thing the card cannot say any other way. Its rule carries the hue and
 * its window bar carries the slack, but neither names the day, and a gardener
 * looking at one job at a time is deciding whether this is the morning for it.
 *
 * The phrase is the deadline in words and never a second opinion about it: it
 * is built from the same `daysLeft` the bar draws its track from, so the kicker
 * and the bar cannot disagree. A late job has no bar at all, and there the
 * kicker carries the sentence the bar would have carried.
 *
 * @param task - The released task.
 * @param at - The instant the day is being drawn at.
 * @returns The kicker, ready to draw.
 */
export function statusKicker(task: Task, at: Date): StatusKicker {
  const role = statusRole(task, at);
  // The design system's own confirmation kicker states what the record holds and
  // that nobody has confirmed it: "12 mm forecast, not confirmed". A missed job
  // has no figure behind it at all, so what the record holds is nothing.
  if (isConfirmation(task)) return { phrase: NOTHING_WRITTEN_DOWN, mark: 'question', role };
  if (role === 'late') {
    return { phrase: overdueSentence(task, at), mark: 'alert', role };
  }
  const tag = weatherTag(task);
  const forced = task.weather_dependent;
  return {
    phrase: deadlineKicker(daysLeft(task, at), weekdayName(lastUsableDate(task)), forced),
    mark: forced ? (tag?.frost === true ? 'frost' : null) : 'leaf',
    role,
  };
}

/** The weather that closes a window: the word naming it, and whether it is frost. */
export interface WeatherTag {
  readonly word: string;
  /** True for frost, which is the one weather family the icon set draws a glyph for. */
  readonly frost: boolean;
}

/**
 * The tag naming the weather that closes this window, or null where none does.
 *
 * An icon may replace a word only for back, close and camera, so weather always
 * carries its word, and the frost glyph is drawn beside that word rather than in
 * place of it. The family is what the engine already decided, and `familyOf` is
 * how anything downstream reads it back off a written task.
 *
 * @param task - The released task.
 * @returns The tag, or null.
 */
export function weatherTag(task: Task): WeatherTag | null {
  const family = familyOf(task.template_id);
  const word = WEATHER_TAGS[family];
  return word === undefined ? null : { word, frost: family === FROST_FAMILY };
}
