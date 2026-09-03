import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { FlatList, StyleSheet, Text } from 'react-native';

import { textStyle, useThemed } from '../theme';
import { CLOSE_AND_KEEP_THE_HOUR, WHEN_IT_ARRIVES, hourBoundLine, hourLabel } from '../you/copy';
import { PickRow } from './pick-row';
import { SheetSurface } from './sheet';

/**
 * The hour the daily message arrives at, chosen on a sheet.
 *
 * **The hours were the whole screen until 3 September 2026**, as fourteen rows
 * under the two answers, and the captain's playtest called that list a waste of
 * the screen: it was the tallest thing on a surface whose question is asked
 * above it. So the screen states the hour that stands on one row and this sheet
 * is what the row opens, which is the shape `component-surfaces.html` gives to
 * "a detail that should not lose its place".
 *
 * **The list itself is unchanged**, because the card's reasoning for it was
 * never about where it stood: `screens-daily-message.html` rules out fourteen
 * controls, since "a choice control is for answers a gardener weighs against
 * each other. A list is for targets a gardener finds", and it asks for the list
 * to open on the hour that stands, since "a gardener who set 18:00 arrives at a
 * screen whose answer is off the bottom and reads the list as having no answer
 * at all".
 *
 * The bound comes with the list, for the same reason it always stood over it: a
 * list that simply stopped at 20:00 with nothing said would read as a list that
 * had failed to load the rest.
 *
 * **It has no close control, like every sheet in this product.** The scrim is
 * how it goes away, and there is no confirm either: pressing an hour is the
 * whole act, exactly as it was on the screen.
 */

/**
 * How tall one hour row is, in dp.
 *
 * `touch.control`, which is what `PickRow` sets as its own minimum and what
 * `.pickrow` draws. The row's content is one 23dp line inside 8dp of padding
 * and a hairline, so the minimum is what the row actually measures and the
 * figure is exact rather than an estimate.
 *
 * It is stated because `FlatList` cannot open on the hour that stands without
 * knowing where the rows are.
 */
const HOUR_ROW_HEIGHT = tokens.touch.control;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // Where the list of hours stops, and why. `bodyMedium` in the secondary ink,
    // with the 8dp it leaves over the first row, which is the same pair the day
    // picker's own boundary sentence takes.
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
    // The list is fourteen rows, so it shrinks rather than running off the
    // bottom of a small screen.
    list: {
      flexShrink: 1,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The sheet, over the daily-message screen.
 *
 * @param props.hours - The hours the gardener may choose between, in clock order.
 * @param props.hour - The hour that stands, which the list opens on.
 * @param props.onPick - What choosing an hour does.
 * @param props.onDismiss - Closing it, which changes nothing further.
 * @returns The sheet.
 */
export function HourPickerSheet({
  hours,
  hour,
  onPick,
  onDismiss,
}: {
  readonly hours: readonly number[];
  readonly hour: number;
  readonly onPick: (hour: number) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const standing = hours.indexOf(hour);
  return (
    <SheetSurface dismissLabel={CLOSE_AND_KEEP_THE_HOUR} onDismiss={onDismiss}>
      <Text style={styles.heading}>{WHEN_IT_ARRIVES}</Text>
      <Text style={styles.boundary}>{hourBoundLine(hours)}</Text>
      <FlatList
        data={hours}
        getItemLayout={(_, index) => ({
          index,
          length: HOUR_ROW_HEIGHT,
          offset: HOUR_ROW_HEIGHT * index,
        })}
        // A gardener whose hour is the first one is already looking at it, and
        // asking a list to scroll to its own head is what makes React Native
        // warn about an index it has not measured.
        initialScrollIndex={standing > 0 ? standing : undefined}
        keyExtractor={(item) => String(item)}
        renderItem={({ item, index }) => (
          <PickRow
            divided={index > 0}
            label={hourLabel(item)}
            onPress={() => {
              onPick(item);
            }}
            selected={item === hour}
          />
        )}
        style={styles.list}
      />
    </SheetSurface>
  );
}
