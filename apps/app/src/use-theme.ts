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
 * **The stored choice is read before anything is drawn**, which is what `ready`
 * is for: a gardener who set Dark must not read one light frame on the way to
 * it.
 *
 * There was a second stored answer here until 3 September 2026, which was the
 * bright-light row, and it gated whether the light could overrule the setting at
 * all. The captain removed the row because nobody could tell what it was for,
 * and the gate went with it: the light rule now runs for every gardener, which
 * is what `foundations-dark-theme.html` calls the condition rather than the
 * preference.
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

    void AsyncStorage.getItem(THEME_CHOICE_KEY).then((storedChoice) => {
      if (!subscribed) return;
      setChoiceState(themeChoiceFrom(storedChoice));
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
