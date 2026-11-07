import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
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

interface Scrolled {
  readonly key: string;
  readonly offset: number;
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
  const [scrolled, setScrolled] = useState<Scrolled>({ key: resetKey, offset: 0 });
  const [viewport, setViewport] = useState(0);
  const [content, setContent] = useState(0);
  const offset = scrolled.key === resetKey ? scrolled.offset : 0;
  return {
    above: offset > 0,
    below: viewport > 0 && offset + viewport < content - SUBPIXEL_SLACK,
    scrollProps: {
      onScroll: (event) => {
        setScrolled({ key: resetKey, offset: event.nativeEvent.contentOffset.y });
      },
      onLayout: (event) => {
        setViewport(event.nativeEvent.layout.height);
      },
      onContentSizeChange: (_width, height) => {
        setContent(height);
      },
      scrollEventThrottle: TITLE_SCROLL_MILLISECONDS,
    },
  };
}

export function ScrollEdge({ shown }: { readonly shown: boolean }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return <View style={[styles.edge, shown && styles.edgeShown]} />;
}
