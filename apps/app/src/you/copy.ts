import type { UnitPreferences, WeeklyTimeBudget, ZoneSource } from '@trellis/domain';

import type { BrightLightChoice } from '../bright-light';
import { capitalised, countWord } from '../day/copy';
import { settingValueLabel } from '../settings';
import { MESSAGES_PER_DAY, type Reach } from './reach';

/**
 * Every sentence the You screen writes, in one file.
 *
 * The same arrangement `day/copy.ts` and `garden/copy.ts` are in, and for the
 * same reason: `eslint.config.mjs` names each of them in the folk-measure and
 * hardcoded-unit gates, so a dimension written here has to be a number and a
 * unit and the unit has to come from the gardener's own setting.
 *
 * The register is the design system's rule for the whole surface, in three
 * words: values, not switches. Every line here states a current answer rather
 * than naming a control, which is what lets the screen be read and understood
 * without opening anything. Nothing here asks for anything, and nothing here is
 * a number the product chose: the zone and the frost date come off the climate
 * cell, the count of spaces off the garden, and the delivery hour off the
 * account.
 */

/** The title in the app bar. */
export const YOU_TITLE = 'You';

/**
 * The four groups the screen sorts its rows into, in the order it draws them.
 *
 * **One question decides which group a row is in, and it is what the answer
 * changes rather than what the answer is about.** `component-surfaces.html`
 * states the four tests: under `Your garden` the answer changes what the
 * product plans, under `How I reach you` it changes what leaves the server,
 * under `How I show it` it changes only how a stored figure is drawn and never
 * what is stored or planned, and under `Your account` it is about the account
 * rather than about the garden.
 *
 * There were three until 22 August 2026 and the third was called `The app`. It
 * grouped by neither subject nor consequence, so there was no question you
 * could ask of a new setting that would keep it out, and the notices had
 * already landed in it: a licence document filed between a display preference
 * and an identity. Splitting it into a consequence and an identity is what
 * takes the residue out, and the notices left the list altogether; they are
 * read on the account screen, under the build that carries them.
 */
export const YOUR_GARDEN = 'Your garden';
export const HOW_I_REACH_YOU = 'How I reach you';
export const HOW_I_SHOW_IT = 'How I show it';
export const YOUR_ACCOUNT = 'Your account';

/** The four rows under `How I show it`, in the order the design system draws them. */
export const THEME = 'Theme';
export const BRIGHT_LIGHT = 'Bright light';
export const MEASUREMENTS = 'Measurements';
export const TEMPERATURE = 'Temperature';

/**
 * The two answers the bright-light row states, in the order one press moves
 * between them.
 *
 * `foundations-dark-theme.html` writes both and owns them, and it is explicit
 * that this is a value like every other row here rather than a toggle: one
 * press moves it to the other answer, "which is the whole choice".
 *
 * A `Record` over the vocabulary rather than `settingValueLabel`, which every
 * other row on this group uses: these two answers are sentences about what the
 * app will do and not the vocabulary's own values with a capital letter.
 */
export const BRIGHT_LIGHT_ANSWER: Readonly<Record<BrightLightChoice, string>> = {
  switches_to_light: 'Switches to light',
  keeps_your_theme: 'Keeps your theme',
};

/** The one row under `Your account`, whose sentence is the address signed in with. */
export const ACCOUNT = 'Account';

/**
 * What the account row says where the session names no address of its own.
 *
 * Unreachable through Google sign-in, which always returns one, and the same
 * wording the screen already used before it had rows. It is stated rather than
 * left blank for the reason `profile.ts` names its own two fallbacks: a row that
 * simply goes empty reads as a screen that failed to load.
 */
export const NO_ADDRESS = 'no email on this account';

/**
 * Which hardiness zone the garden is in.
 *
 * The zone and nothing else, because the zone is a name rather than a
 * measurement: `5a` is the same string to every gardener whichever units they
 * read, which is why this line is not built through the conversion layer.
 *
 * @param zone - The hardiness zone the climate cell states.
 * @returns The row's own heading.
 */
export function zoneLine(zone: string): string {
  return `Zone ${zone}`;
}

/**
 * When the last frost of spring falls.
 *
 * "Around", because the figure behind it is the median of thirty years and not a
 * date anybody can promise. That word is the one hedge the voice rules allow
 * here: rule zero forbids hedging a window or a frost the engine has already
 * decided, and this is neither. It is a fact about a normal year.
 *
 * @param day - The day and month the median frost falls on, already in words.
 * @returns The sentence under the zone.
 */
export function lastFrostLine(day: string): string {
  return `Last frost around ${day}`;
}

