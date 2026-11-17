import { tokens, type TypeToken } from '@trellis/design-tokens';
import { type TextStyle } from 'react-native';

export const DISPLAY_FONT_FAMILY = tokens.type.fontFamily.display.token;

/**
 * Builds the text style for a type step. Only a display step names a family. The others leave the face to the platform, San Francisco on iOS and Roboto on Android, because naming `System` would pin a choice that belongs to the platform. A display step is only safe once `expo-font` has registered the face, because an unregistered family is substituted rather than refused.
 */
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
