import { act, fireEvent, screen } from '@testing-library/react-native';
import { DeviceEventEmitter, StyleSheet } from 'react-native';

/**
 * How a drawn test raises the keyboard and reads what a column gave up for it.
 *
 * `ui/keyboard-clear.tsx` is the one answer to the keyboard in this product and
 * three frames draw their column in it, so what proves the lift is one set of
 * helpers rather than one per frame: the arithmetic under test is React Native's
 * own `_relativeKeyboardHeight` and a second wording of these would be a second
 * account of it.
 *
 * They were the removal screen's own until 12 September 2026, when the lift was
 * lifted out of that screen for the naming screen to spend.
 */

/** A phone's own glass, as a frame for a column to be laid out in. */
export const PHONE_WIDTH = 360;
export const PHONE_HEIGHT = 800;

/** Where the top of the keyboard lands, which is what it covers from. */
export const KEYBOARD_TOP = 540;

/** What the keyboard therefore covers, which is what a column has to give up. */
export const KEYBOARD_COVERS = PHONE_HEIGHT - KEYBOARD_TOP;

/**
 * Lets everything the emitted event set off settle before anything is read.
 *
 * Two turns rather than one, because the lift is state set from a listener and
 * the render that follows it is a turn of its own.
 *
 * @returns Nothing.
 */
async function settle(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

/**
 * Lays a column out, so there is a frame for the keyboard to be measured against.
 *
 * `KeyboardAvoidingView` reads its own frame off a layout and answers nought
 * until it has one, so a column that was never laid out cannot be shown lifting.
 *
 * @param testID - What that column is called on the rendered tree.
 * @param bottomEdge - Where the column's own bottom edge sits in the window, in
 *        dp. The glass for a column that fills it, and short of the glass by
 *        whatever a page around it kept for the phone. It is the only figure the
 *        lift reads, because `_relativeKeyboardHeight` is
 *        `Math.max(frame.y + frame.height - keyboardY, 0)`.
 * @returns Nothing.
 */
export async function layOutTheColumn(testID: string, bottomEdge = PHONE_HEIGHT): Promise<void> {
  await act(async () => {
    void fireEvent(screen.getByTestId(testID), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: PHONE_WIDTH, height: bottomEdge } },
      persist: () => undefined,
    });
    await settle();
  });
}

/**
 * Says the keyboard came up, in the words the phone says it in.
 *
 * `keyboardDidShow` and `keyboardDidHide` are what React Native subscribes to on
 * Android, which is the platform this suite runs on; on iOS it subscribes to
 * `keyboardWillShow` and `keyboardWillHide` and reads the same frame through the
 * same `_relativeKeyboardHeight`, so what differs there is when the lift starts
 * rather than what it comes to.
 *
 * @param name - Which of the two the phone said.
 * @returns Nothing.
 */
export async function theKeyboard(name: 'keyboardDidShow' | 'keyboardDidHide'): Promise<void> {
  await act(async () => {
    DeviceEventEmitter.emit(name, {
      duration: 0,
      easing: 'keyboard',
      endCoordinates: {
        height: KEYBOARD_COVERS,
        screenX: 0,
        screenY: name === 'keyboardDidShow' ? KEYBOARD_TOP : PHONE_HEIGHT,
        width: PHONE_WIDTH,
      },
    });
    await settle();
  });
}

/**
 * What a column is holding clear of the keyboard, in dp.
 *
 * Read off the rendered style rather than off the component, because the lift is
 * composed after whatever style the caller gave the column and the composition
 * is half of what these tests are about.
 *
 * @param testID - What that column is called on the rendered tree.
 * @returns The room given up, which is nought where none has been.
 */
export function whatTheColumnGaveUp(testID: string): number {
  const style = StyleSheet.flatten(screen.getByTestId(testID).props['style']) as {
    readonly paddingBottom?: number;
  };
  return style.paddingBottom ?? 0;
}
