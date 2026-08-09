import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ForecastDay, UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import { longDate } from '../day/calendar';
import { weatherLine } from '../day/copy';
import { textStyle, useThemed } from '../theme';

/**
 * The header, which is a date rather than a title.
 *
 * A screen that titles itself with a data type reads as a to-do app, and the tab
 * already said the word Tasks. This says where you are in a season: the day, and
 * what the weather is doing in it.
 *
 * The system sets this surface in its serif, because it narrates. Source Serif 4
 * is not bundled yet and must never fall back to a system serif, so it takes the
 * nearest text step until `expo-font` carries the file. See `theme.ts`.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    date: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
    header: {
      gap: tokens.space['2xs'],
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.sm,
    },
    weather: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Draws the date header for the day being shown.
 *
 * @param props.date - The day, in `YYYY-MM-DD` form.
 * @param props.weather - That day's forecast row, or null where there is none.
 * @param props.units - The gardener's two unit settings, which the figure is written in.
 */
export function DateHeader({
  date,
  weather,
  units,
}: {
  readonly date: string;
  readonly weather: ForecastDay | null;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.header}>
      <Text style={styles.date}>{longDate(date)}</Text>
      {weather === null ? null : <Text style={styles.weather}>{weatherLine(weather, units)}</Text>}
    </View>
  );
}
