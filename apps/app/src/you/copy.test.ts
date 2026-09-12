import {
  defaultUnitPreferences,
  NOTIFICATION_KIND_VALUES,
  NOTIFICATION_POLICY,
  TEMPERATURE_UNIT_VALUES,
  TIME_PERIOD_VALUES,
  TIME_UNIT_VALUES,
  UNIT_SYSTEM_VALUES,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  ACCOUNT,
  ACCOUNT_TITLE,
  COULD_NOT_SAVE_NOTIFICATIONS,
  DELIVERY_TIME,
  DISPLAY,
  EVERY,
  GARDEN,
  LESS_TIME,
  MEASUREMENTS,
  MESSAGES,
  MORE_TIME,
  NONE_DELIVERED,
  NOTIFICATIONS,
  NOTIFICATIONS_NONE_DELIVERED,
  NOTIFICATION_KIND_LABEL,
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
  YOU_TITLE,
  buildLine,
  changesItTo,
  commitLine,
  couldNotSaveTimeInvestment,
  couldNotSaveUnitsSentence,
  hourBoundLine,
  hourLabel,
  investmentPhrase,
  zoneLine,
} from './copy';
import { containerList, containerScreen } from '../garden/containers';
import {
  CITY,
  CONTAINER,
  CONTAINERS,
  CONTENTS,
  ENVIRONMENT,
  GREENHOUSE,
  RESTING,
  RESTING_AND_REMOVING,
  SETTINGS,
  SIZE,
  SUN,
} from '../garden/copy';
import { gardenSpaceOf } from '../garden/garden.test-helper';
import { spaceSettings } from '../garden/space-settings';
import { settingValueLabel } from '../settings';
import { ACCOUNT_DEFAULT_REACH, CHOOSABLE_HOURS, wants } from './reach';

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
  MESSAGES,
  NONE_DELIVERED,
  PHONE_NOTIFICATIONS,
  DELIVERY_TIME,
  ...NOTIFICATION_KIND_VALUES.map((kind) => NOTIFICATION_KIND_LABEL[kind]),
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

/**
 * Every screen title this product writes down, across every settings surface it
 * draws rather than on the You tab alone.
 *
 * A title is held to the same three rules the names above are, because a title
 * is a name for a screen exactly as a row name is a name for a row, and the
 * gardener meets the two of them one press apart.
 *
 * They were in no list at all until the captain's playtest of 11 September 2026,
 * which is how `Your city` shipped over the row named `City`: it broke the rule
 * that a name speaks in nobody's voice, and nothing could see it, because the
 * list above holds rows and headings and had never held a title.
 *
 * The same playtest is why the list reaches outside the You tab: "Keep setting
 * headers simple and concise for example 'Environment'. Do this for all settings
 * headers going forward, even outside of the garden space." So the four the
 * garden's own settings surfaces name themselves with are here beside the tab's
 * four, and the rule is kept rather than remembered.
 *
 * A title a gardener typed is not in it and cannot be: the bar over a bed's own
 * settings carries the bed's own name, and the bar over one container carries
 * the container's label, so what this list holds is every title the product
 * chose for itself. `SETTINGS` and `CONTAINERS` are what those same two bars
 * read where the bed cannot be found at all, which is a title a gardener really
 * meets.
 *
 * `CITY` appears in both lists on purpose and is not a second constant. It is
 * `garden/copy.ts`'s one home for the word, read there as the row name and here
 * as the title of the screen that row opens, which is what makes the header
 * matching the row a property rather than two strings that happen to agree.
 *
 * `MESSAGES` is in both lists for that same reason, and it is the notifications
 * view's title as well as the row that opens it. The view is titled after the
 * row rather than after the `Notifications` heading over that row, because a
 * screen titled for the group it sits in is the same mistake `Your city` was:
 * the gardener presses one word and arrives at another.
 *
 * `TIME_INVESTMENT` is the third of them, and it is the same rule once more:
 * the view that row opens states how much time the gardener will give, and it
 * is titled with the row's own words rather than with a shorter name for the
 * same thing.
 *
 * `SUN` and `RESTING` are that same shape one level down, with the departure
 * `SETTINGS` and `CONTAINERS` already make: what each titles is the bar over what
 * the row opens where the bed cannot be found, because every live bar under the
 * gear carries a name the gardener typed. So every garden title in this list is a
 * word the product chose for itself, and there is no title in it that a gardener
 * wrote.
 */
