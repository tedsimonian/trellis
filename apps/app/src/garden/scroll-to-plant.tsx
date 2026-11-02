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

function scrollToAnchor(target: ScrollTarget, anchor: View | null): void {
  const inner = target.content.current;
  if (inner === null) return;
  anchor?.measureLayout(inner, (_x, y) => {
    target.scroll.current?.scrollTo({ y, animated: true });
  });
}

export function PlantAnchor({
  plantingId,
  children,
}: {
  readonly plantingId: string;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const target = useContext(ScrollTargetContext);
  const anchor = useRef<View>(null);
  const settled = useRef(false);
  useEffect(() => {
    if (settled.current || target?.plantingId !== plantingId) return;
    settled.current = target.clearance > 0;
    scrollToAnchor(target, anchor.current);
  }, [plantingId, target]);
  return <View ref={anchor}>{children}</View>;
}
