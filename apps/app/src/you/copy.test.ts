import {
  NOTIFICATION_POLICY,
  TEMPERATURE_UNIT_VALUES,
  TIME_PERIOD_VALUES,
  TIME_UNIT_VALUES,
  UNIT_SYSTEM_VALUES,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  ACCOUNT,
  ALWAYS_ON,
  DAILY_MESSAGE,
  DELIVERY_TIME,
  DISPLAY,
  EVERY,
  FROST_WARNINGS,
  GARDEN,
  LESS_TIME,
  MEASUREMENTS,
  MORE_TIME,
  NOTIFICATIONS,
  NOTIFICATIONS_NONE_DELIVERED,
  NO_BUILD_NUMBER,
  NO_COMMIT,
  NO_EMAIL,
  OFF,
  ON,
  PERIOD_LABEL,
  PHONE_NOTIFICATIONS,
  PLANNED_A_WEEK_AT_A_TIME,
  TEMPERATURE,
  THEME,
  TIME_INVESTMENT,
  UNIT_LABEL,
  buildLine,
  changesItTo,
  commitLine,
  couldNotSaveSentence,
  couldNotSaveTimeInvestment,
  couldNotSaveUnitsSentence,
  hourBoundLine,
  hourLabel,
  investmentPhrase,
  zoneLine,
} from './copy';
import { CITY } from '../garden/copy';
import { settingValueLabel } from '../settings';
import { ACCOUNT_DEFAULT_REACH, CHOOSABLE_HOURS, MESSAGES_PER_DAY, type Reach } from './reach';

/**
 * What the You screen says, against the words `component-surfaces.html` draws.
 *
 * Every sentence here is built from a figure the product read rather than one it
 * chose, so each case states the figure and the sentence together. The delivery
 * hour is the one that has to be watched: the account is what decides it, so a
 * test that asserted the string would pass on a row that had stopped reading the
 * account at all.
 *
 * The names are held to three rules rather than to their own strings, because a
 * name is a wording anybody may improve and the rules are what the captain asked
 * for: state rather than ask, say it in nobody's voice, and leave the answer
 * room on the row.
 */

/** An account reached once a day at seven, which is what a new profile carries. */
const AT_SEVEN: Reach = { enabled: true, hourLocal: 7 };

/** The same account with the daily message switched off. */
const SWITCHED_OFF: Reach = { enabled: false, hourLocal: 7 };

describe('what the screen says about the garden’s own place', () => {
  it('names the zone and nothing else, because a zone is a name and not a measurement', () => {
    expect(zoneLine('8b')).toBe('Zone 8b');
    // The seeded garden is in Minneapolis, which the climate cell puts in 5a.
    expect(zoneLine('5a')).toBe('Zone 5a');
  });
});

/**
 * Every heading and every row name the tab draws.
 *
 * In the order it draws them, with one exception: the refusing heading is not a
 * fifth thing drawn after the fourth, it is what `Notifications` reads on a
 * phone that will let nothing through, so it stands in that heading's place
 * rather than at the end of the list.
 *
 * `NO_EMAIL` is here because it is a row's own name and not an answer: the
 * account row is named after the address the session carries, and this is what
 * it is called where there is none.
 */
const EVERY_NAME = [
  GARDEN,
  CITY,
  TIME_INVESTMENT,
  NOTIFICATIONS,
  NOTIFICATIONS_NONE_DELIVERED,
  PHONE_NOTIFICATIONS,
  DAILY_MESSAGE,
  DELIVERY_TIME,
  FROST_WARNINGS,
  DISPLAY,
  THEME,
  MEASUREMENTS,
  TEMPERATURE,
  ACCOUNT,
  NO_EMAIL,
];