/**
 * How many spaces the garden has.
 *
 * Digits rather than a word, which is the same reading `gardenMeta` takes of the
 * same count: this is a label on a row and not a count inside a sentence, so the
 * prose rule that spells one to nine does not reach it.
 *
 * @param count - How many spaces the gardener has.
 * @returns The row's own heading.
 */
export function spacesLine(count: number): string {
  return `${String(count)} ${count === 1 ? 'space' : 'spaces'}`;
}

/**
 * What that row leads to, which is the Garden tab and what a gardener can do
 * there to a space.
 *
 * `component-surfaces.html` wrote it "Add, rename or archive a space", and it
 * did none of the three until 2026-08-13, when it became the day's own way in to
 * the garden instead: the row switches to the Garden tab, and a mark promising a
 * destination is drawn only where the destination exists. Adding a space landed
 * behind that tab, renaming landed with the naming card, and archiving is not
 * built anywhere in the product.
 *
 * So two of the card's three verbs come back and the third does not. It is a
 * subtraction from the system's own sentence rather than a phrase written here:
 * the verbs, their order and the noun are all the card's, and the one that names
 * nothing a gardener can reach is absent for the same reason the whole line was
 * replaced in the first place.
 *
 * **The card corrected its own third verb on 24 August 2026** and now writes
 * "Add, rename or rest a space", because the captain answered archiving with
 * resting and deleting. That leaves this line exactly where it was. Deleting a
 * space was built the same day, on the space's own block, but the card's third
 * verb is resting rather than deleting: resting is drawn on
 * `garden-paused-space.html` and is built nowhere, so the verb the row would
 * take is still a promise it cannot keep. It comes back the day a space can be
 * rested, and putting a fourth verb here instead would be this file writing a
 * sentence the design system did not.
 */
export const SEE_THE_GARDEN = 'Add or rename a space';

/**
 * What the weekly time budget row leads to, under the answer that stands.
 *
 * `component-surfaces.html` writes it, and gives the row its place: how much
 * time is "a fact about the gardener and a budget across the whole garden, so
 * it is the third row under Your garden". It changes what the product plans,
 * which is what puts it in that group under the four-group rule as well.
 *
 * The folk-measure gate is suppressed for this one line, the same way step 6's
 * own body sentence is and for the same reason: the vocabulary matches `hands?`
 * because a hand span is not the same size in two countries, here "hand" is the
 * verb in the design system's own sentence, and the sentence states no
 * dimension at all.
 */
// eslint-disable-next-line no-restricted-syntax
export const HOW_MANY_JOBS_A_WEEK = 'How many jobs I hand you in a week';

/**
 * How many messages a day the product sends, in words, mid-sentence.
 *
 * The count is spelled rather than written in digits, which is the prose rule
 * `countWord` already holds for the day. It is plural-aware because the figure
 * is `renderRule.digestPerDay` and belongs to the design system, so this phrase
 * has to stay true if the system ever moves it.
 *
 * @param count - How many messages a day the product sends at most.
 * @returns The phrase, in the case a sentence carries it in.
 */
function messagesPerDayPhrase(count: number): string {
  return `${countWord(count)} ${count === 1 ? 'message' : 'messages'} a day`;
}

/**
 * The same phrase where it opens something, which is a row and an answer.
 *
 * Capitalised from the phrase rather than written twice, which is the
 * arrangement `countWordCapitalised` already keeps beside `countWord`.
 *
 * @param count - How many messages a day the product sends at most.
 * @returns The row's own heading, and the answer that switches the digest on.
 */
export function messagesPerDayLine(count: number): string {
  return capitalised(messagesPerDayPhrase(count));
}

/**
 * The same row, for a gardener who does not want a daily message.
 *
 * `screens-daily-message.html` settles it, in the table *Three strings this
 * card settles*: it is built out of vocabulary the system already publishes
 * rather than written fresh, because `frost.interrupt` is the channel that
 * survives being switched off and *frost warning* is what
 * `scenario-notifications.html` calls what it carries. It was carried here as a
 * declared extension until the card landed on 15 August 2026.
 *
 * It is the row's heading and the answer that switches the digest off, in one
 * string used twice, and the card says why: "the screen has to offer the state
 * the row states, so the answer a gardener presses and the row they read
 * afterwards are the same words".
 */
export const FROST_WARNINGS_ONLY = 'Frost warnings only';

/** The same answer where a sentence carries it, which is the card's failure card. */
const FROST_WARNINGS_ONLY_PHRASE = 'frost warnings only';

