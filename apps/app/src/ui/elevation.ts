import { tokens } from '@trellis/design-tokens';
import { Platform, type ViewStyle } from 'react-native';

export type ElevationToken = keyof typeof tokens.elevation;

type ElevationPlatform = 'android' | 'ios';

const NO_SIDEWAYS_OFFSET = 0;

// `shadowColor`, `shadowOffset`, `shadowOpacity` and `shadowRadius` are iOS only; Android draws its shadow from `elevation` alone and silently ignores the rest.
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

// On Android a view with `elevation` and no background colour casts no shadow at all, and `overflow: 'hidden'` clips an elevated view's shadow away on some versions.
export function elevation(token: ElevationToken): ViewStyle {
  return Platform.select<ViewStyle>({
    android: elevationOn(token, 'android'),
    ios: elevationOn(token, 'ios'),
    default: {},
  });
}
