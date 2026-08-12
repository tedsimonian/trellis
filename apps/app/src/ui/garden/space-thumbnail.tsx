import { tokens } from '@trellis/design-tokens';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Rect } from 'react-native-svg';

import type { PlotScene } from '../../garden/plot';
import { useScheme } from '../../theme';

/**
 * The shape of one space, with nothing growing in it.
 *
 * One component for both places the design system draws it: the carousel card
 * under the plot, and the head of a row in the garden index. The whole argument
 * of the garden cards is that a space is a place and a place has a shape, and
 * the index is where that has to survive at scale, so the same drawing serves
 * both rather than the larger surface getting a picture and the longer one
 * getting a name.
 *
 * The containers only, in a single tone, because at this size the difference
 * between timber and terracotta is smaller than a pixel and the difference
 * between one arrangement of beds and another is not. No plants and no ring: a
 * thumbnail is far below the size at which one growth stage can be told from the
 * one before it, so a glyph there would be decoration claiming to be
 * information.
 *
 * The box is a fixed shape and the drawing is fitted inside it, which is what
 * the system draws: its thumbnails are the same box on every row whatever is in
 * them, and the sunken fill behind them is what shows where a wide space or a
 * tall one does not fill it. The alternative, a box the height of whatever the
 * scene happens to be, gives a ragged row and an edge that moves.
 */
export function SpaceThumbnail({
  scene,
  width,
  height,
  style,
}: {
  readonly scene: PlotScene;
  readonly width: number;
  readonly height: number;
  /** The frame around it. Each surface draws its own weight, and its own mark. */
  readonly style: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const scheme = useScheme();
  return (
    <View style={[style, { height, width }]}>
      <Svg
        height="100%"
        opacity={tokens.theme.sceneOpacity[scheme]}
        viewBox={`0 0 ${scene.width} ${scene.height}`}
        width="100%"
      >
        <Rect fill={tokens.color.neutral['paper-200']} height={scene.height} width={scene.width} />
        <G>
          {scene.containers.map((container) => (
            <Rect
              fill={tokens.color.earth.soilDry}
              height={container.height}
              key={container.key}
              rx={tokens.radius.xs}
              transform={`translate(${container.x} ${container.y})`}
              width={container.width}
            />
          ))}
        </G>
      </Svg>
    </View>
  );
}
