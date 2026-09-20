import { z } from 'zod';

const THEME_CHOICE_VALUES = ['system', 'light', 'dark'] as const;

export type ThemeChoice = (typeof THEME_CHOICE_VALUES)[number];

const themeChoiceSchema = z.enum(THEME_CHOICE_VALUES);

const DEFAULT_THEME_CHOICE: ThemeChoice = 'system';

export function themeChoiceFrom(stored: string | null): ThemeChoice {
  const parsed = themeChoiceSchema.safeParse(stored);
  return parsed.success ? parsed.data : DEFAULT_THEME_CHOICE;
}

export function nextThemeChoice(current: ThemeChoice): ThemeChoice {
  const index = THEME_CHOICE_VALUES.indexOf(current);
  return THEME_CHOICE_VALUES[(index + 1) % THEME_CHOICE_VALUES.length] ?? current;
}
