import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { CalendarDay, ForecastDay, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { longDate } from '../model/calendar';
import { SEASON_CONTROL_LABEL } from './copy';
import { weatherTakesItsOwnRow } from './day-bar';
import { weatherLine, type WeatherLine } from './weather';
import { textStyle, useThemed } from '../ui/theme';
import { FrostSentence } from './frost-text';
import { SeasonIcon } from '../ui/icons';
import { UpPill } from '../ui/app-bar';

const DAY_BAR_MIN_HEIGHT = 42;

const DAY_BAR_GAP = tokens.space.xs;

const STACKED_LINE_GAP = 2;

const DAY_BAR_ID = 'day-bar';
const DAY_BAR_DATE_MEASURE_ID = 'day-bar-date-measure';
const DAY_BAR_WEATHER_MEASURE_ID = 'day-bar-weather-measure';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    bar: {
      alignItems: 'center',
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: DAY_BAR_GAP,
      minHeight: DAY_BAR_MIN_HEIGHT,
      paddingVertical: tokens.space.sm,
    },
    control: {
      flexShrink: 0,
    },
    column: {
      flexGrow: 1,
      flexShrink: 1,
      gap: STACKED_LINE_GAP,
      minWidth: 0,
    },
    date: {
      ...textStyle('displayHeader'),
      color: color('text.primary', scheme),
      flexShrink: 1,
    },
    header: {
      paddingHorizontal: tokens.layout.screenGutter,
    },
    measured: {
      alignSelf: 'flex-start',
    },
    measurer: {
      left: 0,
      opacity: 0,
      position: 'absolute',
      top: 0,
    },
    weather: {
      alignItems: 'flex-end',
      flexGrow: 1,
      flexShrink: 1,
    },
    weatherStacked: {
      alignItems: 'flex-start',
    },
    weatherText: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

interface BarWidths {
  readonly block: number;
  readonly date: number;
  readonly weather: number;
  readonly control: number;
}

const NOTHING_MEASURED: BarWidths = { block: 0, date: 0, weather: 0, control: 0 };

/**
 * Measures each part of the date bar, and writes a width back only when it has moved, because an `onLayout` that always writes state renders into another layout pass.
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

function WeatherContent({ line }: { readonly line: WeatherLine | null }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (line === null) return null;
  if (line.frost) return <FrostSentence sentence={line.sentence} />;
  return <Text style={styles.weatherText}>{line.sentence}</Text>;
}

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

export function DateHeader({
  date,
  weather,
  units,
  onOpenSeason,
}: {
  readonly date: CalendarDay;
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
    control: widths.control,
    date: widths.date,
    gap: DAY_BAR_GAP,
    weather: widths.weather,
  });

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
        <View onLayout={measure('control')} style={styles.control}>
          <UpPill glyph={SeasonIcon} label={SEASON_CONTROL_LABEL} onPress={onOpenSeason} />
        </View>
      </View>
    </View>
  );
}
