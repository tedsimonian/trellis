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

/**
 * The six statuses a released job can be under, and the whole of what a status
 * line says.
 *
 * `component-status-line.html` states them as the six things the generator can
 * put on a card, and it states the rule they exist to keep: the glyph names the
 * status, never the subject. So the status is decided once, here, and the hue,
 * the glyph and the words all read it. A status is drawn three times on one
 * card, in its rule, its kicker and its window bar, and the three may never
 * disagree.
 *
 * Frost and heat are two statuses on one hue, because both are weather nobody
 * can argue with and they are two different events. That is the pair the glyph
 * carries, which is why the two cannot be folded into one value here.
 */
export type CardStatus = 'late' | 'frost' | 'heat' | 'closing' | 'routine' | 'unconfirmed';

/** The status hues, as the design system names them. */
export type StatusRole = 'late' | 'cold' | 'due' | 'growth' | 'rest';

/**
 * Which hue each status carries.
 *
 * Five hues for six statuses, because frost and heat share the blue. The card
 * is explicit that splitting them into a hue of their own would be adding a
 * sixth colour to say something the palette already says.
 */
const STATUS_HUE: Readonly<Record<CardStatus, StatusRole>> = {
  late: 'late',
  frost: 'cold',
  heat: 'cold',
  closing: 'due',
  routine: 'growth',
  unconfirmed: 'rest',
};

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
 * Which of the two weather statuses a job carries, or none where no weather
 * closes its window.
 *
 * The weather statuses are the two families the design system names, frost and
 * heat, and not every job the engine marks `weather_dependent`. Watering and
 * hardening off are read off the forecast as well, but neither is closed by an
 * event: the card's own words for the cold hue are "closed by a frost" and
 * "closed by a run of hot days", and it states outright that the six below are
 * everything the generator can put on a card. A watering job is therefore one
 * of the other four, and reading `weather_dependent` here drew it blue with no
 * glyph the set had for it.
 *
 * @param task - The released task.
 * @returns The status, or null where the window is closed by something else.
 */
function weatherStatus(task: Task): CardStatus | null {
  const tag = weatherTag(task);
  if (tag === null) return null;
  return tag.frost ? 'frost' : 'heat';
}

/**
 * Which status a card is under.
 *
 * One decision, in the order the design system's own table reads: a gap in the
 * record first, because a question is not work at all; then a closed window,
 * because nothing else about a late job matters; then the weather, which is the
 * one thing a gardener cannot argue with; then how much of the window is spent.
 *
 * @param task - The released task.
 * @param at - The instant the day is being drawn at.
 * @returns The status, which the hue, the glyph and the words are all read from.
 */
export function cardStatus(task: Task, at: Date): CardStatus {
  // A question is not work and carries no pressure, so it takes the quietest hue
  // in the set rather than turning rust the moment its own window runs on.
  // `voice-confirmation.html` draws it with no status class at all and a dashed
  // rule in `border.strong`, which is the card saying the same thing: this is a
  // gap in the record and not a job going wrong.
  if (isConfirmation(task)) return 'unconfirmed';
  if (taskWindowState(task, at) === 'overdue') return 'late';
  const weather = weatherStatus(task);
  if (weather !== null) return weather;
  return spentShare(task, at) >= CLOSING_FROM_SPENT_SHARE ? 'closing' : 'routine';
}

/**
 * Which hue the card's status rule carries.
 *
 * Straight from the task card: rust is late, blue is weather you cannot argue
 * with, ochre is a window closing, green is routine, slate is a deliberate hold.
 * Frost and heat are both weather nobody argues with, so both take the blue.
 *
 * It is the status looked up rather than a second ladder, because the hue and
 * the glyph reading two different rules is exactly how a card ends up saying
 * two things about itself.
 *
 * @param task - The released task.
 * @param at - The instant the day is being drawn at.
 * @returns The status role, which is a colour role prefix in the token set.
 */
export function statusRole(task: Task, at: Date): StatusRole {
  return STATUS_HUE[cardStatus(task, at)];
}

/**
 * The glyph a status kicker carries. One per status, and never none.
 *
 * `component-status-line.html` assigned the set on 16 August 2026 and it is the
 * rule rather than the list that matters: one status, one glyph, and no second
 * opinion. Two cards in the same state must not carry two different shapes, and
 * one shape must not stand for two states.
 *
 * Nothing here names what the sentence is about. The moment a glyph names the
 * subject, a drop on a watering job or a seed on a sowing one, the same place on
 * the card is answering two questions and the set stops being readable at a
 * glance. The subject is the headline's job.
 */
export type StatusMark = 'alert' | 'frost' | 'heat' | 'clock' | 'leaf' | 'question';

/**
 * Which glyph each status draws, straight off the card's own table.
 *
 * The heat flame is the one shape that was new on that card, and it exists
 * because frost and heat share the blue: a heat line drawn with a snowflake, or
 * drawn with no mark at all, is the failure it was drawn to prevent.
 */
const STATUS_MARK: Readonly<Record<CardStatus, StatusMark>> = {
  late: 'alert',
  frost: 'frost',
  heat: 'heat',
  closing: 'clock',
  routine: 'leaf',
  unconfirmed: 'question',
};

/** The kicker over a card on the day: when the job runs out, and in which ink. */
export interface StatusKicker {
  /** The phrase, at the kicker step and in capitals. */
  readonly phrase: string;
  /** The glyph before it, which names the status and never the subject. */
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
  const status = cardStatus(task, at);
  const mark = STATUS_MARK[status];
  const role = STATUS_HUE[status];
  // The design system's own confirmation kicker states what the record holds and
  // that nobody has confirmed it: "12 mm forecast, not confirmed". A missed job
  // has no figure behind it at all, so what the record holds is nothing.
  if (status === 'unconfirmed') return { phrase: NOTHING_WRITTEN_DOWN, mark, role };
  if (status === 'late') return { phrase: overdueSentence(task, at), mark, role };
  const tag = weatherTag(task);
  return {
    phrase: deadlineKicker(
      daysLeft(task, at),
      weekdayName(lastUsableDate(task)),
      tag === null ? null : tag.word,
    ),
    mark,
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