/**
 * The row's headline for a phone that will let nothing through.
 *
 * The card's own words, and its own reason for them: "The phone's own word for
 * the thing that is off, stated as a fact about now. Not *turned off* and not
 * *blocked*: neither says who did it, and one of them sounds like an
 * accusation."
 */
export const NOTIFICATIONS_ARE_OFF = 'Notifications are off';

/**
 * The sentence under that row, which is the way through rather than a promise.
 *
 * The card: "The slot the row's other two states give to the promise. With no
 * message to promise, it is the way through, in the words the control on the
 * screen behind repeats."
 */
export const TURN_THEM_ON_IN_YOUR_PHONE_SETTINGS = 'Turn them on in your phone settings';

/**
 * How often the product speaks, in words.
 *
 * The condition comes first where there is one. `screens-daily-message.html`
 * draws a third row state for the phone that will let nothing through, and says
 * why it leads with that rather than with the stored answer: "What it will do is
 * nothing, so that is the line the row leads with... a row headed *One message a
 * day* over a phone that will not deliver one is the row telling a gardener
 * something that is not true." It is the same row whichever answer is stored.
 *
 * @param reach - What the account says about reaching the gardener.
 * @param notificationsOn - Whether the phone will let anything through.
 * @returns The row's own heading.
 */
export function digestLine(reach: Reach, notificationsOn: boolean): string {
  if (!notificationsOn) return NOTIFICATIONS_ARE_OFF;
  return reach.enabled ? messagesPerDayLine(MESSAGES_PER_DAY) : FROST_WARNINGS_ONLY;
}

/** The minutes of an hour that is on the hour, which every delivery hour is. */
const ON_THE_HOUR = '00';

/**
 * An hour of the gardener's own day, as the product states it.
 *
 * A 24-hour clock, which is what `component-surfaces.html` draws the row at and
 * the only reading that needs no second setting to interpret it. It is a figure
 * rather than prose, so it carries no unit and is not a measurement: an hour is
 * the same hour whichever units a gardener reads.
 *
 * @param hour - The hour, 0 to 23.
 * @returns The hour, written out.
 */
export function hourLabel(hour: number): string {
  return `${String(hour)}:${ON_THE_HOUR}`;
}

/** The half of the caption that is the same promise whichever state the row is in. */
const FROST_PROMISE = 'frost warnings whenever they come';

/**
 * The same promise on its own, which is the whole of the caption with the
 * digest off.
 *
 * `screens-daily-message.html` settles it, and says what it is built from: "the
 * second half of the row's own sentence when it is on... With no hour left, the
 * promise is all there is to say." It was carried here as a declared extension
 * until the card landed on 15 August 2026.
 */
export const WHENEVER_THEY_COME = 'Whenever they come';

/**
 * When it speaks, and what it will still interrupt for.
 *
 * The second half is the promise the first half would otherwise break. One
 * message a day is a cap, and a frost that arrives at four in the afternoon is
 * the one thing the cap must not hold back, so the row says both in one
 * sentence rather than leaving a gardener to find out.
 *
 * With the daily message off there is no hour left to state and the promise is
 * the whole of what the row has to say, so the sentence is its second half
 * alone.
 *
 * With notifications off there is no promise to make at all, so the slot goes
 * to the way through instead. The stored answer has not gone anywhere and the
 * screen behind states it.
 *
 * @param reach - What the account says about reaching the gardener.
 * @param notificationsOn - Whether the phone will let anything through.
 * @returns The sentence under the heading.
 */
export function digestCaption(reach: Reach, notificationsOn: boolean): string {
  if (!notificationsOn) return TURN_THEM_ON_IN_YOUR_PHONE_SETTINGS;
  return reach.enabled
    ? `At ${hourLabel(reach.hourLocal)}, and ${FROST_PROMISE}`
    : WHENEVER_THEY_COME;
}

/* ---------------------------------------------------------------------------
 * The screen the daily-message row opens
 * ------------------------------------------------------------------------ */

/**
 * The question the screen exists to ask, which is its heading.
 *
 * `screens-daily-message.html` writes it, and states that there is one thing
 * being asked: the hour is a detail of one of the two answers rather than a
 * second question, which is why the question is singular and why nothing is
 * titled above it.
 */
export const HOW_OFTEN_SHOULD_I_WRITE = 'How often should I write to you?';

/**
 * What the question is about, under it.
 *
 * The card puts it in the slot the time budget screen gives to *This sets how
 * many jobs I hand you in a week. It does not decide what you can grow.* Both
 * scope the question by saying what the answer does not change.
 */
export const THE_MESSAGE_THAT_ARRIVES =
  'This is the message that arrives each morning. It does not change what I ask you to do.';

