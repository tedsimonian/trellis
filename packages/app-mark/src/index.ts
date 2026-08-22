/**
 * The Trellis app mark: one leaf climbing a trellis, and every number it is
 * drawn with.
 *
 * `foundations-app-mark.html` is the card that states it. This package holds the
 * geometry alone, which is what lets the two things that draw the mark share one
 * source rather than two copies of it:
 *
 * - `tools/brand` writes the launcher icon, the three adaptive layers and the
 *   two splash marks from it, at build time, with a rasteriser.
 * - `apps/app/src/ui/app-mark.tsx` draws the leaf on the sign-in screen from it,
 *   on the device, with `react-native-svg`.
 *
 * Nothing here reads a file or touches a raster, so Metro can bundle all of it.
 */
export {
  BOX_UNITS,
  CENTRE_UNITS,
  DARK_SCENE_OPACITY,
  LAUNCHER_ICON_DP,
  LEAF_BLADE_PATH,
  LEAF_MIDRIB_PATH,
  LEAF_MIDRIB_STROKE_GLYPH_UNITS,
  LEAF_TILT_DEGREES,
  MARK_COLOURS,
  MASK_HIDES,
  MASK_SHOWS,
  RESERVED_MARGIN_UNITS,
  SAFE_CROP_ORIGIN_UNITS,
  SAFE_DIAMETER_UNITS,
  SAFE_MARGIN_UNITS,
  SAFE_RADIUS_UNITS,
  TRELLIS_PITCH_UNITS,
  TRELLIS_STROKE_UNITS,
  UNIT_IN_DP,
  VIEWPORT_UNITS,
  bladeRadius,
  inkRadius,
  leafScale,
  leafTransform,
  placedBladePoints,
  round,
} from './geometry.js';
export type { Point } from './geometry.js';
