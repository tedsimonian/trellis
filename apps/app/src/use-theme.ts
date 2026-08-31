import AsyncStorage from '@react-native-async-storage/async-storage';
import { type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { watchAmbientLight } from './ambient-light';
import {
  allowedOverride,
  nextOverride,
  resolveScheme,
  type AmbientOverride,
} from './ambient-scheme';
import { brightLightFrom, type BrightLightChoice } from './bright-light';
import { BRIGHT_LIGHT_KEY, THEME_CHOICE_KEY } from './device-keys';
import { themeChoiceFrom, type ThemeChoice } from './theme-choice';

/**
 * The gardener's theme setting, the light around the phone, and the palette the
 * two of them come to.
 *
 * One hook, called once, under the provider in `theme`. A second caller would
 * open a second sensor subscription and read the store again, and the two copies
 * would disagree the moment either one changed.
 */
export interface ThemeHandle {
  /** What the gardener chose, which is what the You tab states. */
  readonly choice: ThemeChoice;
  /**
   * What they said should happen when the sun is on the screen, which is the
   * row directly under the theme on the same tab.
   */
  readonly brightLight: BrightLightChoice;
  /** The palette every surface draws in, after the light has had its say. */
  readonly scheme: ColorScheme;
  /** True once device storage has been read, so a stored choice does not flash. */
  readonly ready: boolean;
  readonly setChoice: (value: ThemeChoice) => void;
  readonly setBrightLight: (value: BrightLightChoice) => void;
}

/**
 * Follows the theme for as long as the app is mounted.
 *
 * The write is fire and forget, the same way the unit settings are: the state
 * React holds is the answer the gardener just gave, and device storage is a cache
 * of it. A failed write costs the choice on the next launch and must not cost the
 * tap.
 *
 * Nothing here ever writes `choice`. The light can change what is drawn and it
 * can never change what was chosen, so a gardener who set Dark still reads Dark
 * on the You tab while standing in the sun, and gets it back the moment they go
 * indoors.
 *
 * **Both answers are read in one pass**, so the first frame is drawn from the
 * pair rather than from the theme with the light rule still at its default.
 * Reading them separately would draw a light palette for one frame to a
 * gardener who had asked to keep their own, which is the flash `ready` exists
 * to prevent.
 *
 * @returns The two settings, the palette, and the two setters.
 */
export function useTheme(): ThemeHandle {
  const systemScheme: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [choice, setChoiceState] = useState<ThemeChoice>(() => themeChoiceFrom(null));
  const [brightLight, setBrightLightState] = useState<BrightLightChoice>(() =>
    brightLightFrom(null),
  );
  const [ready, setReady] = useState(false);
  const [override, setOverride] = useState<AmbientOverride>(null);

  useEffect(() => {
    let subscribed = true;

    void Promise.all([
      AsyncStorage.getItem(THEME_CHOICE_KEY),
      AsyncStorage.getItem(BRIGHT_LIGHT_KEY),
    ]).then(([storedChoice, storedBrightLight]) => {
      if (!subscribed) return;
      setChoiceState(themeChoiceFrom(storedChoice));
      setBrightLightState(brightLightFrom(storedBrightLight));
      setReady(true);
    });

    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(
    () =>
      watchAmbientLight((reading) => {
        setOverride((current) => nextOverride(current, reading));
      }),
    [],
  );

  return {
    choice,
    brightLight,
    scheme: resolveScheme(choice, systemScheme, allowedOverride(brightLight, override)),
    ready,
    setChoice: (value) => {
      setChoiceState(value);
      void AsyncStorage.setItem(THEME_CHOICE_KEY, value);
    },
    setBrightLight: (value) => {
      setBrightLightState(value);
      void AsyncStorage.setItem(BRIGHT_LIGHT_KEY, value);
    },
  };
}