/**
 * What a frost warning is, which is the half of the promise no state changes.
 *
 * Exported because the phone's own notification list says it too: `notify/copy.ts`
 * describes the frost channel with this sentence, so the promise made where the
 * answer is pressed and the promise made where it can be switched off are one
 * sentence rather than two that have to be kept in step.
 */
export const NOT_WAIT_UNTIL_THE_MORNING =
  'It is the one thing that will not wait until the morning.';

/** The promise under the answers, which is what makes the smaller answer safe. */
const A_FROST_WARNING_COMES_EITHER_WAY = 'A frost warning comes either way.';

/** The same promise with its condition in front of it, for a phone that will let nothing through. */
const ONCE_NOTIFICATIONS_ARE_ON = 'Once notifications are on, a frost warning comes either way.';

/**
 * The promise under the two answers.
 *
 * *Frost warnings only* reads as switching the product off unless the screen
 * says otherwise, so the promise is stated where the answer is pressed and not
 * only on the row afterwards.
 *
 * It is the only sentence on the screen that changes with the phone's own
 * answer, and it takes a condition rather than being withdrawn: the card is
 * explicit that "*A frost warning comes either way* is not true while nothing
 * can be delivered", and that the second sentence is unchanged "because it is
 * still what a frost warning is".
 *
 * @param notificationsOn - Whether the phone will let anything through.
 * @returns The promise, in whichever of its two states applies.
 */
export function frostPromise(notificationsOn: boolean): string {
  const opening = notificationsOn ? A_FROST_WARNING_COMES_EITHER_WAY : ONCE_NOTIFICATIONS_ARE_ON;
  return `${opening} ${NOT_WAIT_UNTIL_THE_MORNING}`;
}

/**
 * The heading over the hours.
 *
 * `screens-daily-message.html` settles it, in the same table as the other two:
 * "a noun phrase naming what the group answers, which is what *How I reach you*
 * and *Your garden* are on the same tab". It was carried here as a declared
 * extension until the card landed on 15 August 2026.
 */
export const WHEN_IT_ARRIVES = 'When it arrives';

/** What the product does with the hours the list does not offer. */
const I_STAY_QUIET_OVERNIGHT = 'I stay quiet overnight.';

/**
 * Where the list of hours stops, and why.
 *
 * The bound is said rather than hidden, which is the shape the day picker
 * already uses for its own: "a list that simply stopped at 20:00 with nothing
 * said would read as a list that had failed to load the rest".
 *
 * Both ends are read off the hours the screen actually offers rather than
 * written down, so a change to quiet hours cannot leave the sentence describing
 * a list that is no longer there.
 *
 * @param hours - The hours the gardener may choose between, in clock order.
 * @returns The sentence under the heading.
 * @throws {Error} When there are no hours at all, which would leave the
 *         sentence with no bound to name.
 */
export function hourBoundLine(hours: readonly number[]): string {
  const first = hours.at(0);
  const last = hours.at(-1);
  if (first === undefined || last === undefined) {
    throw new Error('The daily message has no hours to offer, so there is no bound to state.');
  }
  return `Anything from ${hourLabel(first)} to ${hourLabel(last)}. ${I_STAY_QUIET_OVERNIGHT}`;
}

/**
 * The heading on the card a phone that will let nothing through puts up.
 *
 * The card: "The row's headline with the two words that make it findable. A
 * gardener is about to look for one application in a list of every application
 * on the phone, and the name is what they are looking for."
 *
 * This is the one place the product says the word notifications, and the card
 * gives a rule of its own to why: everywhere else it speaks of a message a day
 * and a frost warning, and here the gardener has to find a switch on a screen
 * this product does not draw.
 */
export const NOTIFICATIONS_ARE_OFF_FOR_TRELLIS = 'Notifications are off for Trellis';

/** What that card says: two facts and no instruction, per `component-states.html`. */
export const NOTHING_I_WRITE_REACHES_YOU =
  'Nothing I write reaches you until they are on, not even a frost warning. ' +
  'Your answers are kept and I will use them the moment they are on.';

/**
 * The way through, which is the outlined control under that card.
 *
 * It names no screen, because Android lands on the notification list and iOS
 * lands one row above it, and the label has to be true at both destinations.
 */
export const OPEN_YOUR_PHONE_SETTINGS = 'Open your phone settings';

/** The half of the failure sentence before the answer that is still stored. */
const STILL_GET = 'You still get ';

/** The half after it, which says nothing moved and offers the answers as the retry. */
const NOTHING_HAS_CHANGED = ' and nothing has changed. Try again.';

