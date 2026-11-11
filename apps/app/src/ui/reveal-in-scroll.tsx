import { createContext, useContext, useEffect, useRef, type RefObject } from 'react';
import type { ScrollView, View } from 'react-native';

export const ScrollRefContext = createContext<RefObject<ScrollView | null> | null>(null);

export function useRevealWhen(shown: boolean): RefObject<View | null> {
  const scroll = useContext(ScrollRefContext);
  const anchor = useRef<View>(null);
  const wasShown = useRef(shown);
  useEffect(() => {
    const opened = shown && !wasShown.current;
    wasShown.current = shown;
    const inner = scroll?.current?.getInnerViewNode() as number | null | undefined;
    if (!opened || inner === undefined || inner === null) return;
    anchor.current?.measureLayout(inner, (_x, y) => {
      scroll?.current?.scrollTo({ y, animated: true });
    });
  }, [shown, scroll]);
  return anchor;
}
