import {
  LEAF_BLADE_PATH,
  LEAF_MIDRIB_PATH,
  LEAF_MIDRIB_STROKE_GLYPH_UNITS,
  leafTransform,
  MARK_COLOURS,
  MASK_HIDES,
  MASK_SHOWS,
  SAFE_CROP_ORIGIN_UNITS,
  SAFE_DIAMETER_UNITS,
} from '@trellis/app-mark';
import { tokens } from '@trellis/design-tokens';
import { View } from 'react-native';
import Svg, { Defs, G, Mask, Path, Rect } from 'react-native-svg';

import { useScheme } from '../theme';

/**
 * The Trellis mark, as the sign-in screen wears it: the leaf alone.
 *
 * `foundations-app-mark.html` is the card, and the captain settled this slot on
 * 2026-08-12: no trellis behind it, on the screen's own canvas. The reasoning is
 * the one the splash already won on. A sign-in screen is drawn on the product's
 * paper, so a trellis behind the leaf would be wallpaper rather than a ground,
 * and the two surfaces then read as one moment rather than as two drawings.
 *
 * It replaced `logo-placeholder.tsx`, which drew a square frame with the icon
 * set's leaf standing on it and said in its own comment that it was temporary.
 *
 * **Nothing here is a third drawing.** The paths, the transform, the crop and
 * the colour are the ones `@trellis/app-mark` publishes, which is the same
 * source `tools/brand` writes `apps/app/assets/brand/splash-mark.svg` from. So
 * this component and that file are one drawing, and a change to the geometry
 * moves both.
 */

/** How a test finds the mark, which draws no words and so has nothing else to hold. */
export const APP_MARK_ID = 'app-mark';

/**
 * How wide and tall the mark is, in dp.
 *
 * `screens-sign-in.html`'s measurement table gives the mark 44 and names the
 * token, which is `icon.size.2xl` and the largest step the icon scale has. The
 * card's own reason for that step is that the mark fills the box it is given
 * rather than sitting in the middle of one, and this drawing does: the leaf's
 * ink fills the safe circle the crop below is cut to, less one unit of margin.
 */
export const APP_MARK_SIZE = tokens.icon.size['2xl'];

/**
 * The window onto the mark's 108 unit box, cropped to the safe circle.
 *
 * The same crop `splash-mark.svg` carries, and for the same reason: the leaf
 * alone is drawn on the circle Android reserves for a splash icon, so a surface
 * that shows the leaf without the trellis shows exactly that square.
 */
const VIEW_BOX = [
  SAFE_CROP_ORIGIN_UNITS,
  SAFE_CROP_ORIGIN_UNITS,
  SAFE_DIAMETER_UNITS,
  SAFE_DIAMETER_UNITS,
]
  .map(String)
  .join(' ');

/**
 * How wide the glyph's own box is. The icon set's, and the box every path above
 * is authored on.
 *
 * Its origin is left unsaid on both the mask and the rectangle below. Each one
 * already starts there: `Rect` defaults to zero and `Mask` defaults to nought
 * per cent, which is zero in either unit. Saying it costs an `x` and a `y`,
 * which `react-native-svg` deprecates on a shape in favour of a transform,
 * and a transform is the wrong instrument for a mask region.
 */
const GLYPH_BOX_UNITS = 24;

/** The identifier of the mask that cuts the midrib out of the blade. */
const MIDRIB_MASK_ID = 'app-mark-midrib';

/**
 * The mark, drawn once for the surface that carries it.
 *
 * The midrib is cut out of the blade rather than drawn over it, which is what
 * the splash does and what lets one drawing be right on either canvas: whatever
 * is behind the leaf shows through the vein instead of a second colour being
 * chosen for it.
 *
 * In the dark palette the whole drawing is dimmed rather than repainted, at
 * `theme.sceneOpacity.dark`, which is the carve-out `foundations-dark-theme.html`
 * makes for a picture and the treatment `splash-mark-dark.svg` already takes.
 * The card measures the dimmed leaf on the dark canvas at 3.69:1, above the 3:1
 * a mark is held to.
 *
 * Hidden from a screen reader on purpose. The title beside it is the word
 * Trellis, so a label here would read the product's name out twice.
 *
 * @returns The mark, at the size `screens-sign-in.html` marks the screen with.
 */
export function AppMark(): React.JSX.Element {
  const scheme = useScheme();
  return (
    // The box rather than the drawing carries the identifier and the two
    // accessibility props, because `react-native-svg` passes neither down to
    // the platform view it draws into.
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={APP_MARK_ID}
    >
      <Svg
        height={APP_MARK_SIZE}
        opacity={tokens.theme.sceneOpacity[scheme]}
        viewBox={VIEW_BOX}
        width={APP_MARK_SIZE}
      >
        <Defs>
          <Mask
            height={GLYPH_BOX_UNITS}
            id={MIDRIB_MASK_ID}
            maskUnits="userSpaceOnUse"
            width={GLYPH_BOX_UNITS}
          >
            <Rect fill={MASK_SHOWS} height={GLYPH_BOX_UNITS} width={GLYPH_BOX_UNITS} />
            <Path
              d={LEAF_MIDRIB_PATH}
              fill="none"
              stroke={MASK_HIDES}
              strokeLinecap="round"
              strokeWidth={LEAF_MIDRIB_STROKE_GLYPH_UNITS}
            />
          </Mask>
        </Defs>
        <G transform={leafTransform()}>
          <Path d={LEAF_BLADE_PATH} fill={MARK_COLOURS.leaf} mask={`url(#${MIDRIB_MASK_ID})`} />
        </G>
      </Svg>
    </View>
  );
}