/** The same first half for the two unit rows, whose answer is what a gardener reads. */
const STILL_READ = 'You still read ';

/** The same first half for the city, whose answer is what a new bed is planned against. */
const STILL_PLAN_AGAINST = 'I still plan a new bed against ';

/**
 * The half after that answer, which offers the two rows themselves as the retry.
 *
 * The reach sentence and the weekly one both say *and nothing has changed* here
 * and this one deliberately does not, because that half is a claim about the
 * account and this screen cannot see one. Two rows pressed in separate ticks put
 * two writes in the air at once, so a later one can fail while an earlier one
 * lands, and the rows then go back past an answer the account really took. What
 * is on the screen is true either way, so it is the whole of what this says.
 * Serialising the writes is `trellis-account-setting-writes-need-one-boundary`.
 */
const READ_HERE_TRY_AGAIN = '. Try again.';

/**
 * What the card above the answers says when the account would not take one.
 *
 * The heading is `FAILED_HEADING`, which the card states word for word. This is
 * the sentence under it, and it names the answer the account still holds,
 * because the card's rule is that it "states two facts and no code: what I could
 * not do, and what is still true", and the mark below it has not moved.
 *
 * **The card draws one of the two answers here and this builds the other.** Its
 * specimen is a gardener whose press of *Frost warnings only* did not land, so
 * the sentence reads *You still get one message a day*. The other way round the
 * same sentence has to name the other answer, and it is built from the row's own
 * words for it, which is the construction the card uses everywhere else: the
 * answer a gardener presses and the words they read afterwards are the same.
 *
 * @param stored - What the account still holds.
 * @returns The sentence under the heading.
 */
export function couldNotSaveSentence(stored: Reach): string {
  const answer = stored.enabled
    ? messagesPerDayPhrase(MESSAGES_PER_DAY)
    : FROST_WARNINGS_ONLY_PHRASE;
  return `${STILL_GET}${answer}${NOTHING_HAS_CHANGED}`;
}

/**
 * What the card over the two unit rows says when the account would not take a
 * change.
 *
 * The heading is `FAILED_HEADING`, which the card states word for word, and this
 * is the sentence under it. `component-surfaces.html` writes its own specimen as
 * *You still have 30 minutes a week and nothing has changed. Try again.*, and
 * this is that construction with this screen's answer in it, built from the
 * rows' own words so that the answer a gardener presses and the words they read
 * afterwards are the same.
 *
 * Both settings are named rather than the one that was pressed, because the pair
 * goes to the account in one call and a failure puts both rows back together.
 * Naming one would be true about one row and silent about the other.
 *
 * **It states the rows and never the account.** The card's own rule is two facts
 * and no code, and the heading is already the first of them; the second is what
 * a gardener can see, which is what the two rows read now. What the account
 * settled on is not visible from here while two writes can be in the air at
 * once, so the specimen's *and nothing has changed* is left off rather than
 * asserted. `READ_HERE_TRY_AGAIN` carries the whole of that reasoning.
 *
 * @param stored - What both rows read, which is what the sentence names.
 * @returns The sentence under the heading.
 */
export function couldNotSaveUnitsSentence(stored: UnitPreferences): string {
  const answer = `${settingValueLabel(stored.length)} and ${settingValueLabel(stored.temperature)}`;
  return `${STILL_READ}${answer}${READ_HERE_TRY_AGAIN}`;
}

/* ---------------------------------------------------------------------------
 * The screen the weekly time budget row opens
 * ------------------------------------------------------------------------ */

/**
 * Every question, answer and reassurance on it is step 6's own, imported from
 * `onboarding/copy.ts` rather than written again. `component-surfaces.html`
 * draws the screen as step 6 "with the step counter taken off and the answer
 * that stands today marked: the same question, the same three answers, the same
 * reassurance underneath. Nothing is written twice, and there is no second
 * wording to keep in step."
 *
 * What is written here is the one sentence step 6 has no use for, which is what
 * the screen says when the account would not take an answer.
 */

/**
 * The three bands where a sentence carries one, which is the failure card on
 * the screen the row opens.
 *
 * `component-surfaces.html` draws that card around the middle band and writes
 * it "You still have 30 minutes a week and nothing has changed", so the phrase
 * mid-sentence is the answer without the word the row leads with. The other two
 * are built the same way, which is the construction `couldNotSaveSentence`
 * already uses for the daily message: the answer a gardener pressed and the
 * words they read afterwards are the same.
 *
 * A `Record` over the vocabulary, so a fourth band cannot reach a gardener with
 * no phrase for it.
 */
