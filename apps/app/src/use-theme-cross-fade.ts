import { tokens, type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';

import { ARRIVING, LEAVING, motionDuration } from './motion';
import { useReducedMotion } from './use-reduced-motion';

/**
 * The 200 ms the palette takes to change, which the design system asks for and
 * the app used to do in one frame.
 *
 * The system states the transition twice. The dark theme card gives it as "a 200
 * ms cross fade, matching `motion.duration.transition`, collapsing to 1 ms under
 * reduce-motion", and `theme.switchDuration` carries the same number as a token.
 * Both are read here: the token for the length, and the motion card's two curves
 * for the shape.
 *
 * **It is a cross fade through the incoming canvas, not two stacked trees.** A
 * literal cross fade wants the outgoing surface and the incoming one on screen
 * together, and in React Native that means drawing the whole app twice for a
 * fifth of a second: two navigators, two sessions, two copies of every screen's
 * state, and every row's `StyleSheet` rebuilt on the copy. So the app is drawn
 * once and the fade happens in front of it. One overlay in the colour the app is
 * moving to covers the old palette over the first half, the palette swaps
 * underneath while that overlay is opaque, and the overlay clears over the
 * second half. Nothing jumps at either end, and the timeline restyles behind a
 * surface nobody can see through, which is the dropped frame the dark theme card
 * warns about.
 *
 * That is also why the palette handed down lags the one the gardener asked for.
 * `scheme` here is what every surface draws in; `useTheme().scheme` is what it is
 * heading towards, and for 100 ms they disagree on purpose.
 */

/**
 * The two halves a cross fade is made of: the outgoing palette leaves, then the
 * incoming one arrives.
 */
const CROSS_FADE_HALVES = 2;

/** How long each half runs, so that the pair together is `theme.switchDuration`. */
const HALF_MS = tokens.theme.switchDuration / CROSS_FADE_HALVES;

/** The overlay covering everything below it, which is the midpoint of the fade. */
const COVERED = 1;

/** The overlay out of the way, which is where it rests. */
const CLEAR = 0;

/** The palette to draw in, and the overlay that carries the change. */
export interface ThemeCrossFade {
  /** The palette every surface draws in, which lags the target across the fade. */
  readonly scheme: ColorScheme;
  /** The overlay's opacity: `CLEAR` at rest, `COVERED` at the midpoint. */
  readonly cover: Animated.Value;
}

/**
 * Carries the palette from the one being drawn to the one that was asked for.
 *
 * @param target - The palette the theme has resolved, which is where the fade is
 *   heading.
 * @returns The palette to draw in now, and the overlay's opacity.
 */
export function useThemeCrossFade(target: ColorScheme): ThemeCrossFade {
  const reduced = useReducedMotion();
  // Held in state with a lazy initialiser rather than in a ref, because the value
  // is read while rendering. It is never replaced: the initialiser runs once and
  // every fade drives the same instance for the life of the app.
  const [cover] = useState(() => new Animated.Value(CLEAR));
  const [drawn, setDrawn] = useState<ColorScheme>(target);
  // Whether the overlay is anywhere other than at rest. Without it, this effect
  // cannot tell "the palettes agree because nothing has happened" from "they
  // agree again because the gardener changed their mind mid-fade", and the second
  // one would leave a half-drawn veil on the screen for good.
  const covered = useRef(false);

  useEffect(() => {
    const leaving = target !== drawn;
    if (!leaving && !covered.current) return;
    covered.current = true;

    const fade = Animated.timing(cover, {
      toValue: leaving ? COVERED : CLEAR,
      // The curve is chosen for the surface the gardener is watching rather than
      // for the overlay doing the work: in the first half the old palette is what
      // leaves, and in the second half the new one is what arrives.
      duration: motionDuration(HALF_MS, reduced),
      easing: leaving ? LEAVING : ARRIVING,
      useNativeDriver: true,
    });
    fade.start(({ finished }) => {
      // A fade that was stopped rather than finished is one the cleanup below
      // took away, which happens when the theme moves again mid-fade. The run
      // that replaces it owns the overlay from here.
      if (!finished) return;
      if (leaving) {
        // The swap happens while the overlay is opaque, so the frame where every
        // row restyles is a frame nobody can see. It also re-runs this effect,
        // which is what starts the second half.
        setDrawn(target);
        return;
      }
      covered.current = false;
    });

    return () => {
      fade.stop();
    };
  }, [cover, drawn, reduced, target]);

  return { scheme: drawn, cover };
}