const EVERY_SCREEN_TITLE = [
  YOU_TITLE,
  CITY,
  TIME_INVESTMENT,
  ACCOUNT_TITLE,
  MESSAGES,
  SETTINGS,
  CONTAINERS,
  SUN,
  RESTING,
];

describe('the titles the screens are drawn under', () => {
  it('states rather than asks, so no title is a question', () => {
    for (const title of EVERY_SCREEN_TITLE) {
      expect(title).not.toContain('?');
    }
  });

  it('speaks in nobody’s voice, so no title is about who is talking', () => {
    // `Your city` is what this case was written against: the screen the city
    // row opens was titled after the gardener rather than after the thing, and
    // the row that opened it was not.
    for (const title of EVERY_SCREEN_TITLE) {
      expect(title.toLowerCase().split(/[^a-z]+/u)).not.toContain('i');
      expect(title.toLowerCase().split(/[^a-z]+/u)).not.toContain('my');
      expect(title.toLowerCase().split(/[^a-z]+/u)).not.toContain('your');
    }
  });

  it('names the thing in no more than two words', () => {
    for (const title of EVERY_SCREEN_TITLE) {
      expect(title.split(' ').length).toBeLessThanOrEqual(2);
    }
  });

  it('titles a screen with the same word as the row that opens it', () => {
    // The city row and the city screen are one name read twice rather than two
    // strings kept in step by hand, which is the rule `CITY`'s own docblock in
    // `garden/copy.ts` states.
    expect(EVERY_NAME).toContain(CITY);
    expect(EVERY_SCREEN_TITLE).toContain(CITY);
    expect(EVERY_SCREEN_TITLE).toContain(ACCOUNT_TITLE);
    expect(ACCOUNT_TITLE).toBe(ACCOUNT);
    expect(EVERY_NAME).toContain(MESSAGES);
    expect(EVERY_SCREEN_TITLE).toContain(MESSAGES);
    expect(EVERY_NAME).toContain(TIME_INVESTMENT);
    expect(EVERY_SCREEN_TITLE).toContain(TIME_INVESTMENT);
  });

  it('keeps that property on the garden’s own settings rows too', () => {
    // Read off the screen rather than off a second list of strings. What each of
    // these two titles is the bar over what the row opens where the bed cannot be
    // found, which is the one title on that road the product writes itself, so
    // renaming the row renames that bar with it.
    const rows = spaceSettings(BACK_BEDS, TWO_SPACES).flatMap((group) => group.rows);
    const named = rows.map((row) => row.label);

    expect(named).toContain(SUN);
    expect(named).toContain(RESTING);
    expect(EVERY_SCREEN_TITLE).toContain(SUN);
    expect(EVERY_SCREEN_TITLE).toContain(RESTING);
  });
});

/**
 * A bed under the open sky, and the same garden's greenhouse.
 *
 * Two rather than one because the fitted group is drawn under glass alone, so a
 * sweep over a single bed would never see `Greenhouse` at all.
 */
const BACK_BEDS = gardenSpaceOf({
  id: 'space-1',
  name: 'Back beds',
  containers: [
    { id: 'bed', label: 'Two raised beds', quantity: 2 },
    { id: 'pots', kind: 'pot', label: 'Three pots', quantity: 3 },
  ],
});

