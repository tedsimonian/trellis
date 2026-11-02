import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { watchLeaving } from '../device/device-signals';
import { useRailInset } from '../layout/use-width';
import { CLOSE, UNDO } from './copy';
import { elevation } from './elevation';
import { Pressable } from './pressable';
import { useFootPadding } from './screen-edges';
import { textStyle, useThemed } from './theme';
import { useScreenReader } from './use-screen-reader';

const SNACKBAR_MILLISECONDS = 4000;

const HELD_MILLISECONDS = 5000;

const SNACKBAR_ID = 'snackbar';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    bar: {
      alignItems: 'center',
      backgroundColor: color('bg.inverse', scheme),
      borderRadius: tokens.radius.md,
      flexDirection: 'row',
      gap: tokens.space.sm,
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.md,
      ...elevation('sheet'),
    },
    label: {
      ...textStyle('bodyMedium'),
      color: color('text.onInverse', scheme),
      flexGrow: 1,
      flexShrink: 1,
    },
    lane: {
      left: tokens.layout.screenGutter,
      position: 'absolute',
      right: tokens.layout.screenGutter,
    },
    action: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      minWidth: tokens.touch.min,
      paddingHorizontal: tokens.space.xs,
    },
    actionLabel: {
      ...textStyle('label'),
      color: color('text.onInverse', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export interface HeldWrite {
  readonly write: () => void;
  readonly undo: () => void;
}

interface Said {
  readonly sentence: string;
  readonly held: HeldWrite | null;
  readonly at: number;
}

export type SaySnackbar = (sentence: string, held?: HeldWrite) => void;

const SnackbarContext = createContext<SaySnackbar | null>(null);

const SnackbarClearanceContext = createContext(0);

export function useSnackbarClearance(): number {
  return useContext(SnackbarClearanceContext);
}

export function useSnackbar(): SaySnackbar {
  const say = useContext(SnackbarContext);
  if (say === null) throw new Error('useSnackbar outside SnackbarProvider.');
  return say;
}

function SnackbarAction({
  label,
  onPress,
}: {
  readonly label: string;
  readonly onPress: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.action}>
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

function SnackbarLane({
  sentence,
  onUndo,
  onClose,
  onHeight,
}: {
  readonly sentence: string;
  readonly onUndo: (() => void) | null;
  readonly onClose: (() => void) | null;
  readonly onHeight: (height: number) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const foot = useFootPadding(tokens.touch.primary + tokens.space.md);
  const rail = useRailInset();
  return (
    <View
      pointerEvents="box-none"
      style={[styles.lane, { bottom: foot, left: tokens.layout.screenGutter + rail }]}
      testID={SNACKBAR_ID}
      onLayout={(event: LayoutChangeEvent) => {
        onHeight(event.nativeEvent.layout.height);
      }}
    >
      <View pointerEvents={onUndo === null ? 'none' : 'auto'} style={styles.bar}>
        <Text style={styles.label}>{sentence}</Text>
        {onUndo === null ? null : <SnackbarAction label={UNDO} onPress={onUndo} />}
        {onClose === null ? null : <SnackbarAction label={CLOSE} onPress={onClose} />}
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
  const [height, setHeight] = useState(0);
  const showing = useRef<Said | null>(null);
  const count = useRef(0);
  const screenReader = useScreenReader();
  const waitsForTheGardener = (said?.held ?? null) !== null && screenReader;

  const close = useMemo(
    () =>
      (closing: Said, undone: boolean): void => {
        if (showing.current !== closing) return;
        showing.current = null;
        setSaid(null);
        setHeight(0);
        if (undone) closing.held?.undo();
        else closing.held?.write();
      },
    [],
  );

  const say = useMemo<SaySnackbar>(
    () => (sentence, held) => {
      const last = showing.current;
      if (last !== null) close(last, false);
      count.current += 1;
      const next: Said = { sentence, held: held ?? null, at: count.current };
      showing.current = next;
      setSaid(next);
      AccessibilityInfo.announceForAccessibility(sentence);
    },
    [close],
  );

  useEffect(() => {
    if (said === null || waitsForTheGardener) return;
    const timer = setTimeout(
      () => {
        close(said, false);
      },
      said.held === null ? SNACKBAR_MILLISECONDS : HELD_MILLISECONDS,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [said, waitsForTheGardener, close]);

  useEffect(() => {
    const writeNow = (): void => {
      const last = showing.current;
      if (last !== null) close(last, false);
    };
    const unwatch = watchLeaving(writeNow);
    return () => {
      unwatch();
      writeNow();
    };
  }, [close]);

  return (
    <SnackbarContext.Provider value={say}>
      <SnackbarClearanceContext.Provider value={said === null ? 0 : height + tokens.space.md}>
        {children}
      </SnackbarClearanceContext.Provider>
      {said === null ? null : (
        <SnackbarLane
          key={said.at}
          onUndo={
            said.held === null
              ? null
              : () => {
                  close(said, true);
                }
          }
          onClose={
            waitsForTheGardener
              ? () => {
                  close(said, false);
                }
              : null
          }
          onHeight={setHeight}
          sentence={said.sentence}
        />
      )}
    </SnackbarContext.Provider>
  );
}
