import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * The one block every surface is drawn in, filling the width it is given.
 *
 * `foundations-screen-size.html` states it in one line: **a container fills the
 * width it is given.** So the app bar's title, the column under it and anything
 * pinned to the foot take the same left edge and the same width, a screen reads
 * as one column rather than as a bar over a column, and a wide screen is used
 * rather than framed. There is no surplus beside the block and therefore no
 * bare canvas: whatever is left over after the gutters is the block.
 *
 * It carried a `maxWidth` of 412 until 17 August 2026, which on the captain's
 * own 707dp panel drew 372dp of content and left 127.5dp of bare canvas down
 * each side. The captain reversed that, and the cap now lives on the paragraph
 * instead. See `ui/prose.ts`.
 *
 * **The one width rule left here is the floor.** A container never draws
 * narrower than `layout.containerMin`, because the widest status kicker the
 * product can write has nothing to give: it is one line and a card that wrapped
 * it would push the job's own name down. Below a region of `gutter` plus 300
 * plus `gutter` the block holds at 300 and stands past the gutters, which
 * narrows them toward nothing. That is the right thing to give up, because a
 * gutter holds nothing and a container holds the product.
 *
 * A control needs no rule of its own. `touch.control` and `touch.primary` set a
 * control's height and nothing has ever set its width, and a control is inside
 * the block, so it fills with it.
 */

/**
 * The floor on a block whose children spend the screen gutter, in dp.
 *
 * Derived rather than declared, so the container floor and the gutter the
 * screens actually draw can never disagree.
 */
const BLOCK_MIN = tokens.layout.containerMin + tokens.layout.screenGutter * 2;

const styles = StyleSheet.create({
  block: {
    alignSelf: 'center',
    minWidth: BLOCK_MIN,
    width: '100%',
  },
});

/**
 * The filling block.
 *
 * @param props.children - Everything the surface draws.
 * @param props.style - How the block sits in its parent, such as filling it.
 * @param props.gutter - What the block's own children spend on each side, in
 *        dp, which is what the floor is measured inside. The screen gutter on a
 *        screen, and nought inside a sheet, which has already spent its own
 *        padding before the block.
 */
export function ContentBlock({
  children,
  style,
  gutter = tokens.layout.screenGutter,
}: {
  readonly children: React.ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  readonly gutter?: number;
}): React.JSX.Element {
  const floored =
    gutter === tokens.layout.screenGutter
      ? styles.block
      : [styles.block, { minWidth: tokens.layout.containerMin + gutter * 2 }];
  return <View style={[floored, style]}>{children}</View>;
}
