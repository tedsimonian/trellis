import { type ColorScheme } from '@trellis/design-tokens';

export function themed<T>(build: (scheme: ColorScheme) => T): Readonly<Record<ColorScheme, T>> {
  return { light: build('light'), dark: build('dark') };
}
