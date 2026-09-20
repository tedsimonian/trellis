import AsyncStorage from '@react-native-async-storage/async-storage';
import { type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { watchAmbientLight } from '../device/ambient-light';
import { nextOverride, resolveScheme, type AmbientOverride } from '../ambient-scheme';
import { THEME_CHOICE_KEY } from '../device/device-keys';
import { themeChoiceFrom, type ThemeChoice } from './theme-choice';

export interface ThemeHandle {
  readonly choice: ThemeChoice;
  readonly scheme: ColorScheme;
  readonly ready: boolean;
  readonly setChoice: (value: ThemeChoice) => void;
}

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
