import { z } from 'zod';

/**
 * What the gardener said should happen when the sun is on the screen, and where
 * it is kept.
 *
 * `foundations-dark-theme.html` owns the whole of this. The app draws the light
 * palette above a measured illuminance whatever the theme setting says, because
 * a dark surface stops being legible there, and the card argues out loud for
 * letting a gardener refuse that: "a rule nobody can turn off is a product
 * deciding it knows better than the person holding the phone". The same card
 * says plainly that refusing it is allowed to be the wrong answer, because
 * everything behind the rule is a model of a panel rather than a measurement of
 * that gardener's eyes in that gardener's garden.
 *
 * Two answers and no third, which is the whole choice, so one press moves the
 * row from either to the other.
 *
 * This module holds only the parts that are pure, in the same arrangement
 * `theme-choice` keeps: `use-theme` is the storage and `ambient-scheme` is what
 * the answer gates.
 */

/**
 * The two answers, in the order one press moves between them.
 *
 * `switches_to_light` is first because it is what a gardener gets without
 * asking, which is the card's own phrase for it and the way it draws the row.
 */
export const BRIGHT_LIGHT_VALUES = ['switches_to_light', 'keeps_your_theme'] as const;

/** What the gardener said about being overruled. */
export type BrightLightChoice = (typeof BRIGHT_LIGHT_VALUES)[number];

/** What a stored answer has to look like to be believed. */
const brightLightSchema = z.enum(BRIGHT_LIGHT_VALUES);

/**
 * What a gardener who has said nothing gets, which is the rule running.
 *
 * The card draws the row at this answer and states it as the behaviour a
 * gardener already has, so the row exists to turn something off rather than to
 * turn something on.
 */
export const DEFAULT_BRIGHT_LIGHT: BrightLightChoice = 'switches_to_light';

/**
 * A stored answer, or the default where there is nothing to believe.
 *
 * A malformed value is discarded rather than repaired, the same way a malformed
 * theme choice is: it can only come from a hand-edited store or a shape this
 * version no longer speaks.
 *
 * @param stored - Whatever came out of device storage, including null.
 * @returns The answer to draw with.
 */
export function brightLightFrom(stored: string | null): BrightLightChoice {
  const parsed = brightLightSchema.safeParse(stored);
  return parsed.success ? parsed.data : DEFAULT_BRIGHT_LIGHT;
}

/**
 * The other answer, which is what tapping the row selects.
 *
 * Written as a walk around the vocabulary rather than as a comparison of two
 * values, which is what `nextThemeChoice` already does beside it: a third
 * answer, if the design system ever writes one, then joins the walk instead of
 * turning this into a chain.
 *
 * @param current - The answer the row states now.
 * @returns The one after it, wrapping at the end.
 */
export function nextBrightLight(current: BrightLightChoice): BrightLightChoice {
  const index = BRIGHT_LIGHT_VALUES.indexOf(current);
  return BRIGHT_LIGHT_VALUES[(index + 1) % BRIGHT_LIGHT_VALUES.length] ?? current;
}
