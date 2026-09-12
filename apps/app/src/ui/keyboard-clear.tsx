import { KeyboardAvoidingView, type StyleProp, type ViewStyle } from 'react-native';

/**
 * The column a keyboard is answered on, wherever a screen holds a field.
 *
 * **The window does not resize, so something in the tree has to give the room
 * up.** `component-naming.html` and the screens drawing it both recorded that no
 * `KeyboardAvoidingView` was needed "because on Android the window itself
 * resizes", and that premise was measured false on 5 September 2026:
 * `updateEdgeToEdgeFeatureFlag` in React Native 0.86.2 turns edge-to-edge on
 * unconditionally where the device is Android 16 or later, this app targets
 * Android 16, and a window that is edge-to-edge is not resized for the keyboard
 * however `adjustResize` is set. `ReactModalHostView` sets
 * `SOFT_INPUT_ADJUST_RESIZE` on a modal's own dialog window and then enables
 * edge-to-edge on it as well, so a modal is in the same position as the
 * activity rather than a way out of it.
 *
 * **It costs nothing where a window really does resize**, which is what makes
 * it safe on every platform rather than something to gate on one:
 * `_relativeKeyboardHeight` is `Math.max(frame.y + frame.height - keyboardY, 0)`,
 * and a frame that has already been shortened by a resize answers nought. iOS is
 * answered by the same component for the same reason, and what differs there is
 * when the lift starts rather than what it comes to, because React Native
 * subscribes to `keyboardWillShow` there and `keyboardDidShow` on Android.
 *
 * **What it gives up is exactly the overlap and never more.** The lift is the
 * part of this column's own frame the keyboard stands over, so a column that
 * already stops above the keyboard gives up nothing, and the room comes back
 * whole when the keyboard goes.
 *
 * **It was private to the removal screen's typing step until 12 September
 * 2026.** That step is the one surface that answered the keyboard at all, and
 * the naming screen recorded the falsified premise in its own docblock instead,
 * so a gardener naming a bed or a container typed into a field with the control
 * under it behind the keyboard. It is one component rather than a second copy,
 * because two answers to one platform fact are two places for them to disagree.
 *
 * **Where it goes is the whole column and never the field.** It wraps the bar,
 * the body and whatever is pinned under them, because what the keyboard covers
 * on these screens is the pinned foot rather than the field: lifting the column
 * keeps both clear, and lifting the field alone would leave the control behind
 * the keyboard it was drawn to stand over.
 */

/**
 * How a column gives the keyboard its room.
 *
 * `padding` rather than `height` or `position`: the column has a pinned foot,
 * and the honest description of what the keyboard costs it is room under that
 * foot. `height` would shrink the whole column including the question at the top
 * of it, and `position` moves the column off its own frame.
 */
const KEYBOARD_BEHAVIOUR = 'padding' as const;

/**
 * A column that holds itself clear of the keyboard.
 *
 * @param props.children - The column: the bar, the body and whatever is pinned.
 * @param props.style - How the column sits in its parent, such as filling it.
 *        Whatever bottom padding it carries is spent by the lift, which is React
 *        Native's own composition and the reason a caller that owes the phone a
 *        strip pays it outside this rather than on it.
 * @param props.testID - What the column is called on the rendered tree, so a
 *        test can read what it gave up.
 */
export function KeyboardClear({
  children,
  style,
  testID,
}: {
  readonly children: React.ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
}): React.JSX.Element {
  return (
    <KeyboardAvoidingView behavior={KEYBOARD_BEHAVIOUR} style={style} testID={testID}>
      {children}
    </KeyboardAvoidingView>
  );
}
