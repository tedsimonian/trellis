import { describe, expect, it } from 'vitest';

import { weatherTakesItsOwnRow, type DayBarWidths } from './day-bar';

/**
 * The bar's arrangement, against the figures `component-surfaces.html` measured.
 *
 * Every number here is the card's own, taken off its three drawn specimens at
 * the 360dp floor where the block is 320. Nothing is rounded and nothing is
 * approximated: a figure that moved would mean the card and this file had parted
 * company, which is the whole reason the arithmetic is a pure module.
 */

/** The block the card measures every specimen in, at the 360dp floor. */
const BLOCK_AT_THE_FLOOR = 320;

/** The widest block the bar is ever drawn in, since the container caps at 412. */
const BLOCK_AT_THE_WIDEST = 372;

/** The 36dp ring, and the 8dp gap on each side of the weather. */
const CONTROL = 36;
const GAP = 8;

/** What the card's own date sets at, and the widest one the product can write. */
const DATE_APRIL = 122.31;
const DATE_SEPTEMBER = 173.63;

/** The weather shapes the card measures, from the narrowest of them upward. */
const WEATHER_STILL = 63.09;
const WEATHER_CLOUDY = 83.28;
const WEATHER_OVERCAST = 96.08;
const WEATHER_FROST_C = 156.5;
const WEATHER_FROST_F = 158.48;

/** A bar with the card's fixed figures and the two strings under test. */
function bar(block: number, date: number, weather: number): DayBarWidths {
  return { block, control: CONTROL, date, gap: GAP, weather };
}

describe('the day bar holds one row where it can', () => {
  it('keeps the card own April date beside a sky word', () => {
    // 122.31 and 83.28 with the control and its two gaps is 257.59 of 320,
    // which the card calls what the bar does all season.
    expect(weatherTakesItsOwnRow(bar(BLOCK_AT_THE_FLOOR, DATE_APRIL, WEATHER_CLOUDY))).toBe(false);
  });

  it('keeps the widest date beside the widest sky word bar one', () => {
    // The widest date clears cloudy by 11.09dp.
    expect(weatherTakesItsOwnRow(bar(BLOCK_AT_THE_FLOOR, DATE_SEPTEMBER, WEATHER_CLOUDY))).toBe(
      false,
    );
  });

  it('keeps the widest date beside the narrowest shape there is, which is the wind', () => {
    // 173.63 and 63.09 with the control and its two gaps is 288.72 of 320, so it
    // clears the floor by 31.28dp. Counted over the 2562 date strings this
    // product can write, none takes a second line with the wind word.
    expect(weatherTakesItsOwnRow(bar(BLOCK_AT_THE_FLOOR, DATE_SEPTEMBER, WEATHER_STILL))).toBe(
      false,
    );
    // 237.40 of 320 beside the card's own date.
    expect(weatherTakesItsOwnRow(bar(BLOCK_AT_THE_FLOOR, DATE_APRIL, WEATHER_STILL))).toBe(false);
  });

  it('reads one row while nothing has been laid out yet', () => {
    // A block of nought is a bar that has not been measured, and one row is the
    // arrangement the first frame is least often wrong about.
    expect(weatherTakesItsOwnRow(bar(0, DATE_SEPTEMBER, WEATHER_FROST_C))).toBe(false);
  });
});

describe('the weather takes the row under the date where it will not fit', () => {
  it('moves the frost sentence under the card own date, in both scales', () => {
    // 330.81 of 320 in Celsius and 332.80 in Fahrenheit, so the reading a
    // gardener has does not rescue it.
    expect(weatherTakesItsOwnRow(bar(BLOCK_AT_THE_FLOOR, DATE_APRIL, WEATHER_FROST_C))).toBe(true);
    expect(weatherTakesItsOwnRow(bar(BLOCK_AT_THE_FLOOR, DATE_APRIL, WEATHER_FROST_F))).toBe(true);
  });

  it('moves the frost sentence under the widest date at the widest block there is', () => {
    // 382.13 of 372. A wider screen is not a way out of it: the block is capped
    // at 412 above the floor, so 372 is the widest this bar is ever drawn.
    expect(weatherTakesItsOwnRow(bar(BLOCK_AT_THE_WIDEST, DATE_SEPTEMBER, WEATHER_FROST_C))).toBe(
      true,
    );
  });

  it('moves the one sky combination that needs it, which is a September overcast', () => {
    // 321.70 of 320, over by 1.70, and the only one of the 2562 date strings
    // the product writes that a sky word cannot share a row with.
    expect(weatherTakesItsOwnRow(bar(BLOCK_AT_THE_FLOOR, DATE_SEPTEMBER, WEATHER_OVERCAST))).toBe(
      true,
    );
  });

  it('holds one row on the next widest month, which clears the same shape by 1.67dp', () => {
    // `Mon 10 November` at 170.25, so the September case is a measurement rather
    // than a month somebody guessed at.
    expect(weatherTakesItsOwnRow(bar(BLOCK_AT_THE_FLOOR, 170.25, WEATHER_OVERCAST))).toBe(false);
  });

  it('gives the row away only once it is genuinely full', () => {
    // Exactly full is still one row, and a hair over is two.
    const full = BLOCK_AT_THE_FLOOR - CONTROL - GAP * 2 - DATE_APRIL;

    expect(weatherTakesItsOwnRow(bar(BLOCK_AT_THE_FLOOR, DATE_APRIL, full))).toBe(false);
    expect(weatherTakesItsOwnRow(bar(BLOCK_AT_THE_FLOOR, DATE_APRIL, full + 0.01))).toBe(true);
  });
});
