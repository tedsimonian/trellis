import { describe, expect, it } from 'vitest';

import { settingValueLabel } from './settings';
import { THEME_CHOICE_VALUES } from './theme-choice';

describe('settingValueLabel', () => {
  it('states each unit value as the You screen writes it', () => {
    expect(settingValueLabel('metric')).toBe('Metric');
    expect(settingValueLabel('imperial')).toBe('Imperial');
    expect(settingValueLabel('celsius')).toBe('Celsius');
    expect(settingValueLabel('fahrenheit')).toBe('Fahrenheit');
  });

  it('states each theme value as the design system draws it', () => {
    expect(THEME_CHOICE_VALUES.map(settingValueLabel)).toStrictEqual(['System', 'Light', 'Dark']);
  });
});
