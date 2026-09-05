import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { FlatList, StyleSheet, Text } from 'react-native';

import { textStyle, useThemed } from '../theme';
import { PickRow } from './pick-row';
import { SheetSurface } from './sheet';

/**
 * A closed set of answers, chosen from a sheet the row that states the standing
 * one opens.
 *
 * It is the drawing `ui/hour-picker.tsx` was built as on 3 September 2026, when
 * the captain's playtest moved the daily message's fourteen hours off the screen
 * and onto a sheet, lifted out whole on 5 September 2026 when the same playtest
 * asked for the weekly time budget to become a drop-down as well. Two copies of
 * one closed question is how two surfaces come to disagree about the same shape,
 * which is the argument `ui/purpose-choices.tsx` already makes about the four
 * answers a bed's purpose has.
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
 * where three rows would need none.
 *
 * **It has no close control and no confirm, like every sheet in this product.**
 * The scrim is how it goes away, and pressing an answer is the whole act, so the
 * caller states in its own words what leaving keeps; see
 * `docs/design-requests/2026-08-22-naming-the-scrim.md`.
 *
 * The caller supplies the answers rather than the sheet knowing any: a list this
 * draws is the vocabulary its own module reads, so a value added to that
 * vocabulary reaches the sheet without anything here changing.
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

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // Where a list stops, and why. `bodyMedium` in the secondary ink, with the
    // 8dp it leaves over the first row, which is the same pair the day picker's
    // own boundary sentence takes.
    boundary: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      paddingBottom: tokens.space.xs,
    },
    // `displayHeader`, whose stated use is a sheet's title: serif at 22 inside
    // the sheet's own head, exactly as the completion picker draws its question.
    heading: {
      ...textStyle('displayHeader'),
      color: color('text.primary', scheme),
    },
    // The 8dp over the first row on a sheet that states no bound, which is the
    // gap the boundary sentence carries on a sheet that does. The gap belongs to
    // the list rather than to whichever line happens to stand above it, so a
    // sheet with nothing to say about its own bound is not drawn flush.
    headingAlone: {
      paddingBottom: tokens.space.xs,
    },
    // The list shrinks rather than running off the bottom of a small screen.
    list: {
      flexShrink: 1,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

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
  const styles = useThemed(THEMES);
  const standing = options.indexOf(chosen);
  return (
    <SheetSurface dismissLabel={dismissLabel} onDismiss={onDismiss}>
      <Text style={[styles.heading, boundary === undefined && styles.headingAlone]}>{heading}</Text>
      {boundary === undefined ? null : <Text style={styles.boundary}>{boundary}</Text>}
      <FlatList
        data={options}
        getItemLayout={(_, index) => ({
          index,
          length: PICK_ROW_HEIGHT,
          offset: PICK_ROW_HEIGHT * index,
        })}
        // A gardener whose answer is the first one is already looking at it, and
        // asking a list to scroll to its own head is what makes React Native
        // warn about an index it has not measured.
        initialScrollIndex={standing > 0 ? standing : undefined}
        keyExtractor={(item) => String(item)}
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
