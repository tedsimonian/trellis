import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
} from 'react-native';

import { useSnackbarClearance } from './snackbar';

interface Extent {
  readonly answersTop: number;
  readonly answersBottom: number;
  readonly viewport: number;
  readonly scrolled: number;
}

function offsetClearing(extent: Extent, clearance: number): number | null {
  const room = extent.viewport - clearance;
  if (clearance === 0 || extent.answersBottom - extent.answersTop > room) return null;
  if (extent.answersBottom <= extent.scrolled + room) return null;
  return Math.max(0, extent.answersBottom - room);
}

interface Span {
  readonly y: number;
  readonly height: number;
}

export function useClearOfSnackbar(scroll: React.RefObject<ScrollView | null>): {
  readonly clearance: number;
  readonly onViewport: (event: LayoutChangeEvent) => void;
  readonly onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  readonly onOpenLayout: (event: LayoutChangeEvent) => void;
  readonly onAnswersLayout: (event: LayoutChangeEvent) => void;
} {
  const [edgeInWindow, setEdgeInWindow] = useState<number | null>(null);
  const clearance = useSnackbarClearance(edgeInWindow);
  const [openTop, setOpenTop] = useState(0);
  const [answers, setAnswers] = useState<Span>({ y: 0, height: 0 });
  const [viewport, setViewport] = useState(0);
  const scrolled = useRef(0);

  useEffect(() => {
    const answersTop = openTop + answers.y;
    const target = offsetClearing(
      {
        answersTop,
        answersBottom: answersTop + answers.height,
        viewport,
        scrolled: scrolled.current,
      },
      clearance,
    );
    if (target !== null) scroll.current?.scrollTo({ y: target, animated: true });
  }, [openTop, answers, viewport, clearance, scroll]);

  const onViewport = useCallback(
    (event: LayoutChangeEvent) => {
      setViewport(event.nativeEvent.layout.height);
      scroll.current?.getNativeScrollRef()?.measureInWindow((_x, y, _width, height) => {
        setEdgeInWindow(y + height);
      });
    },
    [scroll],
  );
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrolled.current = event.nativeEvent.contentOffset.y;
  }, []);
  const onOpenLayout = useCallback((event: LayoutChangeEvent) => {
    setOpenTop(event.nativeEvent.layout.y);
  }, []);
  const onAnswersLayout = useCallback((event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    setAnswers({ y, height });
  }, []);

  return { clearance, onViewport, onScroll, onOpenLayout, onAnswersLayout };
}
