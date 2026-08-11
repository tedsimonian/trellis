import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ForecastDay, UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import { longDate } from '../day/calendar';
import { weatherLine, type WeatherLine } from '../day/copy';
import { SEASON_CONTROL_LABEL } from '../season/copy';
import { textStyle, useThemed } from '../theme';
import { FrostSentence } from './frost';
import { SeasonButton } from './icons';

/**
 * The header, which is a date rather than a title.
 *
 * A screen that titles itself with a data type reads as a to-do app, and the tab
 * already said the word Tasks. This says where you are in a season: the day, and
 * what the weather is doing in it.
 *
 * The system sets this surface in its serif, because it narrates rather than
 * asking for anything, and the serif is bundled now: see `display-font.tsx`. The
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
 * **The way to the whole season sits here**, because the design system's own app
 * bar puts it here: a ringed glyph rather than a word, so the row can hold a
 * date and still fit. The weather stays on a line of its own underneath, which
 * is where this app already had it; a frost is named in words before it states
 * a figure, and that sentence does not fit beside a date on a phone.
 *
 * **A day that goes below freezing is drawn as a frost rather than as a
 * figure.** The line names frost in words, takes the frost ink and carries the
 * frost glyph, because the number on its own cannot carry the warning: minus two
 * becomes 28 for a Fahrenheit reader and the alarm is gone with the minus sign.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    date: {
      ...textStyle('displayHeader'),
      color: color('text.primary', scheme),
      flexGrow: 1,
      flexShrink: 1,
    },
    // The date and the way to the season share one line, which is what the ring
    // is a ring for.
    dateRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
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
  const line = weather === null ? null : weatherLine(weather, units);

  return (
    <View style={styles.header}>
      <View style={styles.dateRow}>
        <Text style={styles.date}>{longDate(date)}</Text>
        <SeasonButton label={SEASON_CONTROL_LABEL} onPress={onOpenSeason} />
      </View>
      <WeatherView line={line} />
    </View>
  );
}
