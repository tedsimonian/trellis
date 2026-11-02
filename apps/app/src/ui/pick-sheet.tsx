import { useRef } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { PickRow } from './pick-row';
import { SheetHead, SheetSurface } from './sheet';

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
  captionOf,
  chosen,
  onPick,
  onDismiss,
}: {
  readonly heading: string;
  readonly boundary?: string | undefined;
  readonly dismissLabel: string;
  readonly options: readonly T[];
  readonly labelOf: (option: T) => string;
  readonly captionOf?: ((option: T) => string | undefined) | undefined;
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
        initialNumToRender={options.length}
        keyExtractor={(item) => String(item)}
        onContentSizeChange={onContentSizeChange}
        onScrollToIndexFailed={({ averageItemLength, index }) => {
          list.current?.scrollToOffset({ animated: false, offset: averageItemLength * index });
        }}
        ref={list}
        renderItem={({ item, index }) => {
          const caption = captionOf?.(item);
          return (
            <PickRow
              divided={index > 0}
              label={labelOf(item)}
              onPress={() => {
                onPick(item);
              }}
              selected={item === chosen}
              {...(caption === undefined ? {} : { caption })}
            />
          );
        }}
        style={styles.list}
      />
    </SheetSurface>
  );
}
