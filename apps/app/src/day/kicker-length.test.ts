import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import { weekdayName } from './calendar';
import { NOTHING_WRITTEN_DOWN, WEATHER_TAGS, daysPastSentence, deadlineKicker } from './copy';

/**
 * The gate over the status kicker, which no other gate measures.
 *
 * `packages/task-engine/src/copy-length.test.ts` holds the headline and the card
 * body to their own caps, and it only sees what the engine's templates write.
 * The kicker is written by `./copy` instead, so until this file existed
 * `renderRule.kickerMaxChars` was honoured nowhere in the repository. It is the
 * same shape of gate for the same reason: a kicker is a sentence with slots and
 * its length is known only once the slots are filled.
 *
 * The cap is read from `@trellis/design-tokens` rather than restated, so moving
 * it in the design system moves this gate with it.
 *
 * **The count is the cheap test and the rendered card is the real one.**
 * Measured in the day's own card at a 412dp screen, the words get 291.00dp,
 * which is the screen less `layout.screenGutter` each side, less the card's 4dp
 * status rule, its 1dp boundary and its 24dp of inset each side, less the 20dp
 * mark and the 8dp gap. Two 31-character forms of one sentence measured
 * 287.55dp and 287.84dp, both inside that box, and only the narrower of the two
 * took a second row. So a shape that passes here still has to be read off the
 * card before it ships.
 */

/** The cap every shape below has to clear. Settled at 31 on 15 August 2026. */
const KICKER_MAX_CHARS = tokens.renderRule.kickerMaxChars;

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

/** Every weekday, spelled the way a kicker spells one. */
function everyWeekday(): readonly string[] {
  return A_WHOLE_WEEK.map((date) => weekdayName(date));
}

/** Every word the product uses for weather that closes a window. */
function everyWeatherWord(): readonly string[] {
  return Object.values(WEATHER_TAGS).filter((word) => word !== undefined);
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
  return Array.from({ length: WIDEST_DAYS_PAST }, (_unused, index) =>
    daysPastSentence(index + 1),
  );
}

/** Every sentence the product can put over a task card on the day. */
function everyKicker(): readonly string[] {
  return [NOTHING_WRITTEN_DOWN, ...everyOverdueKicker(), ...everyDeadlineKicker()];
}

describe('every status kicker fits the cap the design system sets', () => {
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
    expect(swept).toContain('Frost before Thursday');
    expect(swept).toContain('Heat before Wednesday');
    expect(swept).toContain('Tomorrow is the last day');
    expect(swept).toContain('Any day up to Saturday');
    expect(swept).toContain('Any time within seven weeks');
  });

  it('leaves the longest shape room the words box can spare', () => {
    // The design system's own longest surviving form measures 27 characters and
    // 259.83dp in a 291.00dp box, which leaves 31.17dp free. Nothing here may
    // grow past that without the card being read again, so the sweep's own
    // longest is held to the same count. Several forms tie at it, which is why
    // this is a length rather than a sentence.
    const longest = Math.max(...everyKicker().map((phrase) => phrase.length));

    expect(longest).toBe('Any time within seven weeks'.length);
  });
});
