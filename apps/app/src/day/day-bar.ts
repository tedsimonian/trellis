/**
 * Whether the day bar holds its three things on one row, as arithmetic.
 *
 * `component-surfaces.html` settled the second row on 17 August 2026 and states
 * the rule as a measurement rather than as a width: the bar holds the date, the
 * weather and the season control, and when those will not fit the block's width
 * the date and the weather become a column while the control stays exactly where
 * it is. Every word is kept, nothing is shortened and nothing is dropped.
 *
 * **It is decided by measuring the two strings and never by a width
 * breakpoint.** The card's own React Native rule says so, and gives the reason:
 * both strings change length with the gardener's units and with the date itself,
 * so a breakpoint would be right for one reading and wrong for the other. A
 * Fahrenheit frost sentence is 158.48dp against a Celsius one at 156.50, and the
 * widest date the product writes is 173.63 against this card's own at 122.31.
 *
 * This is ordinary behaviour rather than an edge case. Counted over the 2562
 * date strings the product can write, the frost sentence takes the second row on
 * 78.3 per cent of them at the 360dp floor in Celsius and 79.8 in Fahrenheit,
 * and a wider screen is not a way out of it: the block is capped at 412, so at
 * the widest the bar is ever drawn it still takes the second row on 8.2 and 11.4
 * per cent. One sky combination needs it too, which is a September date against
 * `overcast`, and it takes the same second row rather than a rule of its own.
 *
 * Nothing ever needs a third row, which the card measures: the column is 276dp
 * at the floor, and the widest thing it has to hold is the widest date at
 * 173.63dp against the widest weather at 158.48dp.
 *
 * The figures are arguments rather than constants here, for the same reason
 * every generator rule takes the time as one: they are drawn figures and this is
 * the decision. `ui/date-header.tsx` is where each of them is named.
 */

/** Every width the day bar's arrangement is decided from, in dp. */
export interface DayBarWidths {
  /** The block the bar is drawn in, which is the container less nothing. */
  readonly block: number;
  /** What the date sets at, on one line. */
  readonly date: number;
  /** What the weather sets at, on one line, including the frost glyph where there is one. */
  readonly weather: number;
  /** The season control, which is a fixed ring and gives way to nothing. */
  readonly control: number;
  /** The gap the bar puts on each side of the weather. */
  readonly gap: number;
}

/**
 * Whether the weather takes the row under the date rather than sharing it.
 *
 * A block of nought is a bar that has not been laid out yet, and it answers one
 * row: that is what the bar does all season on every sky word, so it is the
 * arrangement the first frame is least often wrong about.
 *
 * @param widths - The block, the two measured strings, the control and the gap.
 * @returns True where the three will not fit one row, so the weather goes underneath.
 */
export function weatherTakesItsOwnRow(widths: DayBarWidths): boolean {
  if (widths.block <= 0) return false;
  const wanted = widths.date + widths.gap + widths.weather + widths.gap + widths.control;
  return wanted > widths.block;
}