const TIME_BUDGET_PHRASE: Readonly<Record<WeeklyTimeBudget, string>> = {
  ten_minutes: '10 minutes a week',
  thirty_minutes: '30 minutes a week',
  hour_plus: 'an hour a week or more',
};

/** The half of the failure sentence before the answer the account still holds. */
const STILL_HAVE = 'You still have ';

/**
 * What the card above the answers says when the account would not take one.
 *
 * The heading is `FAILED_HEADING`, which `component-surfaces.html` states word
 * for word. This is the sentence under it, and the card's own rule is that it
 * "states two facts and no code: what I could not do, and what is still true".
 *
 * @param stored - The band the account still holds.
 * @returns The sentence under the heading.
 */
export function couldNotSaveTimeBudget(stored: WeeklyTimeBudget): string {
  return `${STILL_HAVE}${TIME_BUDGET_PHRASE[stored]}${NOTHING_HAS_CHANGED}`;
}

/**
 * The zone and the frost date on one row, under the city.
 *
 * `component-surfaces.html` draws the first row under "Your garden" with the
 * city in the bold line and both of these under it, which is the correction the
 * captain settled on 24 August 2026: the zone is something the product worked
 * out and the city is what the gardener said, so a gardener who has moved could
 * not find the row that says so.
 *
 * The card writes "Zone 8b, last frost around 5 April". The day is already in
 * words when it arrives, in the shape every other date on this tab is written.
 *
 * @param zone - The hardiness zone the climate cell states.
 * @param day - The day and month the median frost falls on, already in words.
 * @returns The sentence under the city.
 */
export function zoneAndFrostLine(zone: string, day: string): string {
  return `${zoneLine(zone)}, last frost around ${day}`;
}

/* ---------------------------------------------------------------------------
 * The city screen, which the first row of "Your garden" opens
 * ------------------------------------------------------------------------ */

/**
 * What the card over the city says when the device would not keep a change.
 *
 * The heading is `FAILED_HEADING`, which `component-surfaces.html` states word
 * for word, and this is the sentence under it, in the construction the three
 * sentences above already use: what is still true, then that nothing moved,
 * then the control as the retry. The answer it names is the city the screen is
 * still drawing, which is the one a new bed is still planned against.
 *
 * The words after the verb are the screen's own line, "This is what I plan a new
 * bed against", so the sentence a gardener reads after a failure and the
 * sentence they read before it name the same thing. It is in the agent's own
 * first person for the same reason that line is: the planning is the product's,
 * where getting a message and reading a figure are the gardener's.
 *
 * **An extension, marked as one.** `screens-your-city.html` publishes six
 * strings and none of them is a failure, because the card's own React Native
 * note has the change writing a profile column rather than this handset. It
 * goes back to the system with the rest of this screen's failure state.
 *
 * @param city - The city the screen still states.
 * @returns The sentence under the heading.
 */
export function couldNotSaveCity(city: string): string {
  return `${STILL_PLAN_AGAINST}${city}${NOTHING_HAS_CHANGED}`;
}

/**
 * The title of the screen the city row opens.
 *
 * `screens-your-city.html` names the screen, and the name is the correction:
 * the screen states a place the gardener chose and now offers the way to change
 * it, so it is titled after the answer rather than after the record.
 */
export const PLACE_TITLE = 'Your city';

/**
 * What the city on this screen is for, under the city itself.
 *
 * The card's own line, and it is the whole of the captain's decision said to a
 * gardener: this answer reaches a bed that does not exist yet, and no bed that
 * does.
 */
export const WHAT_A_CITY_PLANS = 'This is what I plan a new bed against.';

/** The control that opens the location question, which the card gives the outline. */
export const CHANGE_MY_CITY = 'Change my city';

/**
 * What changing the city will and will not do, at the foot of the screen.
 *
 * The card publishes it as "Your 5 beds are planned against Minneapolis, and
 * they keep it whatever you change this to. Each one says which city it is on
 * its own screen", and it is told before it is taken rather than confirmed
 * afterwards: the whole reason no confirmation is drawn is that this sentence
 * has already been read.
 *
 * **The singular is an agreement of the card's own sentence and is marked as
 * an extension.** The system publishes the plural alone, and "Your 1 beds" is
 * not a sentence; the second half is rephrased rather than inflected, which is
 * the cure `count-agreement.test.ts` states for exactly this. Everything else
 * is the card's, word for word.
 *
 * @param beds - How many spaces the gardener has.
 * @param city - The city they are all planned against.
 * @returns The sentence at the foot of the screen.
 */
