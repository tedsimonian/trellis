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
 * **One row: the date, the weather and the way to the whole season.** That is
 * `.day .bar` on every screen card the design system draws, and the prototype's
 * own season screen with it: a 42dp row with the date at its left, the weather
 * pushed to the right of it, and the ringed control at the end. The weather sat
 * on a line of its own here until 2026-08-11, and it does not any more; the
 * ring is a ring rather than a word for exactly this reason, which is that the
 * row has to hold three things and still leave the date its size.
 *
 * **A day that goes below freezing is drawn as a frost rather than as a
 * figure.** The line names frost in words, takes the frost ink and carries the
 * frost glyph, because the number on its own cannot carry the warning: minus two
 * becomes 28 for a Fahrenheit reader and the alarm is gone with the minus sign.
 * That sentence is the one weather line long enough to need two lines beside a
 * long date, and it is allowed to take them: the row grows and the date keeps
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

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The date keeps its step and gives way to nothing, which is why it does not
    // shrink. `.day .bar .d` is `white-space: nowrap` for the same reason.
    date: {
      ...textStyle('displayHeader'),
      color: color('text.primary', scheme),
      flexShrink: 0,
    },
    // The whole header is the row. `.day .bar`: the three things on one line,
    // the ring at the end of it, and the gap the card sets between them.
    header: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
      minHeight: DAY_BAR_MIN_HEIGHT,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.sm,
    },
    // The weather takes whatever the date leaves and sits against the ring,
    // which is `margin-left: auto` on the card. It is the one thing in the row
    // that gives way, so a long frost sentence wraps rather than pushing the
    // control off the screen.
    weather: {
      alignItems: 'flex-end',
      flexGrow: 1,
      flexShrink: 1,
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
      textAlign: 'right',
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The weather beside the date, drawn as a frost when the day goes below freezing.
 *
 * The box is drawn whether or not there is a line in it, because it is what
 * holds the ring against the right edge. `.day .bar` does the same with two
 * rules, `margin-left:auto` on the weather and the same on the control for the
 * day the recording says nothing about.
 */
function WeatherView({ line }: { readonly line: WeatherLine | null }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.weather}>
      {line === null ? null : line.frost ? (
        <FrostSentence sentence={line.sentence} />
      ) : (
        <Text style={styles.weatherText}>{line.sentence}</Text>
      )}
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
  const line = weather === null ? null : weatherLine(weather, units);

  return (
    <View style={styles.header}>
      <Text style={styles.date}>{longDate(date)}</Text>
      <WeatherView line={line} />
      <SeasonButton label={SEASON_CONTROL_LABEL} onPress={onOpenSeason} />
    </View>
  );
}
