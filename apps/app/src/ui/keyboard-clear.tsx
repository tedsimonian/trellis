import { KeyboardAvoidingView, type StyleProp, type ViewStyle } from 'react-native';

// React Native turns edge-to-edge on unconditionally from Android 16, and an edge-to-edge window is
// not resized for the keyboard however `adjustResize` is set.
const KEYBOARD_BEHAVIOUR = 'padding' as const;

/**
 * Lifts its children clear of the keyboard with padding. From Android 16 React Native turns edge-to-edge on, and an edge-to-edge window is not resized for the keyboard whatever `adjustResize` says. The lift is applied after `style`, so any bottom padding `style` carries is spent by the lift rather than kept.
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
