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

import { useThemed } from '../theme';

/**
 * Every control in this app, so that every control carries a focus ring.
 *
 * `component-controls.html` gives focus a section of its own and says why:
 * Android supports hardware keyboards and switch access, and a gardener with one
 * muddy hand may well be using voice control. A control with no focus treatment
 * is unusable by all three, and until this file existed no control in this app
 * had one.
 *
 * It is a component rather than a hook because a hook has to be remembered. This
 * is the only `Pressable` app source may import: `eslint.config.mjs` refuses the
 * one from React Native everywhere under `apps/app/src` except here, so a new
 * control gets the ring by writing the same import every other control already
 * writes, and a control cannot be drawn without one.
 *
 * ## When the ring shows, which is the whole difficulty
 *
 * The web rule is `:focus-visible`: the ring shows when focus arrived from a
 * keyboard or an assistive technology and stays away when it arrived from a
 * tap. React Native has no such selector, and getting it wrong either way is
 * worse than drawing nothing, because a ring on every tap is noise and a ring
 * that never appears leaves the switch user where they started.
 *
 * **Android already answers it, and the answer is touch mode.** A view that is
 * `focusable` but not `focusableInTouchMode` cannot take input focus while the
 * device is in touch mode, and Android enters touch mode on every tap and leaves
 * it on the first key or D-pad press. React Native sets `focusable` on a
 * `Pressable` and never sets `focusableInTouchMode`, so `onFocus` fires for
 * keyboard and D-pad navigation and does not fire for a tap. That is
 * `:focus-visible`, decided by the platform rather than guessed at here, which
 * is why nothing in this file tries to classify the input itself.
 *
 * **iOS does not deliver the event at all.** In React Native 0.86 a view can
 * only become first responder, and therefore only emit `onFocus`, behind the
 * `enableImperativeFocus` feature flag, which is off by default. iOS Full
 * Keyboard Access drives its own focus engine over the same `focusable` prop and
 * draws its own system indicator, so the platform is already marking focus there
 * and this ring is simply never asked to draw. iOS is deferred per plan section
 * 2.5 either way.
 *
 * ## What the ring is
 *
 * The system draws it as `outline: 3px solid var(--focus-ring); outline-offset:
 * 2px; box-shadow: 0 0 0 2px var(--focus-halo)`. Read outward from the edge of
 * the control that is a 2dp halo, then a 3dp ink ring: the halo is what keeps
 * the ring visible against the ink-filled primary, and the ring is what keeps it
 * visible against the canvas and against a card.
 *
 * React Native 0.86 expresses both directly, so this is the declaration
 * translated rather than approximated: `outlineWidth`, `outlineOffset` and
 * `outlineColor` are the outline, and a spread-only `boxShadow` is the halo.
 * Both follow the control's own corner radius, as CSS does. The one thing that
 * does not carry over is that React Native draws an outset `boxShadow` only on
 * Android 9 and above; below that the halo is dropped and the ring alone draws.
 */

/**
 * How far the ring stands off the control it marks, in dp.
 *
 * `outline-offset: 2px` on the controls card. Two is not a step of the spacing
 * scale, whose smallest is 4, so it is taken as the card draws it rather than
 * rounded onto a step the system did not use.
 */
export const FOCUS_RING_OFFSET = 2;

/**
 * How wide the halo between the control and the ring is, in dp.
 *
 * `box-shadow: 0 0 0 2px var(--focus-halo)` on the same card: no offset and no
 * blur, so the spread alone fills the 2dp the offset opened up. It has no token
 * either, and it is the same figure as the offset because the halo's job is to
 * fill that gap exactly.
 */
export const FOCUS_HALO_WIDTH = 2;

/** The shadow this ring draws sits flat against the control, with no blur. */
const HALO_FLAT = { blurRadius: 0, offsetX: 0, offsetY: 0 } as const;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    focused: {
      boxShadow: [
        { ...HALO_FLAT, color: color('focus.halo', scheme), spreadDistance: FOCUS_HALO_WIDTH },
      ],
      outlineColor: color('focus.ring', scheme),
      outlineOffset: FOCUS_RING_OFFSET,
      outlineStyle: 'solid',
      // Three dp, which is the one line weight in this system that is neither a
      // hairline nor the meaningful 2dp rule, and the width the card draws.
      outlineWidth: tokens.border.strong,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * A control, with the design system's focus ring on it.
 *
 * Every prop is React Native's own and behaves as it does there, including a
 * `style` given as a function of the pressed state, which is how the system says
 * a pressed control is drawn. `onFocus` and `onBlur` are still called if a
 * caller passes them; the ring is added underneath rather than instead.
 *
 * @param props - Everything React Native's `Pressable` takes.
 * @returns The control, drawing its ring whenever the platform says it has focus.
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
      // A caller that passed a plain style keeps a plain style, because handing
      // React Native a function is what makes it re-render the control on every
      // press so it can call it again.
      style={
        typeof style === 'function'
          ? (state: PressableStateCallbackType): StyleProp<ViewStyle> => [style(state), ring]
          : [style, ring]
      }
    />
  );
}
