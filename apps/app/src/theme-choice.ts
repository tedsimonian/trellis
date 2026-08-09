import { z } from 'zod';

/**
 * The theme the gardener chose, and where it is kept.
 *
 * Three answers, which is what every theme switcher in the design system draws:
 * follow the phone, or say which palette to use. `component-surfaces.html` puts
 * the row under The app beside the two unit settings, and states it as a value
 * rather than as a switch, because the row exists for the gardener who wants to
 * override the app's own behaviour rather than as a feature to be found.
 *
 * This module holds only the parts that are pure, so they can be tested without
 * a device. `use-theme` is the storage, the sensor and the hook, and
 * `ambient-scheme` is the rule that turns this choice into a palette.
 */

/**
 * The three answers, in the order the row cycles through them.
 *
 * `system` is first because it is the default: the design system's own note on
 * the Expo app says the app follows the operating system through `Appearance`,
 * which is what a person expects before they have chosen anything.
 */
export const THEME_CHOICE_VALUES = ['system', 'light', 'dark'] as const;

/** What the gardener chose. */
export type ThemeChoice = (typeof THEME_CHOICE_VALUES)[number];

/**
 * The storage key, carrying its own version.
 *
 * The same rule as the unit settings: a stored shape that changes gets a new key
 * rather than a migration, because the value is a preference a gardener can
 * restate in one tap.
 */
export const THEME_CHOICE_KEY = 'trellis.theme-choice.v1';

/** What a stored choice has to look like to be believed. */
const themeChoiceSchema = z.enum(THEME_CHOICE_VALUES);

/** What a gardener who has chosen nothing gets. */
export const DEFAULT_THEME_CHOICE: ThemeChoice = 'system';

/**
 * A stored choice, or the default when there is nothing to believe.
 *
 * A malformed value is discarded rather than repaired, the same way a malformed
 * unit setting is: it can only come from a hand-edited store or a shape this
 * version no longer speaks.
 *
 * @param stored - Whatever came out of device storage, including null.
 * @returns The choice to draw with.
 */
export function themeChoiceFrom(stored: string | null): ThemeChoice {
  const parsed = themeChoiceSchema.safeParse(stored);
  return parsed.success ? parsed.data : DEFAULT_THEME_CHOICE;
}

/**
 * The next answer, which is what tapping the theme row selects.
 *
 * @param current - The answer the row states now.
 * @returns The one after it, wrapping at the end.
 */
export function nextThemeChoice(current: ThemeChoice): ThemeChoice {
  const index = THEME_CHOICE_VALUES.indexOf(current);
  return THEME_CHOICE_VALUES[(index + 1) % THEME_CHOICE_VALUES.length] ?? current;
}
