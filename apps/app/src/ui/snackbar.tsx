import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AccessibilityInfo, StyleSheet, Text, View, type NativeMethods } from 'react-native';

import { watchLeaving } from '../device/device-signals';
import { useRailInset } from '../layout/use-width';
import { CLOSE, UNDO } from './copy';
import { elevation } from './elevation';
import { Pressable } from './pressable';
import { useFootPadding } from './screen-edges';
import { textStyle, useThemed } from './theme';
import { useScreenReader } from './use-screen-reader';

const SNACKBAR_MILLISECONDS = 4000;

const UNDOABLE_MILLISECONDS = 5000;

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

export interface UndoableWrite {
  readonly write: () => void;
  readonly undo: () => void;
}

interface Said {
  readonly sentence: string;
  readonly undoable: UndoableWrite | null;
  readonly at: number;
}

export type SaySnackbar = (sentence: string, undoable?: UndoableWrite) => void;

const SnackbarContext = createContext<SaySnackbar | null>(null);

const SnackbarTopContext = createContext<number | null>(null);

function useSnackbarClearance(edgeInWindow: number | null): number {
  const top = useContext(SnackbarTopContext);
  if (top === null || edgeInWindow === null) return 0;
  return Math.max(0, edgeInWindow + tokens.space.md - top);
}

/**
 * Measures where a view's bottom edge sits in the window, and answers how far a showing snackbar reaches above that edge.
 *
 * @param measured - the view whose bottom edge is measured, read each time `measureEdge` runs.
 * @returns the clearance in pixels, 0 while no snackbar shows or before the first measure, and `measureEdge` to run whenever the view is laid out.
 */
export function useMeasuredSnackbarClearance(
  measured: () => Pick<NativeMethods, 'measureInWindow'> | null | undefined,
): { readonly clearance: number; readonly measureEdge: () => void } {
  const [edgeInWindow, setEdgeInWindow] = useState<number | null>(null);
  const clearance = useSnackbarClearance(edgeInWindow);
  const measureEdge = useCallback(() => {
    // eslint-disable-next-line max-params -- measureInWindow answers with four numbers, and the edge needs the second and the fourth
    measured()?.measureInWindow((_x, y, _width, height) => {
      setEdgeInWindow(y + height);
    });
  }, [measured]);
  return { clearance, measureEdge };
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
  onTop,
}: {
  readonly sentence: string;
  readonly onUndo: (() => void) | null;
  readonly onClose: (() => void) | null;
  readonly onTop: (top: number) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const lane = useRef<View | null>(null);
  const foot = useFootPadding(tokens.touch.primary + tokens.space.md);
  const rail = useRailInset();
  return (
    <View
      onLayout={() => {
        lane.current?.measureInWindow((_x, y) => {
          onTop(y);
        });
      }}
      pointerEvents="box-none"
      ref={lane}
      style={[styles.lane, { bottom: foot, left: tokens.layout.screenGutter + rail }]}
      testID={SNACKBAR_ID}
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
  const [top, setTop] = useState<number | null>(null);
  const showing = useRef<Said | null>(null);
  const count = useRef(0);
  const screenReader = useScreenReader();
  const waitsForTheGardener = (said?.undoable ?? null) !== null && screenReader;

  const close = useMemo(
    () =>
      (closing: Said, undone: boolean): void => {
        if (showing.current !== closing) return;
        showing.current = null;
        setSaid(null);
        setTop(null);
        if (undone) closing.undoable?.undo();
        else closing.undoable?.write();
      },
    [],
  );

  const say = useMemo<SaySnackbar>(
    () => (sentence, undoable) => {
      const last = showing.current;
      if (last !== null) close(last, false);
      count.current += 1;
      const next: Said = { sentence, undoable: undoable ?? null, at: count.current };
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
      said.undoable === null ? SNACKBAR_MILLISECONDS : UNDOABLE_MILLISECONDS,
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
      <SnackbarTopContext.Provider value={said === null ? null : top}>
        {children}
      </SnackbarTopContext.Provider>
      {said === null ? null : (
        <SnackbarLane
          key={said.at}
          onUndo={
            said.undoable === null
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
          onTop={setTop}
          sentence={said.sentence}
        />
      )}
    </SnackbarContext.Provider>
  );
}
