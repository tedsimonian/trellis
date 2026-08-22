import { View, type StyleProp, type ViewStyle } from 'react-native';

import type { Need } from '../../garden/attention';
import type { PlotScene } from '../../garden/plot';
import { SceneDrawing } from './plot-scene';

/**
 * The shape of one space, drawn small, with what is growing in it.
 *
 * One component for the three places the design system draws it: the carousel
 * card under the plot, the head of a row in the garden index, and the head of a
 * quiet container's row inside a space. The whole argument of the garden cards
 * is that a space is a place and a place has a shape, and the index is where
 * that has to survive at scale, so the same drawing serves all three rather than
 * the larger surface getting a picture and the longer one getting a name.
 *
 * **It is the same place as the plot, drawn small.** Every thumbnail on
 * `garden-scale.html` and `garden-plot.html` carries the ground the containers
 * stand on, each container in its own material, and plants standing in them; a
 * bed reads as timber and a pot as terracotta at this size because the card
 * draws them that way. The one thing a thumbnail leaves out is the asking ring,
 * which is why it takes no needs: the word on the right of the row already says
 * what the space wants, and a hue this small would be most of what a gardener
 * saw of the picture. It draws no container captions either, and for the same
 * reason: the row it heads is already named, and a stack of container names
 * under a drawing this size would be the whole of the row. That falls out of the
 * split rather than being asserted here, because the captions belong to
 * `PlotSceneView` and this takes the drawing on its own.
 *
 * A glyph here is well under the size its growth stages can be told apart at,
 * and the drawing claims no more than that: it says something is growing, which
 * is a fact about the place and the difference between a planted bed and an
 * empty one. Making that claim is what `SceneSize` is for. A scene handed the
 * whole of a bed and shrunk to 57dp drew a plant five pixels across, which said
 * nothing at all, so a thumbnail's scene stands a couple of plants per container
 * at the container's own size instead. Every caller of this component asks
 * `garden/plot.ts` for a `thumbnail` scene, and one that forgets gets a picture
 * of soil.
 *
 * The box is a fixed shape and the drawing is fitted inside it, which is what
 * the system draws: its thumbnails are the same box on every row whatever is in
 * them, and the sunken fill behind them is what shows where a wide space or a
 * tall one does not fill it. The alternative, a box the height of whatever the
 * scene happens to be, gives a ragged row and an edge that moves.
 */

/** No ring on any thumbnail, so the empty map is built once rather than per row. */
const NO_RINGS: ReadonlyMap<string, Need> = new Map();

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
  return (
    <View style={[style, { height, width }]}>
      <SceneDrawing needs={NO_RINGS} scene={scene} />
    </View>
  );
}
