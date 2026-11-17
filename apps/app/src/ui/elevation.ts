import { tokens } from '@trellis/design-tokens';
import { Platform, type ViewStyle } from 'react-native';

export type ElevationToken = keyof typeof tokens.elevation;

type ElevationPlatform = 'android' | 'ios';

const NO_SIDEWAYS_OFFSET = 0;

// Android draws its shadow from `elevation`; `shadowOffset`, `shadowOpacity` and `shadowRadius` are iOS only. https://reactnative.dev/docs/shadow-props
function elevationOn(token: ElevationToken, os: ElevationPlatform): ViewStyle {
  const step = tokens.elevation[token];
  if (os === 'android') {
    return { elevation: step.elevation };
  }
  return {
    shadowColor: step.color,
    shadowOffset: { height: step.offsetY, width: NO_SIDEWAYS_OFFSET },
    shadowOpacity: step.opacity,
    shadowRadius: step.radius,
  };
}

/**
 * Returns the shadow for an elevation step on this platform. On Android the view also needs a background colour, or it casts no shadow at all, and must not set `overflow: 'hidden'`, which clips the shadow away on some versions.
 */
export function elevation(token: ElevationToken): ViewStyle {
  return Platform.select<ViewStyle>({
    android: elevationOn(token, 'android'),
    ios: elevationOn(token, 'ios'),
    default: {},
  });
}