describe('the names the tab draws', () => {
  it('states rather than asks, so no name is a question', () => {
    // The captain's playtest of 5 September 2026: "everything's asked as a
    // question. But it should just be straightforward." A label is a noun or a
    // short phrase, and a question mark anywhere in this list is the tab asking
    // again.
    for (const name of EVERY_NAME) {
      expect(name).not.toContain('?');
    }
  });

  it('speaks in nobody’s voice, so no name is about who is talking', () => {
    // Three of the four headings were the product's own first person until 6
    // September 2026, which is a claim about the speaker rather than a name for
    // what is under it.
    for (const name of EVERY_NAME) {
      expect(name.toLowerCase().split(/[^a-z]+/u)).not.toContain('i');
      expect(name.toLowerCase().split(/[^a-z]+/u)).not.toContain('my');
      expect(name.toLowerCase().split(/[^a-z]+/u)).not.toContain('your');
    }
  });

  it('gives every group a resting heading of one word', () => {
    // The heading each group is drawn under while nothing about the phone is
    // wrong. One of the four yields, and the case under this one is where that
    // exception is stated.
    for (const heading of [GARDEN, NOTIFICATIONS, DISPLAY, ACCOUNT]) {
      expect(heading.split(' ')).toHaveLength(1);
    }
  });

  it('yields to three words on the one heading that states a consequence', () => {
    // 6 September 2026. `Notifications` reads `Notifications, none delivered`
    // on a phone that will let nothing through, and the rule yields in that one
    // place because the alternative is a group of rows that reads as untrue:
    // the two answers under it are the gardener's own and are true as answers,
    // and a heading is what a whole group is read under.
    //
    // Three words is what the exception costs rather than a second rule, and
    // what really decides whether it fits is
    // `ui/every-settings-row-fits-one-line.test.ts`, which measures it against
    // the heading's own track rather than counting it.
    expect(NOTIFICATIONS_NONE_DELIVERED.split(' ')).toHaveLength(3);
  });

  it('names each row in no more than two words, so the answer has the rest of the row', () => {
    // A value stands to the right of the name on one line, and
    // `every-settings-row-fits-one-line.test.ts` is what measures that. This is the
    // cheap half of it: a name that has grown into a sentence has stopped being
    // a name.
    //
    // `NOTIFICATIONS_NONE_DELIVERED` is exempt by name rather than by the rule
    // being loosened for everything: it is a heading and not a row name, so
    // nothing stands beside it to leave room for, and it is the one heading the
    // case above yields for.
    for (const name of EVERY_NAME) {
      if (name === NOTIFICATIONS_NONE_DELIVERED) continue;
      expect(name.split(' ').length).toBeLessThanOrEqual(2);
    }
  });
});

describe('the answers a row states in place of a switch', () => {
  it('uses the platform’s own two words for a state', () => {
    // `component-surfaces.html`'s rule is values, not switches, and these are
    // the two words every other settings list states them in.
    expect(ON).toBe('On');
    expect(OFF).toBe('Off');
  });

  it('says what a press does, because a value alone does not', () => {
    // The three `Display` rows and the daily message step to the next value in
    // place, so they carry no chevron and nothing else on the row says a press
    // reaches anything.
    expect(changesItTo(OFF)).toBe('Changes it to Off');
    expect(changesItTo('Metric')).toBe('Changes it to Metric');
  });

  it('states the promise the smaller answer rests on as an answer of its own', () => {
    // `screens-daily-message.html` refuses a bare switch here because it would
    // "state one of the two answers and leave the gardener to work out the
    // other, and the other is the one that matters". So the other is a row.
    expect(ALWAYS_ON).toBe('Always on');
  });
});

describe('what the screen says about being reached', () => {
  it('names both ends of the hour list off the hours it actually offers', () => {
    // Read rather than written down, so a change to quiet hours cannot leave the
    // sentence describing a list that is no longer there.
    expect(hourBoundLine(CHOOSABLE_HOURS)).toBe(
      'Anything from 7:00 to 20:00. I stay quiet overnight.',
    );
    expect(hourBoundLine([9, 10, 11])).toBe('Anything from 9:00 to 11:00. I stay quiet overnight.');
  });

  it('refuses to state a bound for a list with no hours in it', () => {
    expect(() => hourBoundLine([])).toThrow(/no hours to offer/u);
  });

  it('names the answer the account still holds when a change did not land', () => {
    // The card's own rule for that card: it states what could not be done and
    // what is still true, and the mark below it has not moved.
    expect(couldNotSaveSentence(AT_SEVEN)).toBe(
      'You still get one message a day and nothing has changed. Try again.',
    );
    expect(couldNotSaveSentence(SWITCHED_OFF)).toBe(
      'You still get frost warnings only and nothing has changed. Try again.',
    );
  });

  it('names the answer rather than the row’s own two words', () => {
    // The row says `On` and `Off`, and a card reading *You still get on* would
    // be the sentence borrowing a word that only means anything beside a name.
    // So the sentence keeps the design system's own phrase for each answer.
    expect(couldNotSaveSentence(AT_SEVEN).toLowerCase()).toContain('one message a day');
    expect(couldNotSaveSentence(SWITCHED_OFF).toLowerCase()).toContain('frost warnings only');
  });
});

/** Both unit vocabularies crossed, which is every answer the two rows can hold. */
const EVERY_UNIT_ANSWER = UNIT_SYSTEM_VALUES.flatMap((length) =>
  TEMPERATURE_UNIT_VALUES.map((temperature) => ({ length, temperature })),
);