/** The same garden's greenhouse, which is the one space the fitted group is drawn on. */
const GLASSHOUSE = gardenSpaceOf({
  id: 'space-2',
  name: 'The greenhouse',
  exposure: 'greenhouse',
  containers: [{ id: 'bench', kind: 'pot', label: 'A bench' }],
});

/** A garden of two spaces, so the removal row is a control rather than a statement. */
const TWO_SPACES = 2;

/** The gardener's two unit settings, which the size rows are drawn in. */
const METRIC = defaultUnitPreferences('DE');

/**
 * Every heading a settings surface in this product draws a group under.
 *
 * The captain's rule of 11 September 2026, said about the one heading they met
 * and meant for all of them: "The 'What I plan this bed against' is hard to
 * read. Keep setting headers simple and concise for example 'Environment'. Do
 * this for all settings headers going forward, even outside of the garden
 * space."
 *
 * So the rule is one sweep rather than one correction. The four the You tab
 * draws are first, in the order it draws them and with the refusing heading
 * standing in `Notifications`' own place, then the one the view behind
 * `Messages` draws, then the four a bed's own settings draw, then the two a
 * container's own screen adds to them.
 *
 * The list is what the rules below are stated against and `the headings a real
 * settings screen draws` is what stops it going stale: that case builds the
 * screens and refuses any heading this list does not hold, so a group added
 * tomorrow is covered on the day it lands rather than on the day somebody
 * remembers to add it here.
 *
 * `NONE_DELIVERED` is the one entry that case cannot reach, and that is a fact
 * about where it is decided rather than an exemption: the notifications view
 * chooses between a headed group and a bare one inside
 * `screens/notification-settings-screen.tsx`, so there is no pure module to
 * build it from. It is held to all three rules here all the same.
 */
const EVERY_SETTINGS_HEADING = [
  GARDEN,
  NOTIFICATIONS,
  NOTIFICATIONS_NONE_DELIVERED,
  NONE_DELIVERED,
  DISPLAY,
  ACCOUNT,
  ENVIRONMENT,
  CONTENTS,
  GREENHOUSE,
  RESTING_AND_REMOVING,
  CONTAINERS,
  CONTAINER,
  SIZE,
];

/**
 * The three headings that are more than one word, each for a reason of its own.
 *
 * `NOTIFICATIONS_NONE_DELIVERED` is what `Notifications` reads on a phone that
 * will let nothing through, which is a consequence rather than a subject, and
 * the case above states what that costs. `NONE_DELIVERED` is that same fact
 * said again inside the view that row opens, where the bar has already said the
 * subject, so what is left is the consequence alone and there is no one-word
 * form of it. `RESTING_AND_REMOVING` names two acts rather than one subject,
 * and the two really are one group: they are what stops a bed being planned
 * for, in the order of how much each takes.
 *
 * All three are exempt by name rather than by the rule being loosened, because
 * the exemption is the point rather than a convenience.
 */
const MORE_THAN_ONE_WORD = [NOTIFICATIONS_NONE_DELIVERED, NONE_DELIVERED, RESTING_AND_REMOVING];

