import { createContext, useContext, useEffect, useRef, type RefObject } from 'react';
import { View, type ScrollView } from 'react-native';

interface ScrollTarget {
  readonly scroll: RefObject<ScrollView | null>;
  readonly content: RefObject<View | null>;
  readonly plantingId: string;
  readonly clearance: number;
}

const ScrollTargetContext = createContext<ScrollTarget | null>(null);

export const ScrollToPlantProvider = ScrollTargetContext.Provider;

export function PlantAnchor({
  plantingId,
  children,
}: {
  readonly plantingId: string;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const target = useContext(ScrollTargetContext);
  const anchor = useRef<View>(null);
  useEffect(() => {
    if (target?.plantingId !== plantingId) return;
    const inner = target.content.current;
    if (inner === null) return;
    anchor.current?.measureLayout(inner, (_x, y) => {
      target.scroll.current?.scrollTo({ y, animated: true });
    });
  }, [plantingId, target]);
  return <View ref={anchor}>{children}</View>;
}
