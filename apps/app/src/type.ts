import { tokens, type TypeToken } from '@trellis/design-tokens';
import { type TextStyle } from 'react-native';

export const DISPLAY_FONT_FAMILY = tokens.type.fontFamily.display.token;

// A text step names no family: the platform's own text face is San Francisco on iOS and Roboto on Android, and naming `System` would pin a choice that belongs to the platform.
// An unregistered family does not fail, it substitutes: iOS finds Georgia and Android its sans, so a display step is only safe once `expo-font` has registered the face.
export function textStyle(step: TypeToken): TextStyle {
  const metrics = tokens.type.scale[step];
  const { size, lineHeight, weight, letterSpacing } = metrics;
  const base: TextStyle = {
    fontSize: size,
    lineHeight,
    fontWeight: weight,
    letterSpacing,
    ...(metrics.family === 'display' ? { fontFamily: DISPLAY_FONT_FAMILY } : {}),
  };
  return 'transform' in metrics ? { ...base, textTransform: metrics.transform } : base;
}
