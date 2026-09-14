import { tokens } from '@trellis/design-tokens';

/**
 * How long a message stands, and what takes it away early.
 *
 * The captain's playtest of 11 September 2026: "For all error messages and toast
 * messages, they should be dismissed automatically after a small duration or
 * when the user swipes on it."
 *
 * Both routes are here and neither reads a clock, a phone or React, for the
 * reason every other decision in this app is pure: what a message does is a rule
 * and where the rule is kept is what lets it be measured rather than watched.
 * `apps/app/src/ui/message.tsx` is the drawing that spends both answers.
 */

/**
 * How fast a sentence on this surface is read, in characters a second.
 *
 * 200 words a minute is the figure published for adult silent reading of screen
 * prose, and an English word averages 5.1 letters, which is 6.1 characters once
 * the space after it is counted. 200 by 6.1 over 60 is 20.3, taken down to 20
 * so the figure a message is held to is never more than a gardener can do.
 *
 * It is a reading rate rather than a glance rate on purpose: a failure states
 * what went wrong and what is still true, and a gardener who reads half of that
 * is worse off than one who read none of it.
 */
const READING_CHARS_PER_SECOND = 20;

/** Milliseconds in the second `READING_CHARS_PER_SECOND` is stated against. */
const MILLISECONDS_PER_SECOND = 1000;

/**
 * The shortest a message may stand, however little it says.
 *
 * Material Design's own short snackbar, which is the published figure for a
 * transient message carrying no action, and it is the one that covers noticing
 * the message at all: a gardener holding a trowel is not watching the screen
 * when it arrives, so the floor is what buys them the look up.
 */
const LINGER_FLOOR_MS = 4000;

/**
 * The longest a message may stand, however much it says.
 *
 * Material Design's own long snackbar, which is the published figure for a
 * transient message that has to be acted on. Past it a message has stopped being
 * transient and is simply sitting on the screen, which is the thing the captain
 * read as a card.
 */
const LINGER_CEILING_MS = 10000;

/** The longest headline a card draws, in characters. */
const TASK_HEADLINE_MAX_CHARS = 48;

/** The longest body a card draws, in characters. */
const CARD_BODY_MAX_CHARS = 140;

/**
 * The longest message this product can raise, which is what the ceiling is sized
 * against rather than a figure chosen beside it.
 *
 * A heading is held to 48 characters and a body to 140, so 188 characters at 20
 * a second is 9.4 seconds and the ceiling is never the thing that cuts a real
 * message short. It is a bound the arithmetic is checked against rather than one
 * the arithmetic reaches.
 */
export const LONGEST_MESSAGE_CHARS = TASK_HEADLINE_MAX_CHARS + CARD_BODY_MAX_CHARS;

/**
 * How far a message travels under a finger before it is let go of.
 *
 * The touch scale's own minimum, which is the smallest thing this product asks
 * anybody to hit, so a message taken away has been pushed at least as far as a
 * control is wide. Below it a swipe cannot be told from a scroll that started on
 * the message, and taking a failure off the screen by accident loses the reason
 * it was raised.
 */
const SWIPE_TRAVEL_MIN = tokens.touch.min;

/**
 * How far a finger travels before the message reads it as a swipe at all.
 *
 * Android's own touch slop, which is the figure the platform uses to tell a tap
 * that wobbled from a drag that started, so it is the same boundary every other
 * scrollable thing on the phone already draws. It is a platform figure rather
 * than a design token deliberately: no card publishes one, and inventing a
 * spacing step for it would be reading a gap as a gesture.
 *
 * Without it a message claims the finger on the first pixel of a press, so the
 * one control a message can carry could never be reached.
 */
const SWIPE_SLOP = 8;

/**
 * How long a message stands before it takes itself away.
 *
 * @param words - Everything a gardener has to read on it, heading and sentence
 *        alike. A message states both and neither is skippable, so both are
 *        counted.
 * @returns The linger, in milliseconds, between the floor and the ceiling.
 *
 * @example
 * ```ts
 * lingerFor('I could not save that', 'Your answer is still here.');
 * // 4000, which is the floor: a short message is held by noticing it rather
 * // than by reading it.
 * ```
 */
export function lingerFor(...words: readonly string[]): number {
  const characters = words.reduce((total, word) => total + word.length, 0);
  const read = (characters / READING_CHARS_PER_SECOND) * MILLISECONDS_PER_SECOND;
  return Math.min(LINGER_CEILING_MS, Math.max(LINGER_FLOOR_MS, Math.round(read)));
}

/**
 * Whether a finger on the message has begun a swipe rather than a press.
 *
 * Across before along, because a message stands in a column a gardener scrolls:
 * a finger travelling down is reading the screen and a finger travelling across
 * is pushing this message, and the message may only take the second.
 *
 * @param across - How far the finger has moved across the message.
 * @param along - How far it has moved up or down the screen.
 * @returns True where the message takes the finger.
 */
export function swipeHasBegun(across: number, along: number): boolean {
  return Math.abs(across) > SWIPE_SLOP && Math.abs(across) > Math.abs(along);
}

/**
 * Whether a finger that has just come off the message took it away.
 *
 * Either direction, because a message is not a row with an action behind it: the
 * swipe says take this away rather than naming a side, and asking a gardener to
 * push a failure one particular way is asking them to learn something the
 * surface never says.
 *
 * @param travel - How far the finger moved across the message, in density
 *        independent pixels. Negative is towards the leading edge.
 * @returns True where the message goes.
 */
export function takenBySwipe(travel: number): boolean {
  return Math.abs(travel) >= SWIPE_TRAVEL_MIN;
}

/**
 * Whether a message takes itself away, or waits to be pushed.
 *
 * **A message carrying its own action stays until it is swiped.** The captain
 * asked for a small duration or a swipe, and where the message holds the one
 * control that would put the failure right, a duration is not one of the two:
 * it would take the retry off the screen while the gardener was reaching for it.
 * Every other message is raised over a surface whose own controls are still
 * there, which is the design system's own rule for when this card carries an
 * action at all, so letting go of it costs nothing.
 *
 * @param carriesAnAction - Whether the message holds a control of its own.
 * @returns True where the message leaves on its own.
 */
export function leavesOnItsOwn(carriesAnAction: boolean): boolean {
  return !carriesAnAction;
}
