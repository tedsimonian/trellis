import { createContext, useContext, useEffect, useRef, type RefObject } from 'react';
import type { ScrollView, View } from 'react-native';

interface ScrollRefs {
  readonly scroll: RefObject<ScrollView | null>;
  readonly content: RefObject<View | null>;
}

export const ScrollRefContext = createContext<ScrollRefs | null>(null);

export function useRevealWhen(shown: boolean): RefObject<View | null> {
  const refs = useContext(ScrollRefContext);
  const anchor = useRef<View>(null);
  const wasShown = useRef(shown);
  useEffect(() => {
    const opened = shown && !wasShown.current;
    wasShown.current = shown;
    const inner = refs?.content.current;
    if (!opened || inner === undefined || inner === null) return;
    anchor.current?.measureLayout(inner, (_x, y) => {
      refs?.scroll.current?.scrollTo({ y, animated: true });
    });
  }, [shown, refs]);
  return anchor;
}
