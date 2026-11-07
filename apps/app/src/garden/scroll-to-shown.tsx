import { createContext, useContext, useEffect, useRef, type RefObject } from 'react';
import { View, type ScrollView } from 'react-native';

export interface ShownKey {
  readonly kind: 'planting' | 'container';
  readonly id: string;
}

interface ScrollTarget {
  readonly scroll: RefObject<ScrollView | null>;
  readonly content: RefObject<View | null>;
  readonly shown: ShownKey;
  readonly clearance: number;
}

const ScrollTargetContext = createContext<ScrollTarget | null>(null);

export const ScrollToShownProvider = ScrollTargetContext.Provider;

function scrollToAnchor(target: ScrollTarget, anchor: View | null): void {
  const inner = target.content.current;
  if (inner === null) return;
  anchor?.measureLayout(inner, (_x, y) => {
    target.scroll.current?.scrollTo({ y, animated: true });
  });
}

export function ShownAnchor({
  shown,
  children,
}: {
  readonly shown: ShownKey;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const target = useContext(ScrollTargetContext);
  const anchor = useRef<View>(null);
  const settled = useRef(false);
  useEffect(() => {
    if (settled.current || target?.shown.kind !== shown.kind || target.shown.id !== shown.id) {
      return;
    }
    settled.current = target.clearance > 0;
    scrollToAnchor(target, anchor.current);
  }, [shown.kind, shown.id, target]);
  return <View ref={anchor}>{children}</View>;
}
