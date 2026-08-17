import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { CONTENT_BLOCK_MAX } from '../layout/width';

/**
 * The one block every surface is drawn in, capped and centred.
 *
 * `screens-at-every-width.html` states it as the first of its four rules: the
 * app bar's title, the column under it and anything pinned to the foot take the
 * same left edge and the same width, so a screen reads as one column rather
 * than as a bar over a column. **Cap the block, never each child**, because
 * capping each child lets a short one and a wide one settle on different edges.
 *
 * The surplus either side is `bg.canvas`, which is the page's own ground, and
 * it holds nothing: never a letterbox in another tone, never a second surface
 * put there because the space was there, and never a phone in a box. Anything
 * put there would be a second thing to read on a product whose whole promise is
 * that there is only one.
 *
 * A control needs no rule of its own. `touch.control` and `touch.primary` set a
 * control's height and nothing has ever set its width, and a control is inside
 * the block, so it is inside the cap.
 *
 * **A sheet passes `inset`.** A sheet's frame is the screen, because it rises
 * from the bottom edge and stops reading as the screen's own drawer if it does
 * not, so the block is the thing inside it that caps. The sheet has already
 * spent its own padding on each side by then, and the block is what the two
 * together must add up to.
 */

const styles = StyleSheet.create({
  block: {
    alignSelf: 'center',
    maxWidth: CONTENT_BLOCK_MAX,
    width: '100%',
  },
});

/**
 * The capped, centred block.
 *
 * @param props.children - Everything the surface draws.
 * @param props.style - How the block sits in its parent, such as filling it.
 * @param props.inset - Horizontal padding the parent has already spent on each
 *        side, in dp, which comes off the cap so that the two add up to the
 *        block. Nought on a screen, and the sheet's own padding inside a sheet.
 */
export function ContentBlock({
  children,
  style,
  inset = 0,
}: {
  readonly children: React.ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  readonly inset?: number;
}): React.JSX.Element {
  const capped =
    inset === 0 ? styles.block : [styles.block, { maxWidth: CONTENT_BLOCK_MAX - inset * 2 }];
  return <View style={[capped, style]}>{children}</View>;
}
