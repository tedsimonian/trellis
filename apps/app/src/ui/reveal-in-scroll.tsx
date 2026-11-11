import { createContext, useCallback, useContext, useEffect, useRef, type RefObject } from 'react';
import type { ScrollView, View } from 'react-native';

type RevealAnchor = (anchor: View) => void;

export const RevealContext = createContext<RevealAnchor | null>(null);

export function useScrollReveal(): {
  readonly scroll: RefObject<ScrollView | null>;
  readonly content: RefObject<View | null>;
  readonly reveal: RevealAnchor;
} {
  const scroll = useRef<ScrollView>(null);
  const content = useRef<View>(null);
  const reveal = useCallback((anchor: View) => {
    const inner = content.current;
    if (inner === null) return;
    anchor.measureLayout(inner, (_x, y) => {
      scroll.current?.scrollTo({ y, animated: true });
    });
  }, []);
  return { scroll, content, reveal };
}

export function useRevealWhen(shown: boolean): RefObject<View | null> {
  const reveal = useContext(RevealContext);
  const anchor = useRef<View>(null);
  const wasShown = useRef(shown);
  useEffect(() => {
    const opened = shown && !wasShown.current;
    wasShown.current = shown;
    if (opened && reveal !== null && anchor.current !== null) reveal(anchor.current);
  }, [shown, reveal]);
  return anchor;
}
