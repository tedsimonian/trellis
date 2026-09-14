import { KeyboardAvoidingView, type StyleProp, type ViewStyle } from 'react-native';

// React Native turns edge-to-edge on unconditionally from Android 16, and an edge-to-edge window is
// not resized for the keyboard however `adjustResize` is set.
const KEYBOARD_BEHAVIOUR = 'padding' as const;

// `KeyboardAvoidingView` composes its lift after the style it is given, so whatever bottom padding
// `style` carries is spent by the lift rather than kept.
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
