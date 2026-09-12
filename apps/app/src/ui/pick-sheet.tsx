import { tokens } from '@trellis/design-tokens';
import { useRef } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { PickRow } from './pick-row';
import { SheetHead, SheetSurface } from './sheet';

/**
 * A closed set of answers, chosen from a sheet the row that states the standing
 * one opens.
 *
 * It is the drawing `ui/hour-picker.tsx` was built as on 3 September 2026, when
 * the captain's playtest moved the daily message's fourteen hours off the screen
 * and onto a sheet, lifted out whole on 5 September 2026 when the same playtest
 * asked for the weekly time budget to become a drop-down as well. Two copies of
 * one closed question is how two surfaces come to disagree about the same shape,
 * which is the argument `ui/asked-screen.tsx` already makes about the question
 * resting a bed and moving a plant both ask.
 *
 * **It is a list rather than one control per answer**, which
 * `screens-daily-message.html` settles in its own words: "a choice control is
 * for answers a gardener weighs against each other. A list is for targets a
 * gardener finds", and a stack of full-width boxes each carrying a 2dp boundary
 * "reads as fourteen decisions rather than as one list". That is what `PickRow`
 * draws, with `bg.sunken` under the row that stands and a tick at its far end.
 *
 * **It opens on the answer that stands**, which the same card asks for by name:
 * otherwise "a gardener who set 18:00 arrives at a screen whose answer is off
 * the bottom and reads the list as having no answer at all". That is what makes
 * this shape hold a list of any length, and it is why the sheet is a `FlatList`
 * where five rows would need none: `getItemLayout` is what lets it be scrolled
 * to a row nobody has measured.
 *
 * **It scrolls there itself rather than asking `FlatList` to start there**, and
 * that is a correctness rule rather than a preference. `initialScrollIndex`
 * does not only scroll: it moves the front of the render window to that index,
 * drops every row above it, and holds the window still until a scroll is
 * reported. A list too short to scroll that far reports none, so on the weekly
 * bands, which were three the day this was found, a gardener standing on the
 * last one was offered that band and a blank space where the rest belong, with
 * no way to choose a smaller week.
 * So every answer is drawn, which is what a closed vocabulary of a few rows
 * costs nothing to draw, and the scroll happens once the rows have a size,
 * which is where `initialScrollIndex` would have done it anyway.
 *
 * **It has no close control and no confirm, like every sheet in this product.**
 * The scrim is how it goes away, and pressing an answer is the whole act, so the
 * caller states in its own words what leaving keeps; see
 * `docs/design-requests/2026-08-22-naming-the-scrim.md`.
 *
 * The caller supplies the answers rather than the sheet knowing any: a list this
 * draws is the vocabulary its own module reads, so a value added to that
 * vocabulary reaches the sheet without anything here changing.
 *
 * **The head is the shell's and the rows are this file's**, which is where this
 * sheet and the completion picker really differ. Both open on a title and, where
 * a list offers less than the whole of something, a sentence saying where it
 * stops, so both take `SheetHead`. Underneath it they draw different lists and
 * neither may be folded onto the other: a day is a fact and carries a hairline
 * and no mark, and an answer is a standing choice and carries `bg.sunken` and a
 * tick.
 */

/**
 * How tall one row of the list is, in dp.
 *
 * `touch.control`, which is what `PickRow` sets as its own minimum and what
 * `.pickrow` draws. It is stated because `FlatList` cannot open on the answer
 * that stands without knowing where the rows are.
 *
 * **It is exact only while every label the sheet draws fits one line**, because
 * a wrapped label is taller than the row's own minimum and every offset after it
 * would be short by the difference. That is a constraint on the words rather
 * than on this file, so it is measured where the words are:
 * `every-pick-sheet-label-fits-one-row.test.ts` draws every label each caller
 * can hand this sheet against the real face, at the narrowest width a container
 * is drawn at.
 */
const PICK_ROW_HEIGHT = tokens.touch.control;

/**
 * One style, in neither palette.
 *
 * What is left here once the head is the shell's names no colour at all, so it
 * is built once rather than per palette: `useThemed` is how a surface picks
 * between two palettes, and a sheet with nothing to pick between has nothing to
 * ask it.
 */
const styles = StyleSheet.create({
  // The list shrinks rather than running off the bottom of a small screen.
  list: {
    flexShrink: 1,
  },
});

/**
 * The list, and what opens it on the answer that stands.
 *
 * The scroll is made once the rows have a size, because that is the first
 * moment the list underneath can hold an offset, and it is made once, because a
 * later content size is a rotation or a font scale rather than the list
 * arriving and a gardener who has scrolled must not be pulled back.
 *
 * A row that is already the first is not scrolled to, and neither is an answer
 * the vocabulary does not hold: `indexOf` reports that as -1 and `scrollToIndex`
 * refuses a negative index by name.
 *
 * @param standing - Where the answer that stands sits in the list.
 * @returns The list's own ref, and what to hand its content size to.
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

/**
 * The sheet, over whichever screen states the answer that stands.
 *
 * @param props.heading - What the list answers, which is the sheet's own title.
 * @param props.boundary - Where the list stops and why, on a list that offers
 *        less than the whole of something. Absent where the list is the whole
 *        vocabulary and there is nothing left out to explain.
 * @param props.dismissLabel - What pressing the scrim does, in the caller's own
 *        words. See `SheetSurface`.
 * @param props.options - Every answer, in the order they are drawn.
 * @param props.labelOf - What each one is called.
 * @param props.chosen - The answer that stands, which the list opens on.
 * @param props.onPick - What choosing one does.
 * @param props.onDismiss - Closing it, which changes nothing further.
 * @returns The sheet.
 */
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
  readonly boundary?: string;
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
        // Every answer there is, rather than a window around the one that
        // stands. A row this list cannot draw is a row nobody can press, and
        // what virtualising a closed vocabulary of a few rows saves is nothing.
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