export function bedsKeepTheirCity(beds: number, city: string): string {
  if (beds === 1) {
    return `Your bed is planned against ${city}, and it keeps it whatever you change this to. Its own screen says which city it is.`;
  }
  return `Your ${String(beds)} beds are planned against ${city}, and they keep it whatever you change this to. Each one says which city it is on its own screen.`;
}

/**
 * What a change would do, on the band over the two controls of the give-back.
 *
 * The card's own line: "Your 5 beds keep Minneapolis. New beds will use
 * Portland." It is the resting band rather than a caution, because nothing here
 * has gone wrong and nothing is being warned about.
 *
 * The singular is the same agreement the sentence above makes, for the same
 * reason.
 *
 * @param beds - How many spaces the gardener has.
 * @param kept - The city those beds keep.
 * @param taken - The city they have just found.
 * @returns The band's sentence.
 */
export function bedsKeepAndNewBedsUse(beds: number, kept: string, taken: string): string {
  const keeping =
    beds === 1 ? `Your bed keeps ${kept}.` : `Your ${String(beds)} beds keep ${kept}.`;
  return `${keeping} New beds will use ${taken}.`;
}

/**
 * The control that takes the new city, which is the card's own filled one.
 *
 * Named for what pressing it does rather than for the words on it, which is
 * what keeps `keepCity` beside it as its pair, and it is what stops a copy
 * builder reading as a React hook.
 *
 * @param city - The city they have just found.
 * @returns The label.
 */
export function takeCity(city: string): string {
  return `Use ${city} from now on`;
}

/**
 * The control that leaves everything as it was, which is the card's quiet one.
 *
 * One filled and one quiet, never two filled, because only one of the two is
 * the thing the gardener came here to do.
 *
 * @param city - The city that stands today.
 * @returns The label.
 */
export function keepCity(city: string): string {
  return `Keep ${city}`;
}

/**
 * What the new city's season is, where it is longer than the one they know.
 *
 * The card publishes this clause and no other, so the product says nothing at
 * all where the new season is shorter or the same: writing the opposite clause
 * would be inventing product voice, and the give-back already states both
 * seasons in figures. `docs/design-requests/2026-08-24-changing-the-city-a-new-bed-is-planned-against.md`
 * asks the system for the other half.
 */
export const A_LONGER_SEASON = 'That is a longer season than the one you have been gardening in.';

/** The heading over the table of figures. */
export const WHAT_THE_RECORD_SAYS = 'What the record says';

/**
 * Which map or record named the zone.
 *
 * One sentence for each value of `zone_source`, written from that enumeration's
 * own rationale rather than from anything decided here: an official map beats a
 * derived value wherever one exists, and where none exists the figure is worked
 * out from the temperature record itself. A `Record` over the three, so a fourth
 * source cannot reach a gardener with no sentence for it.
 */
export const ZONE_FROM: Readonly<Record<ZoneSource, string>> = {
  usda_phzm: 'From the USDA plant hardiness zone map.',
  nrcan: 'From the Natural Resources Canada hardiness map.',
  derived: 'Worked out from the temperature record here, because no official map covers it.',
};

/**
 * The temperature the zone is read off.
 *
 * `mean_annual_extreme_min_c` is the mean of the yearly minimum temperatures
 * over the record, which is the quantity the USDA map divides into zones. It is
 * the first row because it is the reason the zone above it says what it says.
 */
export const COLDEST_NIGHT = 'Coldest night, on average';

/** The median of the spring band, which is the figure the You tab already states. */
export const LAST_FROST = 'Last frost, most years';

/**
 * The late end of the spring band.
 *
 * Odds rather than a hedge, which is voice rule 4: the ninetieth percentile is
 * a frost later than this in one year in ten, and that is the end a gardener
 * planning a tender crop is actually deciding against.
 */
export const LATER_THAN_THAT = 'Later than that, one year in ten';

/** The median of the autumn band. */
export const FIRST_FROST = 'First frost, most years';

/** The early end of the autumn band, stated as the same odds for the same reason. */
export const EARLIER_THAN_THAT = 'Earlier than that, one year in ten';

/** How long the season between the two medians is. */
export const GROWING_SEASON = 'Growing season';

/** The word after the count of days, which is not a unit the gardener chooses. */
const DAYS = 'days';

/**
 * The length of the season, as a figure in a table rather than in a sentence.
 *
 * `seasonLengthLine` in `onboarding/copy.ts` is the same number inside the
 * give-back's own sentence. This is the table's cell, and neither restates the
 * other's words.
 *
 * @param days - `growing_season_days` from the cell.
 * @returns The count and the word after it.
 */
