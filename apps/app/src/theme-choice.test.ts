import { describe, expect, it } from 'vitest';

import {
  nextThemeChoice,
  themeChoiceFrom,
  DEFAULT_THEME_CHOICE,
  THEME_CHOICE_VALUES,
} from './theme-choice';

describe('themeChoiceFrom', () => {
  it('follows the phone when nothing has been chosen', () => {
    expect(themeChoiceFrom(null)).toBe('system');
    expect(DEFAULT_THEME_CHOICE).toBe('system');
  });

  it('believes a stored choice', () => {
    expect(themeChoiceFrom('dark')).toBe('dark');
    expect(themeChoiceFrom('light')).toBe('light');
    expect(themeChoiceFrom('system')).toBe('system');
  });

  it('discards anything it does not recognise rather than repairing it', () => {
    expect(themeChoiceFrom('sepia')).toBe(DEFAULT_THEME_CHOICE);
    expect(themeChoiceFrom('')).toBe(DEFAULT_THEME_CHOICE);
    expect(themeChoiceFrom('{"choice":"dark"}')).toBe(DEFAULT_THEME_CHOICE);
  });
});

describe('nextThemeChoice', () => {
  it('offers every answer and comes back to where it started', () => {
    let choice = DEFAULT_THEME_CHOICE;
    const visited = THEME_CHOICE_VALUES.map(() => {
      choice = nextThemeChoice(choice);
      return choice;
    });
    expect(new Set(visited)).toStrictEqual(new Set(THEME_CHOICE_VALUES));
    expect(choice).toBe(DEFAULT_THEME_CHOICE);
  });

  it('offers a palette first to a gardener who is following the phone', () => {
    expect(nextThemeChoice('system')).toBe('light');
    expect(nextThemeChoice('light')).toBe('dark');
    expect(nextThemeChoice('dark')).toBe('system');
  });
});
