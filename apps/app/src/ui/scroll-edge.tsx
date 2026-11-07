import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { TITLE_SCROLL_MILLISECONDS } from './app-bar';
import { useThemed } from './theme';

const SUBPIXEL_SLACK = 1;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    edge: {
      backgroundColor: 'transparent',
      height: tokens.border.hairline,
    },
    edgeShown: {
      backgroundColor: color('border.hairline', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

interface Measured {
  key: string;
  offset: number;
  viewport: number;
  content: number;
}

interface Edges {
  readonly key: string;
  readonly above: boolean;
  readonly below: boolean;
}

interface ScrollEdges {
  readonly above: boolean;
  readonly below: boolean;
  readonly scrollProps: {
    readonly onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
    readonly onLayout: (event: LayoutChangeEvent) => void;
    readonly onContentSizeChange: (width: number, height: number) => void;
    readonly scrollEventThrottle: number;
  };
}

export function useScrollEdges(resetKey = ''): ScrollEdges {
  const measured = useRef<Measured>({ key: resetKey, offset: 0, viewport: 0, content: 0 });
  const [edges, setEdges] = useState<Edges>({ key: resetKey, above: false, below: false });
  const current = edges.key === resetKey;
  const measure = (change: Partial<Omit<Measured, 'key'>>): void => {
    const restart = measured.current.key === resetKey ? {} : { key: resetKey, offset: 0 };
    const next = Object.assign(measured.current, restart, change);
    const above = next.offset > 0;
    const below = next.viewport > 0 && next.offset + next.viewport < next.content - SUBPIXEL_SLACK;
    setEdges((shown) =>
      shown.key === resetKey && shown.above === above && shown.below === below
        ? shown
        : { key: resetKey, above, below },
    );
  };
  return {
    above: current && edges.above,
    below: edges.below,
    scrollProps: {
      onScroll: (event) => {
        measure({ offset: event.nativeEvent.contentOffset.y });
      },
      onLayout: (event) => {
        measure({ viewport: event.nativeEvent.layout.height });
      },
      onContentSizeChange: (_width, height) => {
        measure({ content: height });
      },
      scrollEventThrottle: TITLE_SCROLL_MILLISECONDS,
    },
  };
}

export function ScrollEdge({ shown }: { readonly shown: boolean }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return <View style={[styles.edge, shown && styles.edgeShown]} />;
}
