import { tokens } from '@trellis/design-tokens';
import { useRef } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { PickRow } from './pick-row';
import { SheetHead, SheetSurface } from './sheet';

const PICK_ROW_HEIGHT = tokens.touch.control;

const styles = StyleSheet.create({
  list: {
    flexShrink: 1,
  },
});

// `initialScrollIndex` moves the front of `FlatList`'s render window to that index, drops every row
// above it and holds the window there until a scroll is reported, so the list is scrolled by hand
// once the rows have a size instead.
function useOpeningOnTheStandingRow<T>(standing: number): {
  readonly list: React.RefObject<FlatList<T> | null>;
  readonly onContentSizeChange: (width: number, height: number) => void;
} {
  const list = useRef<FlatList<T>>(null);
  const opened = useRef(false);
  return {
    list,
    onContentSizeChange: (_width, height) => {
      if (opened.current || standing <= 0 || height <= 0) return;
      opened.current = true;
      list.current?.scrollToIndex({ animated: false, index: standing });
    },
  };
}

export function PickSheet<T extends string | number>({
  heading,
  boundary,
  dismissLabel,
  options,
  labelOf,
  chosen,
  onPick,
  onDismiss,
}: {
  readonly heading: string;
  readonly boundary?: string | undefined;
  readonly dismissLabel: string;
  readonly options: readonly T[];
  readonly labelOf: (option: T) => string;
  readonly chosen: T;
  readonly onPick: (option: T) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  const standing = options.indexOf(chosen);
  const { list, onContentSizeChange } = useOpeningOnTheStandingRow<T>(standing);
  return (
    <SheetSurface dismissLabel={dismissLabel} onDismiss={onDismiss}>
      <SheetHead boundary={boundary} heading={heading} />
      <FlatList
        data={options}
        getItemLayout={(_, index) => ({
          index,
          length: PICK_ROW_HEIGHT,
          offset: PICK_ROW_HEIGHT * index,
        })}
        initialNumToRender={options.length}
        keyExtractor={(item) => String(item)}
        onContentSizeChange={onContentSizeChange}
        ref={list}
        renderItem={({ item, index }) => (
          <PickRow
            divided={index > 0}
            label={labelOf(item)}
            onPress={() => {
              onPick(item);
            }}
            selected={item === chosen}
          />
        )}
        style={styles.list}
      />
    </SheetSurface>
  );
}
