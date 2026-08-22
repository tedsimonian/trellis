import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ForecastDay, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { longDate } from '../day/calendar';
import { weatherLine, type WeatherLine } from '../day/copy';
import { weatherTakesItsOwnRow } from '../day/day-bar';
import { SEASON_CONTROL_LABEL } from '../season/copy';
import { textStyle, useThemed } from '../theme';
import { FrostSentence } from './frost';
import { SEASON_RING_SIZE, SeasonButton } from './icons';

/**
 * The header, which is a date rather than a title.
 *
 * A screen that titles itself with a data type reads as a to-do app, and the tab
 * already said the word Tasks. This says where you are in a season: the day, and
 * what the weather is doing in it.
 *
 * The system sets this surface in its serif, because it narrates rather than
 * asking for anything, and the serif is bundled now: see `bundled-fonts.tsx`. The
 * step is `displayHeader`, read whole from the token document, whose stated use
 * is the header of a surface inside a screen and names this date in the words
 * that define it.
 *
 * That step arrived with version 2.2.0, which consolidated the display scale the
 * cards were drawing off. The mismatch this file used to record, where the cards
 * set their narrative headings a point or two off every step, is settled: the
 * scale now carries the sizes the cards draw, so the step and the card agree at
 * 22 and nothing here splits a difference.
 *
 * **One row where the three things fit it, and two where they do not.** That is
 * `.day .bar` on every screen card the design system draws: a row with the date
 * at its left, the weather pushed to the right of it, and the ringed control at
 * the end. `component-surfaces.html` settled the second row on 17 August 2026:
 * when the date, the weather and the control will not fit the block's width, the
 * date and the weather become a column and the control stays exactly where it
 * is. Every word is kept, nothing is shortened and nothing is dropped, and
 * `day/day-bar.ts` is the arithmetic that decides it.
 *
 * **The decision is made by measuring the two strings, never by a width.** Both
 * of them change length with the gardener's units and with the date itself, so a
 * breakpoint would be right for one reading and wrong for the other. The two
 * measured boxes below are what the strings actually set at on this handset, in
 * this palette, at this text size, and they carry the frost glyph where the day
 * has one because the glyph is part of what has to fit.
 *
 * **A day that goes below freezing is drawn as a frost rather than as a
 * figure.** The line names frost in words, takes the frost ink and carries the
 * frost glyph, because the number on its own cannot carry the warning: minus two
 * becomes 28 for a Fahrenheit reader and the alarm is gone with the minus sign.
 * That sentence is the one weather line long enough to want the second row most
 * of the year, and it is allowed to take it: the row grows and the date keeps
 * its step, because shrinking the header to fit a warning would be the warning
 * costing the gardener the thing it interrupts.
 */

/**
 * The height the day's own bar holds, in dp.
 *
 * `.day .bar` is `min-height: 42px`, which is what stops the row moving between
 * a day with a weather line and a day without one. It is not a touch step: the
 * only target in the row is the ringed control, which carries its own floor.
 */
export const DAY_BAR_MIN_HEIGHT = 42;

/**
 * The gap the bar puts on each side of the weather, in dp.
 *
 * `.day .bar` is `gap: 8px`, which is `space.xs` on the scale. It is stated here
 * rather than taken from the row's own style because it is a term in the fit:
 * the card's 321.70dp is the widest date at 173.63, the widest sky shape at
 * 96.08, this gap twice and the 36dp control.
 */
const DAY_BAR_GAP = tokens.space.xs;

/**
 * The gap between the date and the weather once they are a column, in dp.
 *
 * `.day .bar.stacked .col` is `gap: 2px`. Two is off the spacing scale entirely,
 * whose smallest step is four, so it is taken as the card draws it: the card's
 * own 66.14dp bar is a 28dp date over a 20.14dp weather line with exactly this
 * between them, and rounding it onto a step the system did not use would move a
 * figure the card measured.
 */
const STACKED_LINE_GAP = 2;

/**
 * How a test is the layout pass this bar waits on.
 *
 * The arrangement is decided from three measurements the platform makes, and a
 * test has no platform: it has to send the widths itself, which is the same
 * thing `season-sheet.tsx` does for the height the sheet travels. The two
 * measured boxes carry an id because they are hidden from every query by
 * design, and the bar carries one because the block is its own width rather
 * than anything drawn inside it.
 */
