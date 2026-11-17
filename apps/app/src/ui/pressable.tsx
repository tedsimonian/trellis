import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import {
  Pressable as PlatformPressable,
  StyleSheet,
  type BlurEvent,
  type FocusEvent,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useThemed } from './theme';

// Android enters touch mode on every tap and leaves it on the first key or D-pad press, and React
// Native sets `focusable` without `focusableInTouchMode`, so `onFocus` fires for keyboard and D-pad
// navigation and not for a tap.
// In React Native 0.86 a view emits `onFocus` on iOS only behind the `enableImperativeFocus` feature
// flag, which is off by default.
const HALO_FLAT = { blurRadius: 0, offsetX: 0, offsetY: 0 } as const;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // React Native draws an outset `boxShadow` only on Android 9 and above; below that the halo is
    // dropped and the ring alone draws.
    focused: {
      boxShadow: [
        {
          ...HALO_FLAT,
          color: color('focus.halo', scheme),
          spreadDistance: tokens.focus.haloWidth,
        },
      ],
      outlineColor: color('focus.ring', scheme),
      outlineOffset: tokens.focus.ringOffset,
      outlineStyle: 'solid',
      outlineWidth: tokens.focus.ringWidth,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Adds the focus ring to a caller's style and keeps a plain style plain, because handing React Native a `style` function makes it re-render the control on every press.
 */
function withRing(
  style: PressableProps['style'],
  ring: StyleProp<ViewStyle>,
): PressableProps['style'] {
  return typeof style === 'function'
    ? (state: PressableStateCallbackType): StyleProp<ViewStyle> => [style(state), ring]
    : [style, ring];
}

/**
 * Wraps the platform `Pressable` with a focus ring that draws while the control has focus. Android sends `onFocus` for keyboard and D-pad navigation and never for a tap, so the ring marks only the first two. In React Native 0.86 iOS sends `onFocus` only behind the `enableImperativeFocus` flag, which is off by default. Below Android 9 the outset halo is not drawn and the ring draws alone.
 */
export function Pressable({ onBlur, onFocus, style, ...rest }: PressableProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [focused, setFocused] = useState(false);
  const ring = focused ? styles.focused : null;

  return (
    <PlatformPressable
      {...rest}
      onBlur={(event: BlurEvent) => {
        setFocused(false);
        onBlur?.(event);
      }}
      onFocus={(event: FocusEvent) => {
        setFocused(true);
        onFocus?.(event);
      }}
      style={withRing(style, ring)}
    />
  );
}
