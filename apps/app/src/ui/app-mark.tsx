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
  SCENE_OPACITY,
} from '@trellis/app-mark';
import { tokens } from '@trellis/design-tokens';
import { View } from 'react-native';
import Svg, { Defs, G, Mask, Path, Rect } from 'react-native-svg';

import { useScheme } from './theme';

const APP_MARK_ID = 'app-mark';

const APP_MARK_SIZE = tokens.icon.size['2xl'];

const VIEW_BOX = [
  SAFE_CROP_ORIGIN_UNITS,
  SAFE_CROP_ORIGIN_UNITS,
  SAFE_DIAMETER_UNITS,
  SAFE_DIAMETER_UNITS,
]
  .map(String)
  .join(' ');

// `react-native-svg` deprecates `x` and `y` on a shape in favour of a transform, and both the mask and the rect already default to the origin.
const GLYPH_BOX_UNITS = 24;

const MIDRIB_MASK_ID = 'app-mark-midrib';

/**
 * Draws the app mark inside a plain `View`, because `react-native-svg` passes neither a testID nor the accessibility props down to the view it draws into.
 */
export function AppMark(): React.JSX.Element {
  const scheme = useScheme();
  return (
    // `react-native-svg` passes neither a testID nor the accessibility props down to the platform view it draws into.
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={APP_MARK_ID}
    >
      <Svg
        height={APP_MARK_SIZE}
        opacity={SCENE_OPACITY[scheme]}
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
