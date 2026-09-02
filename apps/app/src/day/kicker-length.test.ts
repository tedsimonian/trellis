import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import { weekdayName } from './calendar';
import {
  NOTHING_WRITTEN_DOWN,
  TODAY_IS_THE_LAST_DAY,
  TOMORROW_IS_THE_LAST_DAY,
  WEATHER_TAGS,
  daysPastSentence,
  deadlineKicker,
} from './copy';
import { KICKER_MAX_CHARS, KICKER_WORDS_BOX, WIDEST_KICKER } from './kicker-cap.test-helper';

/**
 * The gate over the status kicker, which no other gate measures.
 *
 * `packages/task-engine/src/copy-length.test.ts` holds the headline and the card
 * body to their own caps, and it only sees what the engine's templates write.
 * The kicker is written by `./copy` instead, so until this file existed no cap
 * over it was honoured anywhere in the repository. It is the same shape of gate
 * for the same reason: a kicker is a sentence with slots and its length is known
 * only once the slots are filled.
 *
 * **The cap is derived, and `./kicker-cap.test-helper.ts` is where from.** It
 * read `renderRule.kickerMaxChars` until 19 August 2026, and that token was 31,
 * which is more than the narrowest container the product draws can hold: the
 * words get 235.00dp there and 31 characters of the densest sentence the product
 * writes measure 268.51. A kicker that wrapped would push the job's own name
 * down the card, which is the whole reason `layout.containerMin` exists. Token
 * version 4.0.1 brought the published figure down to the derived 27 on 31 August
 * 2026, so the two now agree; the derivation is still what binds, because it is
 * the half that would move first if the container floor or the face changed.
 *
 * **The count is the cheap test and the rendered card is the real one.** Every
 * figure quoted here was measured in headless Chrome on 19 August 2026, against
 * the Roboto file the visual harness pins and inside a replica of the card's own
 * box. A shape that passes here still has to be read off the card before it
 * ships.
 *
 * Two figures the design system publishes about this line do not reproduce, and
 * both are named rather than followed. Its dp measurements were taken in the
 * wrong face, which its own screen-size card says of the whole bundle, and its
 * prose puts 24dp of inset each side on the task card where `ds-shared.css`
 * draws 16 and this app draws `space.md`. Correcting the cards is firstmate's.
 */

/**
 * One whole week of dates, Sunday to Saturday.
 *
 * Any week would do. It is dates rather than day names so that the sweep spells
 * each one through `weekdayName`, which is what a kicker itself calls: a change
 * to how the product spells a day then moves this gate with it.
 */
const A_WHOLE_WEEK = [
  '2026-08-16',
  '2026-08-17',
  '2026-08-18',
  '2026-08-19',
  '2026-08-20',
  '2026-08-21',
  '2026-08-22',
] as const;

/** How many days a week has, which is what a span of a fortnight or more counts in. */
const DAYS_IN_THE_WEEK = 7;

/**
 * The widest slack a span-shaped kicker is swept at, in whole days.
 *
 * A month covers every window bound the engine sets: the longest is
 * `sow.direct` at 21 days, and the sweep runs past it so a widened bound cannot
 * quietly walk out of the box.
 */
const WIDEST_SLACK_DAYS = 31;

/**
 * The widest count the weeks shape is swept at.
 *
 * A count is prose up to nine and digits from ten, and "seven" is the longest of
 * those words, so every count past ten is shorter than one already swept. Twenty
 * is well clear of that turn.
 */
const WIDEST_WEEKS = 20;

/**
 * The widest count the overdue shape is swept at, in whole days.
 *
 * The design system counts this shape at a two-digit count, which is where it
 * measures 24 characters. Three digits would still be inside the cap, and a job
 * open for a hundred days is a record the product does not have.
 */
const WIDEST_DAYS_PAST = 99;

/**
 * The narrowest count the overdue shape is swept at, in whole days.
 *
 * Nought, which is the day the window itself closed and the count the sentence
 * used to floor away. It is swept from here rather than from one so that the
 * shape written for it is inside the cap like every other.
 */
const NARROWEST_DAYS_PAST = 0;

/** Every weekday, spelled the way a kicker spells one. */
function everyWeekday(): readonly string[] {
  return A_WHOLE_WEEK.map((date) => weekdayName(date));
}

/** Every word the product uses for weather that closes a window. */
function everyWeatherWord(): readonly string[] {
  return Object.values(WEATHER_TAGS);
}

