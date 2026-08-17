import AsyncStorage from '@react-native-async-storage/async-storage';
import { type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { watchAmbientLight } from './ambient-light';
import { nextOverride, resolveScheme, type AmbientOverride } from './ambient-scheme';
import { THEME_CHOICE_KEY } from './device-keys';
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
  /** The palette every surface draws in, after the light has had its say. */
  readonly scheme: ColorScheme;
  /** True once device storage has been read, so a stored choice does not flash. */
  readonly ready: boolean;
  readonly setChoice: (value: ThemeChoice) => void;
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
 * @returns The setting, the palette, and the setter.
 */
export function useTheme(): ThemeHandle {
  const systemScheme: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [choice, setChoiceState] = useState<ThemeChoice>(() => themeChoiceFrom(null));
  const [ready, setReady] = useState(false);
  const [override, setOverride] = useState<AmbientOverride>(null);

  useEffect(() => {
    let subscribed = true;

    void AsyncStorage.getItem(THEME_CHOICE_KEY).then((stored) => {
      if (!subscribed) return;
      setChoiceState(themeChoiceFrom(stored));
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
    scheme: resolveScheme(choice, systemScheme, override),
    ready,
    setChoice: (value) => {
      setChoiceState(value);
      void AsyncStorage.setItem(THEME_CHOICE_KEY, value);
    },
  };
}
