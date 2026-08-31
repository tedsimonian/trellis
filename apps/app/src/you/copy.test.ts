import { NOTIFICATION_POLICY, TEMPERATURE_UNIT_VALUES, UNIT_SYSTEM_VALUES } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  FROST_WARNINGS_ONLY,
  NOTIFICATIONS_ARE_OFF,
  NO_BUILD_NUMBER,
  NO_COMMIT,
  TURN_THEM_ON_IN_YOUR_PHONE_SETTINGS,
  WHENEVER_THEY_COME,
  buildLine,
  commitLine,
  couldNotSaveSentence,
  couldNotSaveUnitsSentence,
  digestCaption,
  digestLine,
  frostPromise,
  hourBoundLine,
  hourLabel,
  lastFrostLine,
  messagesPerDayLine,
  spacesLine,
  zoneLine,
} from './copy';
import { settingValueLabel } from '../settings';
import { ACCOUNT_DEFAULT_REACH, CHOOSABLE_HOURS, MESSAGES_PER_DAY, type Reach } from './reach';

/**
 * What the You screen says, against the words `component-surfaces.html` draws.
 *
 * Every sentence here is built from a figure the product read rather than one it
 * chose, so each case states the figure and the sentence together. The digest
 * row is the one that has to be watched: the design system draws it as "At 7:00"
 * and the account is what decides that hour, so a test that asserted the string
 * would pass on a row that had stopped reading the account at all.
 */

/** An account reached once a day at seven, which is what a new profile carries. */
const AT_SEVEN: Reach = { enabled: true, hourLocal: 7 };

/** The same account with the daily message switched off. */
const SWITCHED_OFF: Reach = { enabled: false, hourLocal: 7 };

/** A phone that will let the product's messages through, which is the resting state. */
const DELIVERS = true;

/** One that will not, which is the card's third row state. */
const REFUSED = false;

describe('what the screen says about the garden’s own place', () => {
  it('names the zone and nothing else, because a zone is a name and not a measurement', () => {
    expect(zoneLine('8b')).toBe('Zone 8b');
    // The seeded garden is in Minneapolis, which the climate cell puts in 5a.
    expect(zoneLine('5a')).toBe('Zone 5a');
  });

  it('hedges the frost date, because the figure behind it is a median of thirty years', () => {
    expect(lastFrostLine('12 April')).toBe('Last frost around 12 April');
  });

  it('counts the spaces in digits, as the garden’s own meta line does', () => {
    expect(spacesLine(8)).toBe('8 spaces');
  });

  it('says space rather than spaces where there is one', () => {
    // The garden the app opens on has exactly one, so this is the drawn case
    // rather than the edge case.
    expect(spacesLine(1)).toBe('1 space');
  });
});

describe('what the screen says about being reached', () => {
  it('states the count in words and the hour in digits', () => {
    expect(digestLine(AT_SEVEN, DELIVERS)).toBe('One message a day');
    expect(digestCaption(AT_SEVEN, DELIVERS)).toBe(
      'At 7:00, and frost warnings whenever they come',
    );
  });

  it('follows the account when the hour is not seven', () => {
    // The whole point of reading the column: a gardener who has moved their
    // digest to the evening must not be told it arrives in the morning.
    expect(digestCaption({ enabled: true, hourLocal: 19 }, DELIVERS)).toBe(
      'At 19:00, and frost warnings whenever they come',
    );
  });

  it('promises the frost warning in the same sentence as the cap', () => {
    // One message a day is a cap, and the frost interrupt is the one class
    // allowed through it. A row that stated the cap alone would be a lie about
    // what the product does.
    expect(digestCaption(AT_SEVEN, DELIVERS)).toContain('frost warnings whenever they come');
  });

  it('says messages rather than message if the budget ever rises', () => {
    expect(messagesPerDayLine(2)).toBe('Two messages a day');
  });

  it('changes both halves of the row when the daily message is off', () => {
    // `profiles.daily_digest_enabled` gates the digest and nothing else, so the
    // frost warning survives it. Both halves have to move together: a heading
    // that still counted messages under a caption promising only frost would
    // state two different products.
    expect(digestLine(SWITCHED_OFF, DELIVERS)).toBe(FROST_WARNINGS_ONLY);
    expect(digestCaption(SWITCHED_OFF, DELIVERS)).toBe(WHENEVER_THEY_COME);
  });

  it('names no hour at all with the daily message off, because there is not one', () => {
    expect(digestCaption(SWITCHED_OFF, DELIVERS)).not.toContain(':');
  });

  it('leads with the condition where the phone will let nothing through', () => {
    // `screens-daily-message.html`: what the app will do is nothing, so that is
    // the line the row leads with. A row headed `One message a day` over a phone
    // that will not deliver one is the row saying something that is not true.
    expect(digestLine(AT_SEVEN, REFUSED)).toBe(NOTIFICATIONS_ARE_OFF);
    expect(digestCaption(AT_SEVEN, REFUSED)).toBe(TURN_THEM_ON_IN_YOUR_PHONE_SETTINGS);
  });

  it('says the same thing whichever answer the account holds, because nothing arrives either way', () => {
    expect(digestLine(SWITCHED_OFF, REFUSED)).toBe(digestLine(AT_SEVEN, REFUSED));
    expect(digestCaption(SWITCHED_OFF, REFUSED)).toBe(digestCaption(AT_SEVEN, REFUSED));
  });
});

describe('what the screen behind that row says', () => {
  it('promises the frost warning under the answers, so the smaller one is safe', () => {
    expect(frostPromise(DELIVERS)).toBe(
      'A frost warning comes either way. It is the one thing that will not wait until the morning.',
    );
  });

  it('puts a condition in front of that promise rather than withdrawing it', () => {
    // The card: the promise is not true while nothing can be delivered, and the
    // second sentence is unchanged because it is still what a frost warning is.
    expect(frostPromise(REFUSED)).toBe(
      'Once notifications are on, a frost warning comes either way. ' +
        'It is the one thing that will not wait until the morning.',
    );
    expect(frostPromise(REFUSED)).toContain(
      'It is the one thing that will not wait until the morning.',
    );
  });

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

  it('states that answer in the row’s own words, so the two cannot drift apart', () => {
    expect(couldNotSaveSentence(AT_SEVEN).toLowerCase()).toContain(
      digestLine(AT_SEVEN, DELIVERS).toLowerCase(),
    );
    expect(couldNotSaveSentence(SWITCHED_OFF).toLowerCase()).toContain(
      FROST_WARNINGS_ONLY.toLowerCase(),
    );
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

  it('is the row the design system draws', () => {
    expect(digestLine(ACCOUNT_DEFAULT_REACH, DELIVERS)).toBe('One message a day');
    expect(digestCaption(ACCOUNT_DEFAULT_REACH, DELIVERS)).toBe(
      'At 7:00, and frost warnings whenever they come',
    );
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
    expect(digestCaption({ enabled: true, hourLocal: 20 }, DELIVERS)).toContain(hourLabel(20));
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