export function seasonDaysFigure(days: number): string {
  return `${String(days)} ${DAYS}`;
}

/**
 * When the soil first reaches the temperature a warm-soil crop waits for.
 *
 * The temperature is a slot rather than a number typed into the sentence, which
 * is design system amendment A6: the gardener reads Celsius or Fahrenheit and
 * the figure arrives already written in whichever they chose.
 *
 * @param temperature - The gate, already formatted in the gardener's own scale.
 * @returns The row's own question.
 */
export function soilWarmEnoughLine(temperature: string): string {
  return `Soil reaches ${temperature}`;
}

/** The disclosure over the provenance, closed. */
export const WHERE_THESE_COME_FROM = 'Where these numbers come from';

/** The same control once the region under it is showing. */
export const HIDE_WHERE_THESE_COME_FROM = 'Hide where they come from';

/**
 * The lead sentence of that region, over the derivation's own note.
 *
 * The count of years is read from the constant the archive window is built with
 * rather than typed here, so the sentence cannot outlive the period it
 * describes. Everything after it is the note the derivation wrote down, which is
 * the one field the schema keeps for a person to check the figures against.
 *
 * @param years - `CLIMATE_NORMAL_PERIOD_YEARS`.
 * @param note - `source_note` from the cell.
 * @returns The whole of what the disclosure opens.
 */
export function recordSourceText(years: number, note: string): string {
  return `Counted from ${String(years)} years of daily records for this place. ${note}`;
}

/** The way out, which is the design system's outlined control. */
export const SIGN_OUT = 'Sign out';

/**
 * The same control while it is running.
 *
 * `component-sign-out.html` names both words: **Sign out**, and while it runs,
 * **Signing you out**. Never *Log out*, which is a word about a system rather
 * than about a person, and never *Confirm*. It was "Signing out..." until
 * 2026-08-12, which is the system talking about itself.
 */
export const SIGNING_YOU_OUT = 'Signing you out';

/**
 * The heading over a sign-out that did not happen.
 *
 * The agent's own, in the same shape the sign-in screen's is.
 */
export const COULD_NOT_SIGN_YOU_OUT = 'I could not sign you out.';

/** The title of the screen the account row opens. */
export const ACCOUNT_TITLE = 'Account';

/** The way back off it, for a screen reader. The glyph carries no word of its own. */
export const BACK_TO_YOU = 'Back';

/** The legend over the address, which says what the address is. */
export const SIGNED_IN_AS = 'Signed in as';

/**
 * How the gardener got here, in the sentence the sign-in screen already uses.
 *
 * A sentence rather than the raw provider string. The screen said "via google"
 * until 2026-08-12, which printed a machine's word for it.
 */
export const SIGNED_IN_WITH_GOOGLE = 'You signed in with Google.';

/**
 * The legend over the build, which says what the two lines under it are.
 *
 * The same block the address stands in: a legend, the figure, and a sentence
 * under it. `component-sign-out.html` states that block and leaves the rest of
 * the screen open, saying whatever else the Account screen grows is its own
 * piece of work. This is one of those.
 */
export const THIS_BUILD = 'This build';

/**
 * What the build line says where there is no installed copy to read.
 *
 * The web bundle the visual harness draws, and nothing a gardener ever holds.
 * Stated rather than left blank for the reason `NO_ADDRESS` is: a line that
 * simply goes empty reads as a screen that failed to load.
 */
export const NO_BUILD_NUMBER = 'no build number on this copy';

/** The same, for a copy no build worker produced, such as one served by a development server. */
export const NO_COMMIT = 'No commit recorded';

/**
 * How much of a commit hash the row states, in characters.
 *
 * Seven, which is what `git log --oneline` abbreviates to, so the line can be
 * matched against a log by eye. The whole hash is forty characters and would
 * take a second line to say something no longer than this one does.
 */
const SHORT_COMMIT_LENGTH = 7;

/**
 * Which build is drawing the screen.
 *
 * The version code and nothing beside it, because that is the number a build is
 * listed under and therefore the one a report from a handset can be compared
 * against.
 *
 * @param versionCode - The installed copy's own version code, or null.
 * @returns The line under the legend.
 */
export function buildLine(versionCode: string | null): string {
  return versionCode === null ? NO_BUILD_NUMBER : `Build ${versionCode}`;
}

/**
 * Which commit that build was made from.
 *
 * @param commit - The full commit hash, or null where nothing published one.
 * @returns The sentence under the build.
 */
export function commitLine(commit: string | null): string {
  return commit === null ? NO_COMMIT : `From commit ${commit.slice(0, SHORT_COMMIT_LENGTH)}`;
}
