import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ViewStyle } from 'react-native';

export function cardSurface(scheme: ColorScheme): ViewStyle {
  return {
    backgroundColor: color('bg.raised', scheme),
    borderColor: color('border.hairline', scheme),
    borderRadius: tokens.radius.md,
    borderWidth: tokens.border.hairline,
    gap: tokens.space['2xs'],
    paddingBottom: tokens.space.md,
    paddingHorizontal: tokens.space.md,
    paddingTop: tokens.space.sm,
  };
}

export function pressedCardSurface(scheme: ColorScheme): ViewStyle {
  return { backgroundColor: color('bg.sunken', scheme) };
}