export const DAY_BAR_ID = 'day-bar';
export const DAY_BAR_DATE_MEASURE_ID = 'day-bar-date-measure';
export const DAY_BAR_WEATHER_MEASURE_ID = 'day-bar-weather-measure';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The whole bar. `.day .bar`: the three things on one line, the ring at the
    // end of it, and the gap the card sets between them. This is the box the
    // block width is measured off, so the gutter sits on the header around it.
    bar: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: DAY_BAR_GAP,
      minHeight: DAY_BAR_MIN_HEIGHT,
      paddingVertical: tokens.space.sm,
    },
    // `.day .bar.stacked .col`: the date over the weather, both on the date's
    // own left edge, with the control still standing beside the pair.
    column: {
      flexGrow: 1,
      flexShrink: 1,
      gap: STACKED_LINE_GAP,
      minWidth: 0,
    },
    // The date keeps its step and gives way to nothing, which is why it does not
    // shrink. `.day .bar .d` is `white-space: nowrap` for the same reason.
    date: {
      ...textStyle('displayHeader'),
      color: color('text.primary', scheme),
      flexShrink: 0,
    },
    header: {
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // What the two strings set at, drawn where nothing can see them and nothing
    // can reach them. They are the same components the bar draws, so a frost
    // line is measured with its glyph and every figure is measured in the
    // gardener's own units. A box each, sized to its content: the block is
    // always wider than either string, which the card proves by measuring the
    // narrower column against the widest of both.
    measured: {
      alignSelf: 'flex-start',
    },
    measurer: {
      left: 0,
      opacity: 0,
      position: 'absolute',
      top: 0,
    },
    // The weather takes whatever the date leaves and sits against the ring,
    // which is `margin-left: auto` on the card.
    weather: {
      alignItems: 'flex-end',
      flexGrow: 1,
      flexShrink: 1,
    },
    // `.day .bar.stacked .wx` drops that auto margin, so the second line starts
    // on the same left edge as the date above it.
    weatherStacked: {
      alignItems: 'flex-start',
    },
    // `text.secondary`, not `text.muted`. The design system's own sunlight
    // measurements certify `muted` on canvas for the `large` role alone, at 5.33
    // WCAG and 2.56 in bright overcast, and the floors for body text are 7 and
    // 2.6; this is 15px regular, which is body by any reading, and it is the
    // weather figure read outdoors, which is the exact case those measurements
    // exist for. `secondary` on canvas is certified for body and clears both.
    weatherText: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** What the bar has measured so far, in dp. Nought until the first layout. */
interface BarWidths {
  readonly block: number;
  readonly date: number;
  readonly weather: number;
}

/** Nothing measured yet, which the arithmetic reads as one row. */
const NOTHING_MEASURED: BarWidths = { block: 0, date: 0, weather: 0 };

/**
 * The three widths the arrangement is decided from, and the way to record one.
 *
 * A width that has not moved is not written back, because a layout pass that set
 * state on every frame would ask for another one. The setter takes the previous
 * value from React rather than from the render it was drawn in, which is the
 * rule every store in this app keeps: three parts are measured in one pass and
 * building each next value from the render's own snapshot would lose two of them.
 *
 * @returns The widths, and a handler-maker keyed on which part is being measured.
 */
function useBarWidths(): readonly [
  BarWidths,
  (part: keyof BarWidths) => (event: LayoutChangeEvent) => void,
] {
  const [widths, setWidths] = useState<BarWidths>(NOTHING_MEASURED);

  const measure =
    (part: keyof BarWidths) =>
    (event: LayoutChangeEvent): void => {
      const width = event.nativeEvent.layout.width;
      setWidths((current) => (current[part] === width ? current : { ...current, [part]: width }));
    };

  return [widths, measure] as const;
}

/**
 * The weather itself: a frost sentence where the day freezes, a plain line where
 * it does not, and nothing at all on a day the recording says nothing about.
 *
 * @param props.line - The day's weather as the copy writes it, or null.
 */
function WeatherContent({ line }: { readonly line: WeatherLine | null }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (line === null) return null;
  if (line.frost) return <FrostSentence sentence={line.sentence} />;
  return <Text style={styles.weatherText}>{line.sentence}</Text>;
}

/**
 * The same two strings, drawn where they cannot be seen, so the bar knows what
 * they set at.
 *
 * Hidden from the reader and from assistive technology both, because the bar
 * already states each of them once. It draws whatever the bar draws rather than
 * a plain copy of the words: a frost line is measured with its glyph in front of
 * it, which is part of what has to fit the row.
 *
 * @param props.date - The date, in the words the header writes it in.
 * @param props.line - The day's weather, or null.
 * @param props.measure - The handler-maker from `useBarWidths`.
 */
function BarMeasurer({
  date,
  line,
  measure,
}: {
  readonly date: string;
  readonly line: WeatherLine | null;
  readonly measure: (part: keyof BarWidths) => (event: LayoutChangeEvent) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={styles.measurer}
    >
      <View onLayout={measure('date')} style={styles.measured} testID={DAY_BAR_DATE_MEASURE_ID}>
        <Text style={styles.date}>{date}</Text>
      </View>
      <View
        onLayout={measure('weather')}
        style={styles.measured}
        testID={DAY_BAR_WEATHER_MEASURE_ID}
      >
        <WeatherContent line={line} />
      </View>
    </View>
  );
}

/**
 * Draws the date header for the day being shown.
 *
 * @param props.date - The day, in `YYYY-MM-DD` form.
 * @param props.weather - That day's forecast row, or null where there is none.
 * @param props.units - The gardener's two unit settings, which the figure is written in.
 * @param props.onOpenSeason - What the ringed control opens, which is the season sheet.
 */
export function DateHeader({
  date,
  weather,
  units,
  onOpenSeason,
}: {
  readonly date: string;
  readonly weather: ForecastDay | null;
  readonly units: UnitPreferences;
  readonly onOpenSeason: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [widths, measure] = useBarWidths();
  const line = weather === null ? null : weatherLine(weather, units);
  const written = longDate(date);
  const stacked = weatherTakesItsOwnRow({
    block: widths.block,
    control: SEASON_RING_SIZE,
    date: widths.date,
    gap: DAY_BAR_GAP,
    weather: widths.weather,
  });

  // The box that pushes the ring right is drawn whether or not there is a line
  // in it, because it is what holds the control against the trailing edge on a
  // day the recording says nothing about.
  const weatherBox = (
    <View style={stacked ? styles.weatherStacked : styles.weather}>
      <WeatherContent line={line} />
    </View>
  );

  return (
    <View style={styles.header}>
      <View onLayout={measure('block')} style={styles.bar} testID={DAY_BAR_ID}>
        <BarMeasurer date={written} line={line} measure={measure} />
        {stacked ? (
          <View style={styles.column}>
            <Text style={styles.date}>{written}</Text>
            {weatherBox}
          </View>
        ) : (
          <>
            <Text style={styles.date}>{written}</Text>
            {weatherBox}
          </>
        )}
        <SeasonButton label={SEASON_CONTROL_LABEL} onPress={onOpenSeason} />
      </View>
    </View>
  );
}