/** Every phrase `deadlineKicker` can write, at every slack and every weekday. */
function everyDeadlineKicker(): readonly string[] {
  const weekdays = everyWeekday();
  const weathers: readonly (string | null)[] = [null, ...everyWeatherWord()];
  const slacks = [
    ...Array.from({ length: WIDEST_SLACK_DAYS + 1 }, (_unused, days) => days),
    ...Array.from({ length: WIDEST_WEEKS }, (_unused, index) => (index + 1) * DAYS_IN_THE_WEEK),
  ];
  return weekdays.flatMap((day) =>
    weathers.flatMap((weather) => slacks.map((days) => deadlineKicker(days, day, weather))),
  );
}

/** Every phrase `daysPastSentence` can write. */
function everyOverdueKicker(): readonly string[] {
  const counts = WIDEST_DAYS_PAST - NARROWEST_DAYS_PAST + 1;
  return Array.from({ length: counts }, (_unused, index) =>
    daysPastSentence(index + NARROWEST_DAYS_PAST),
  );
}

/** Every sentence the product can put over a task card on the day. */
function everyKicker(): readonly string[] {
  return [NOTHING_WRITTEN_DOWN, ...everyOverdueKicker(), ...everyDeadlineKicker()];
}

describe('every status kicker fits the room the card has for it', () => {
  it('holds every shape at every slot it takes', () => {
    const over = everyKicker().filter((phrase) => phrase.length > KICKER_MAX_CHARS);

    expect(over).toEqual([]);
  });

  it('sweeps every shape the six statuses write, and no fewer', () => {
    // The sweep is only a gate while it covers all six. A shape that stopped
    // being produced, or one added without being swept, is the way a cap goes
    // quiet, so the shapes themselves are named here.
    const swept = new Set(everyKicker());

    expect(swept).toContain('Nothing written down');
    expect(swept).toContain('Still open, 2 days past');
    expect(swept).toContain('Still open, closed today');
    expect(swept).toContain('Frost, up to Thursday');
    expect(swept).toContain('Heat, up to Wednesday');
    expect(swept).toContain('Frost, last day for it');
    expect(swept).toContain('Heat, last day for it');
    expect(swept).toContain('Tomorrow is the last day');
    expect(swept).toContain('Any day up to Saturday');
    expect(swept).toContain(WIDEST_KICKER.phrase);
  });

  it('never writes a last-day shape with no weather on it for a weather job', () => {
    // The defect this pair was written for. A frost card's window is at most a
    // few nights long, so it spends its last day at nought slack, and the two
    // last-day shapes carry no weather at all: the flake was left to carry the
    // whole difference between frost and heat, which is exactly what
    // `component-status-line.html` says a glyph may never be asked to do.
    const lastDayShapes = new Set([TODAY_IS_THE_LAST_DAY, TOMORROW_IS_THE_LAST_DAY]);
    const atTheDeadline = everyWeatherWord().flatMap((weather) =>
      everyWeekday().map((day) => deadlineKicker(0, day, weather)),
    );

    expect(atTheDeadline.filter((phrase) => lastDayShapes.has(phrase))).toEqual([]);
    expect(
      atTheDeadline.every((phrase) => everyWeatherWord().some((word) => phrase.startsWith(word))),
    ).toBe(true);
  });

  it('is capped at exactly what the product writes, which is 27', () => {
    // The two figures meet here. The longest sentence the product can put over a
    // card is 27 characters, and 27 is also the most the narrowest container can
    // hold, so the cap is the product's own copy rather than a margin over it.
    // Several forms tie at 27, which is why this is a length rather than a
    // sentence.
    const longest = Math.max(...everyKicker().map((phrase) => phrase.length));

    expect(KICKER_MAX_CHARS).toBe(27);
    expect(longest).toBe(KICKER_MAX_CHARS);
  });

  it('leaves the widest sentence 16.72dp of the 235.00dp box', () => {
    // The margin the acceptance rests on, stated rather than implied. 218.28dp
    // in 235.00dp, both measured on the pinned face at the container floor,
    // which is the narrowest box the words are ever drawn in. At the narrowest
    // phone the app is checked at the same sentence has 36.72dp to spare.
    expect(KICKER_WORDS_BOX).toBe(235);
    expect(KICKER_WORDS_BOX - WIDEST_KICKER.dp).toBeCloseTo(16.72, 2);
  });

  it('sits inside the cap the design system publishes', () => {
    // The token is a ceiling this has to stay within rather than the figure to
    // write to: it published 31 until token version 4.0.1 on 31 August 2026, and
    // the card cannot hold 31. It publishes the derived 27 now, so the two meet
    // exactly and this holds at equality. If the design system ever comes down
    // past the derived figure it is the design system that binds, and this fails
    // rather than going quiet.
    expect(KICKER_MAX_CHARS).toBeLessThanOrEqual(tokens.renderRule.kickerMaxChars);
  });
});
