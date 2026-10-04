import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useRailInset } from '../layout/use-width';
import { elevation } from './elevation';
import { useFootPadding } from './screen-edges';
import { textStyle, useThemed } from './theme';

const SNACKBAR_MILLISECONDS = 4000;

const SNACKBAR_ID = 'snackbar';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    bar: {
      alignItems: 'center',
      backgroundColor: color('bg.inverse', scheme),
      borderRadius: tokens.radius.md,
      minHeight: tokens.touch.control,
      justifyContent: 'center',
      paddingHorizontal: tokens.space.md,
      ...elevation('sheet'),
    },
    label: {
      ...textStyle('bodyMedium'),
      color: color('text.onInverse', scheme),
    },
    lane: {
      left: tokens.layout.screenGutter,
      position: 'absolute',
      right: tokens.layout.screenGutter,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

interface Said {
  readonly sentence: string;
  readonly at: number;
}

export type SaySnackbar = (sentence: string) => void;

const SnackbarContext = createContext<SaySnackbar | null>(null);

export function useSnackbar(): SaySnackbar {
  const say = useContext(SnackbarContext);
  if (say === null) throw new Error('useSnackbar outside SnackbarProvider.');
  return say;
}

function SnackbarLane({ sentence }: { readonly sentence: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const foot = useFootPadding(tokens.touch.primary + tokens.space.md);
  const rail = useRailInset();
  return (
    <View
      pointerEvents="none"
      style={[styles.lane, { bottom: foot, left: tokens.layout.screenGutter + rail }]}
      testID={SNACKBAR_ID}
    >
      <View accessibilityLiveRegion="polite" style={styles.bar}>
        <Text style={styles.label}>{sentence}</Text>
      </View>
    </View>
  );
}

export function SnackbarProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const [said, setSaid] = useState<Said | null>(null);
  const say = useMemo<SaySnackbar>(
    () => (sentence) => {
      setSaid((last) => ({ sentence, at: (last?.at ?? 0) + 1 }));
    },
    [],
  );

  useEffect(() => {
    if (said === null) return;
    const timer = setTimeout(() => {
      setSaid(null);
    }, SNACKBAR_MILLISECONDS);
    return () => {
      clearTimeout(timer);
    };
  }, [said]);

  return (
    <SnackbarContext.Provider value={say}>
      {children}
      {said === null ? null : <SnackbarLane sentence={said.sentence} />}
    </SnackbarContext.Provider>
  );
}
