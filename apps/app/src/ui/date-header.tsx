import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ForecastDay, UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import { longDate } from '../day/calendar';
import { weatherLine, type WeatherLine } from '../day/copy';
import { textStyle, useThemed } from '../theme';
import { FrostSentence } from './frost';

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
 *
 * **A day that goes below freezing is drawn as a frost rather than as a
 * figure.** The line names frost in words, takes the frost ink and carries the
 * frost glyph, because the number on its own cannot carry the warning: minus two
 * becomes 28 for a Fahrenheit reader and the alarm is gone with the minus sign.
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

/** The weather under the date, drawn as a frost when the day goes below freezing. */
function WeatherView({ line }: { readonly line: WeatherLine | null }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (line === null) return null;
  if (line.frost) return <FrostSentence sentence={line.sentence} />;
  return <Text style={styles.weather}>{line.sentence}</Text>;
}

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
  const line = weather === null ? null : weatherLine(weather, units);

  return (
    <View style={styles.header}>
      <Text style={styles.date}>{longDate(date)}</Text>
      <WeatherView line={line} />
    </View>
  );
}
