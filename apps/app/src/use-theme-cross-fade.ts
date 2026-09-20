import { type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';

import { ARRIVING, LEAVING, motionDuration } from './ui/motion';
import { useReducedMotion } from './ui/use-reduced-motion';

const CROSS_FADE_HALVES = 2;

const SWITCH_DURATION_MS = 200;

const HALF_MS = SWITCH_DURATION_MS / CROSS_FADE_HALVES;

const COVERED = 1;

const CLEAR = 0;

export interface ThemeCrossFade {
  readonly scheme: ColorScheme;
  readonly cover: Animated.Value;
}

export function useThemeCrossFade(target: ColorScheme): ThemeCrossFade {
  const reduced = useReducedMotion();
  const [cover] = useState(() => new Animated.Value(CLEAR));
  const [drawn, setDrawn] = useState<ColorScheme>(target);
  const covered = useRef(false);

  useEffect(() => {
    const leaving = target !== drawn;
    if (!leaving && !covered.current) return;
    covered.current = true;

    const fade = Animated.timing(cover, {
      toValue: leaving ? COVERED : CLEAR,
      duration: motionDuration(HALF_MS, reduced),
      easing: leaving ? LEAVING : ARRIVING,
      useNativeDriver: true,
    });
    fade.start(({ finished }) => {
      if (!finished) return;
      if (leaving) {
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
