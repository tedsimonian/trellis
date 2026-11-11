import { createContext, useContext, useEffect, useMemo, useRef, type RefObject } from 'react';
import type { ScrollView, View } from 'react-native';

interface ScrollRefs {
  readonly scroll: RefObject<ScrollView | null>;
  readonly content: RefObject<View | null>;
}

export const ScrollRefContext = createContext<ScrollRefs | null>(null);

export function useScrollRefs(): ScrollRefs {
  const scroll = useRef<ScrollView>(null);
  const content = useRef<View>(null);
  return useMemo(() => ({ scroll, content }), []);
}

function revealAnchor(refs: ScrollRefs, anchor: View | null): void {
  const inner = refs.content.current;
  if (inner === null) return;
  anchor?.measureLayout(inner, (_x, y) => {
    refs.scroll.current?.scrollTo({ y, animated: true });
  });
}

export function useRevealWhen(shown: boolean): RefObject<View | null> {
  const refs = useContext(ScrollRefContext);
  const anchor = useRef<View>(null);
  const wasShown = useRef(shown);
  useEffect(() => {
    const opened = shown && !wasShown.current;
    wasShown.current = shown;
    if (opened && refs !== null) revealAnchor(refs, anchor.current);
  }, [shown, refs]);
  return anchor;
}