/** Every unit label a sentence names, in the order it names them. */
function namedIn(sentence: string): string[] {
  const labels = [...UNIT_SYSTEM_VALUES, ...TEMPERATURE_UNIT_VALUES].map(settingValueLabel);
  return labels
    .flatMap((label) => (sentence.includes(label) ? [{ label, at: sentence.indexOf(label) }] : []))
    .sort((one, other) => one.at - other.at)
    .map((found) => found.label);
}

describe('the card over the two unit rows', () => {
  it('names what both rows read when the account would not take the press', () => {
    // The same construction `component-surfaces.html` writes for its own
    // failure specimen, with this screen's answer in it. Both settings are
    // named because the pair goes to the account in one call, so naming the one
    // that was pressed would be true about one row and silent about the other.
    expect(couldNotSaveUnitsSentence({ length: 'metric', temperature: 'celsius' })).toBe(
      'You read Metric and Celsius here. Your account has not taken that yet, and I will keep offering it.',
    );
    expect(couldNotSaveUnitsSentence({ length: 'imperial', temperature: 'fahrenheit' })).toBe(
      'You read Imperial and Fahrenheit here. Your account has not taken that yet, and I will keep offering it.',
    );
  });

  it('states them in the rows’ own words, so the two cannot drift apart', () => {
    const mixed = { length: 'imperial', temperature: 'celsius' } as const;
    const sentence = couldNotSaveUnitsSentence(mixed);

    expect(sentence).toContain(settingValueLabel(mixed.length));
    expect(sentence).toContain(settingValueLabel(mixed.temperature));
  });

  it('never says the press went back, because it did not', () => {
    // The three sentences beside it belong to settings whose press is put back
    // where the account still has it, so *and nothing has changed* is a fact
    // those screens can see. A unit press is kept and stays owed, so the rows
    // read what the gardener pressed and the same clause here would be false.
    //
    // It names exactly the two answers the rows read and no third value, because
    // a second figure could only have come from somewhere this screen cannot
    // see, and it asks for no second press, because the app offers the one it
    // has again on its own.
    for (const stored of EVERY_UNIT_ANSWER) {
      const sentence = couldNotSaveUnitsSentence(stored);

      expect(sentence.toLowerCase()).not.toContain('nothing has changed');
      expect(sentence.toLowerCase()).not.toContain('try again');
      expect(namedIn(sentence)).toStrictEqual([
        settingValueLabel(stored.length),
        settingValueLabel(stored.temperature),
      ]);
    }
  });
});