describe('the headings every settings surface draws', () => {
  it('states rather than asks, so no heading is a question', () => {
    for (const heading of EVERY_SETTINGS_HEADING) {
      expect(heading).not.toContain('?');
    }
  });

  it('speaks in nobody’s voice, so no heading is about who is talking', () => {
    // `What I plan this bed against` is what this case was written against: the
    // first group of a bed's own settings was the product's own first person
    // until 11 September 2026, and it was the screen's own title as well.
    for (const heading of EVERY_SETTINGS_HEADING) {
      expect(heading.toLowerCase().split(/[^a-z]+/u)).not.toContain('i');
      expect(heading.toLowerCase().split(/[^a-z]+/u)).not.toContain('my');
      expect(heading.toLowerCase().split(/[^a-z]+/u)).not.toContain('your');
    }
  });

  it('says it in one word, apart from the three that are named here', () => {
    for (const heading of EVERY_SETTINGS_HEADING) {
      if (MORE_THAN_ONE_WORD.includes(heading)) continue;
      expect(heading.split(' ')).toHaveLength(1);
    }
  });

  it('draws no heading this list does not hold', () => {
    // The half that keeps the list honest. Both shapes of the garden's own
    // settings are built and every heading they draw is read back, so a group
    // added under a heading nobody held to the rule fails here.
    const drawn = [
      ...spaceSettings(BACK_BEDS, TWO_SPACES),
      ...spaceSettings(GLASSHOUSE, TWO_SPACES),
      ...BACK_BEDS.containers.flatMap((container) => containerScreen(BACK_BEDS, container, METRIC)),
    ].map((group) => group.heading);

    for (const heading of [...drawn, containerList(BACK_BEDS, METRIC).heading]) {
      expect(EVERY_SETTINGS_HEADING).toContain(heading);
    }
  });

  it('really draws the fitted group, so the greenhouse heading is measured', () => {
    // The case above only refuses a heading it sees, so it says nothing about a
    // heading no fixture reaches. This is what proves the glasshouse above is
    // carrying its weight.
    const under = spaceSettings(GLASSHOUSE, TWO_SPACES).map((group) => group.heading);

    expect(under).toContain(GREENHOUSE);
    expect(spaceSettings(BACK_BEDS, TWO_SPACES).map((group) => group.heading)).not.toContain(
      GREENHOUSE,
    );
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

  it('names every kind of notification, whatever the catalogue holds', () => {
    // The table is total over the vocabulary, so a kind added to
    // `data/enums/notification_kind.yaml` cannot reach the view unnamed. This
    // is the run-time half of that, because widening the annotation would get
    // an unnamed kind past the compiler.
    for (const kind of NOTIFICATION_KIND_VALUES) {
      expect(NOTIFICATION_KIND_LABEL[kind]).toBeTruthy();
    }
  });

  it('states no answer on a kind’s own name, because the row states one beside it', () => {
    // `Frost warnings` read `Always on` until 11 September 2026, because
    // nothing could change it. Every kind is the gardener's to answer now, so
    // the name is a name and `On` or `Off` is what stands beside it.
    for (const kind of NOTIFICATION_KIND_VALUES) {
      const words = NOTIFICATION_KIND_LABEL[kind].toLowerCase().split(' ');
      expect(words).not.toContain(ON.toLowerCase());
      expect(words).not.toContain(OFF.toLowerCase());
    }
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

  it('says the answers are as they were when a change did not land', () => {
    // The card's own rule for that card: it states what could not be done and
    // what is still true, and the rows below it have not moved.
    expect(COULD_NOT_SAVE_NOTIFICATIONS).toBe(
      'Your notifications are still as they were. Try again.',
    );
  });

  it('names no kind, because one write carries every answer at once', () => {
    // `set_notification_preferences` takes every answer in one call, so a
    // sentence naming one kind would be true about one row and silent about the
    // others, and naming them all would grow a clause per kind added to the
    // catalogue.
    for (const kind of NOTIFICATION_KIND_VALUES) {
      expect(COULD_NOT_SAVE_NOTIFICATIONS.toLowerCase()).not.toContain(
        NOTIFICATION_KIND_LABEL[kind].toLowerCase(),
      );
    }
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
    // shape `couldNotSaveUnitsSentence` beside it already draws.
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
    // because that is the hour quiet hours end on. Nothing is said about any
    // kind, because `0051` stores a row only where the gardener has answered and
    // every kind's own default is declared in the catalogue.
    expect(ACCOUNT_DEFAULT_REACH).toStrictEqual({
      hourLocal: NOTIFICATION_POLICY.quietHoursEndLocal,
      answers: {},
    });
  });

  it('is the answer the row draws', () => {
    expect(wants(ACCOUNT_DEFAULT_REACH, 'daily_message') ? ON : OFF).toBe(ON);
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
