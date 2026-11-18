import { useRef } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { PickRow, type PickRowFields } from './pick-row';
import { SheetHead, SheetSurface } from './sheet';

const NOTHING_CHOSEN = -1;

const styles = StyleSheet.create({
  list: {
    flexShrink: 1,
  },
});

/**
 * Scrolls the list to the standing row by hand once the rows have a size. `initialScrollIndex` would move the front of the render window to that row, drop every row above it and hold the window there until a scroll is reported.
 */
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

type OptionWords<T> = Pick<
  Parameters<typeof PickSheet<T>>[0],
  'labelOf' | 'captionOf' | 'detailOf'
>;

function optionRow<T>(
  option: T,
  { labelOf, captionOf, detailOf }: OptionWords<T>,
  chosen: T | undefined,
): PickRowFields {
  return {
    caption: captionOf?.(option),
    label: labelOf(option),
    selected: chosen === undefined ? undefined : option === chosen,
    value: detailOf?.(option),
  };
}

function standingIndex<T>(options: readonly T[], chosen: T | undefined): number {
  return chosen === undefined ? NOTHING_CHOSEN : options.indexOf(chosen);
}

/**
 * Offers a list of options in a sheet, and ticks the chosen one when there is one.
 *
 * @param keyOf - needed when an option is an object; a string or number option is its own key.
 */
export function PickSheet<T>({
  heading,
  boundary,
  dismissLabel,
  options,
  keyOf = String,
  chosen,
  onPick,
  onDismiss,
  ...words
}: {
  readonly heading: string;
  readonly boundary?: string | undefined;
  readonly dismissLabel: string;
  readonly options: readonly T[];
  readonly labelOf: (option: T) => string;
  readonly captionOf?: ((option: T) => string | undefined) | undefined;
  readonly detailOf?: ((option: T) => string | undefined) | undefined;
  readonly keyOf?: (option: T) => string;
  readonly chosen?: T | undefined;
  readonly onPick: (option: T) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  const { list, onContentSizeChange } = useOpeningOnTheStandingRow<T>(
    standingIndex(options, chosen),
  );
  return (
    <SheetSurface dismissLabel={dismissLabel} onDismiss={onDismiss}>
      <SheetHead boundary={boundary} heading={heading} />
      <FlatList
        data={options}
        initialNumToRender={options.length}
        keyExtractor={keyOf}
        onContentSizeChange={onContentSizeChange}
        onScrollToIndexFailed={({ averageItemLength, index }) => {
          list.current?.scrollToOffset({ animated: false, offset: averageItemLength * index });
        }}
        ref={list}
        renderItem={({ item, index }) => (
          <PickRow
            divided={index > 0}
            onPress={() => {
              onPick(item);
            }}
            {...optionRow(item, words, chosen)}
          />
        )}
        style={styles.list}
      />
    </SheetSurface>
  );
}