describe('the words the Time investment view says', () => {
  it('says the whole answer in plain words, which is what the captain asked for', () => {
    // Their own three examples of 11 September 2026, word for word: "they can
    // input 10 minutes a week, 1 hour a day, 30 minutes bi-weekly, and so on".
    expect(investmentPhrase({ amount: 10, unit: 'minute', period: 'week' })).toBe(
      '10 minutes a week',
    );
    expect(investmentPhrase({ amount: 1, unit: 'hour', period: 'day' })).toBe('1 hour a day');
    expect(investmentPhrase({ amount: 30, unit: 'minute', period: 'every_two_weeks' })).toBe(
      '30 minutes every 2 weeks',
    );
  });

  it('agrees the noun with the figure standing in front of it', () => {
    // `timePhrase` is the one place in the app a count of time meets its noun,
    // so this is that agreement read through the phrase the row states.
    expect(investmentPhrase({ amount: 1, unit: 'minute', period: 'week' })).toBe('1 minute a week');
    expect(investmentPhrase({ amount: 2, unit: 'hour', period: 'year' })).toBe('2 hours a year');
  });

  it('says a period two ways, because one is pressed and the other is read', () => {
    // `a day` is what a sentence carries and `Every day` is what a gardener
    // presses, so neither can stand in for the other, and two controls reading
    // alike would be two ways to say one thing.
    for (const period of TIME_PERIOD_VALUES) {
      expect(PERIOD_LABEL[period]).not.toBe(EVERY[period]);
    }
    expect(new Set(TIME_PERIOD_VALUES.map((period) => PERIOD_LABEL[period])).size).toBe(
      TIME_PERIOD_VALUES.length,
    );
    expect(new Set(TIME_UNIT_VALUES.map((unit) => UNIT_LABEL[unit])).size).toBe(
      TIME_UNIT_VALUES.length,
    );
  });

  it('states the reading rather than the word the captain used for it', () => {
    // Bi-weekly means twice a week to some gardeners and every two weeks to
    // others, so the product says which it means and nobody has to guess.
    expect(PERIOD_LABEL.every_two_weeks).toBe('Every 2 weeks');
    expect(EVERY.every_two_weeks).toBe('every 2 weeks');
    for (const period of TIME_PERIOD_VALUES) {
      expect(PERIOD_LABEL[period].toLowerCase()).not.toContain('bi-weekly');
      expect(EVERY[period].toLowerCase()).not.toContain('bi-weekly');
    }
  });

  it('names the direction on the dial rather than a step of one', () => {
    // The counting panel's own labels are `One fewer` and `One more`, and both
    // are wrong here: this dial's minute step is five, so a press is five
    // minutes rather than one of anything.
    for (const label of [LESS_TIME, MORE_TIME]) {
      expect(label.toLowerCase().split(/[^a-z]+/u)).not.toContain('one');
    }
  });

  it('says where the plan cannot honestly act, in one sentence', () => {
    // The option stays on the view and this says what choosing it means, because
    // the gardener decides. One sentence, because a paragraph explaining a
    // control is what the captain's playtest of 5 September 2026 cut.
    expect(PLANNED_A_WEEK_AT_A_TIME.match(/\./gu)).toHaveLength(1);
    expect(PLANNED_A_WEEK_AT_A_TIME.endsWith('.')).toBe(true);
  });

  it('states the answer the account still holds where it would not take a change', () => {
    // The card's own construction with this setting's answer in it, which is the
    // shape `couldNotSaveSentence` beside it already draws.
    expect(couldNotSaveTimeInvestment({ amount: 30, unit: 'minute', period: 'week' })).toBe(
      'You still have 30 minutes a week and nothing has changed. Try again.',
    );
  });

  it('says it in the words the row and the view already say it in', () => {
    // A week the five bands could not have stated is exactly the week this view
    // was built to let somebody give, so a sentence built off a band would go
    // quiet on it.
    const stored = { amount: 12, unit: 'hour', period: 'month' } as const;

    expect(couldNotSaveTimeInvestment(stored)).toContain(investmentPhrase(stored));
  });
});

describe('where those two figures come from', () => {
  it('reads both off the policy the migration wrote its own defaults against', () => {
    // `0012_purpose_time_budget_and_reach.sql` defaults `digest_hour_local` to 7
    // because that is the hour quiet hours end on, and `daily_digest_enabled` to
    // true. Typing either into the app is how the screen and the schema come to
    // disagree without anything failing.
    expect(ACCOUNT_DEFAULT_REACH).toStrictEqual({
      enabled: true,
      hourLocal: NOTIFICATION_POLICY.quietHoursEndLocal,
    });
    expect(MESSAGES_PER_DAY).toBe(NOTIFICATION_POLICY.maxDigestsPerDay);
  });

  it('is the answer the row draws', () => {
    expect(ACCOUNT_DEFAULT_REACH.enabled ? ON : OFF).toBe(ON);
    expect(hourLabel(ACCOUNT_DEFAULT_REACH.hourLocal)).toBe('7:00');
  });
});

describe('the hours the daily message may be moved to', () => {
  it('offers every hour outside quiet hours, and no other', () => {
    // The same list the sweep sends against, so the screen cannot offer an hour
    // the server would then refuse to speak on.
    expect(CHOOSABLE_HOURS).toStrictEqual([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  });

  it('includes the hour a new account opens on', () => {
    expect(CHOOSABLE_HOURS).toContain(ACCOUNT_DEFAULT_REACH.hourLocal);
  });

  it('writes an hour the same way the row does', () => {
    // One helper, so the answer a gardener presses and the sentence the row
    // states afterwards cannot be written two different ways.
    expect(hourLabel(7)).toBe('7:00');
    expect(hourLabel(20)).toBe('20:00');
  });
});

describe('what the screen says about the build drawing it', () => {
  it('names the version code, because that is the number a build is listed under', () => {
    expect(buildLine('19')).toBe('Build 19');
  });

  it('abbreviates the commit to what a log prints, so the two can be matched by eye', () => {
    expect(commitLine('88f28ab5ea39108ade978de2d0d1adeedf0ece76')).toBe('From commit 88f28ab');
  });

  it('states the absence rather than going blank, as the address row already does', () => {
    // A line that simply empties reads as a screen that failed to load. Neither
    // figure is reachable in a browser, which is where the visual harness draws
    // this screen.
    expect(buildLine(null)).toBe(NO_BUILD_NUMBER);
    expect(commitLine(null)).toBe(NO_COMMIT);
  });
});
