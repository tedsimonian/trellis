import { createContext, useContext, useEffect, useRef, type RefObject } from 'react';
import type { ScrollView, View } from 'react-native';

export const ScrollRefContext = createContext<RefObject<ScrollView | null> | null>(null);

export function useRevealWhen(shown: boolean): RefObject<View | null> {
  const scroll = useContext(ScrollRefContext);
  const anchor = useRef<View>(null);
  useEffect(() => {
    const inner = scroll?.current?.getInnerViewNode() as number | null | undefined;
    if (!shown || inner === undefined || inner === null) return;
    anchor.current?.measureLayout(inner, (_x, y) => {
      scroll?.current?.scrollTo({ y, animated: true });
    });
  }, [shown, scroll]);
  return anchor;
}
