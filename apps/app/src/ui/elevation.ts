import { tokens } from '@trellis/design-tokens';
import { Platform, type ViewStyle } from 'react-native';

/**
 * A shadow token, read as the pair it is.
 *
 * The design system states the rule outright: "A shadow token is a pair, not a
 * value. Read the Android half on Android and the iOS half on iOS, and never let
 * a component depend on the shadow being visible." Both halves are in one token
 * because they describe one surface, and they are not interchangeable:
 * `shadowColor`, `shadowRadius` and `shadowOffset` are iOS only, while Android
 * draws its own shadow from the single `elevation` number and ignores the rest.
 *
 * Setting both unconditionally is harmless right up until somebody tunes one of
 * them, because each platform silently drops the other's half and neither
 * platform ever reports the values it threw away.
 *
 * The system's own Android note is worth keeping in view here: a view with
 * `elevation` and no background colour draws no shadow at all, and `overflow:
 * hidden` on an elevated view clips the shadow away on some Android versions.
 * Both look like a design mistake and are not.
 */

/** One of the four steps the system defines: `flat`, `raised`, `sheet` or `moment`. */
export type ElevationToken = keyof typeof tokens.elevation;

/** The two platforms a shadow token has a half for. */
export type ElevationPlatform = 'android' | 'ios';

/**
 * Nothing in this product casts a shadow sideways, so the offset the system
 * states is vertical only and the horizontal half is always nought.
 */
const NO_SIDEWAYS_OFFSET = 0;

/**
 * One half of a shadow token, named rather than inferred from where it runs.
 *
 * Taking the platform as an argument is what lets both halves be proved on
 * whichever platform the test suite happens to run on. `elevation` below is the
 * one place that reads the platform.
 *
 * @param token - Which step of the elevation scale to read.
 * @param os - Which half to return.
 * @returns The style for that half, carrying nothing belonging to the other.
 */
export function elevationOn(token: ElevationToken, os: ElevationPlatform): ViewStyle {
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
 * The half of a shadow token this build needs, ready to spread into a style.
 *
 * @param token - Which step of the elevation scale to read.
 * @returns The style for the platform this build runs on, and an empty style
 *   anywhere else, which is what the system's own sample does.
 */
export function elevation(token: ElevationToken): ViewStyle {
  return Platform.select<ViewStyle>({
    android: elevationOn(token, 'android'),
    ios: elevationOn(token, 'ios'),
    default: {},
  });
}
