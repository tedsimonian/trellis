import type { TimeInvestment, TimePeriod, TimeUnit, UnitPreferences } from '@trellis/domain';

import { countWord } from '../day/copy';
import { timePhrase } from '../onboarding/copy';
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
 * cell, and the delivery hour off the account.
 */

/** The title in the app bar. */
export const YOU_TITLE = 'You';

/**
 * The four groups the screen sorts its rows into, in the order it draws them.
 *
 * **One question decides which group a row is in, and it is what the answer
 * changes rather than what the answer is about.** `component-surfaces.html`
 * states the four tests: the first group holds the answers that change what the
 * product plans, the second the answers that change what leaves the server, the
 * third the answers that change only how a stored figure is drawn and never what
 * is stored or planned, and the fourth what is about the account rather than
 * about the garden.
 *
 * **Each heading is one word, and that is the change of 6 September 2026.** The
 * card wrote them as sentences in the product's own first person, so the tab
 * opened on `Your garden`, `How I reach you`, `How I show it` and `Your
 * account`: eleven words to divide fourteen rows, three of them a claim about
 * who is speaking rather than a name for what is under them. The captain
 * played the tab that day and asked for fewer words and less of the product
 * talking, so a heading is the noun the group is about and nothing else. It is
 * also what every other product's settings list does, which the captain asked
 * for by name.
 *
 * They are written in sentence case and drawn in capitals, because `labelSmall`
 * carries the transform: the words here are the words, and the shouting is the
 * design system's.
 *
 * There were three groups until 22 August 2026 and the third was called `The
 * app`. It grouped by neither subject nor consequence, so there was no question
 * you could ask of a new setting that would keep it out, and the notices had
 * already landed in it: a licence document filed between a display preference
 * and an identity. Splitting it into a consequence and an identity is what
 * takes the residue out, and the notices left the list altogether; they are
 * read on the account screen, under the build that carries them.
 */
export const GARDEN = 'Garden';
export const NOTIFICATIONS = 'Notifications';
export const DISPLAY = 'Display';
export const ACCOUNT = 'Account';

/**
 * The heading `Notifications` takes on a phone that will let nothing through.
 *
 * An extension. The design system heads that group with a name for what is
 * under it and publishes no second heading for a group every row of which is
 * conditional on something outside the app.
 *
 * **It states the consequence rather than restating the setting.** The first
 * row under it already reads `Phone notifications | Off`, so a heading saying
 * that again would add nothing a gardener needs. What no row can say is that
 * nothing arrives while it is off, and this is where that is said.
 *
 * **It is said once over the group rather than on each row**, because the rows
 * under it are the gardener's own stored answers and are true as answers: what
 * would be false is reading them as live, and a heading is what a group is read
 * under. So the answers stay where they are and stay pressable, which is what
 * shows they are kept.
 *
 * `screens-daily-message.html` refuses the same statement one grain finer, in
 * its own words: a row headed for a message over a phone that will not deliver
 * one is the row telling a gardener something that is not true, and it is the
 * same row whichever answer is stored. This is that rule kept at the grain a
 * settings list has, and the departure is staged in
 * `docs/design-requests/2026-09-06-settings-that-read-like-settings.md`.
 *
 * More than one word, which is the one place the one-word heading rule yields,
 * because the alternative is a group of rows that reads as untrue. It is a name
 * and not a sentence even so: no verb, no reassurance clause, and the word
 * `FROST_WARNINGS` states its own answer in, so the heading and the row under it
 * say one fact rather than two. It is measured at `labelSmall` against the
 * heading's own track in `ui/every-settings-row-fits-one-line.test.ts`, because
 * a heading that wraps has to be shorter rather than shipped.
 */
export const NOTIFICATIONS_NONE_DELIVERED = 'Notifications, none delivered';

/**
 * The second of the two rows under `Garden`, and the title of the view it opens.
 *
 * The first of them is the city, and `CITY` in `garden/copy.ts` is what names
 * it: a bed's own settings draw a row of that name for the same fact, and a
 * word written on two screens is written once, where the fact is a garden's
 * rather than a tab's.
 *
 * Each is a noun and never a question. `component-surfaces.html` drew the
 * weekly band as the band's own sentence in the row's own heading, with *How
 * many jobs I hand you in a week* under it, so the row a gardener scanned for
 * the time they have was headed `About 30 minutes a week` and explained
 * underneath. The captain's playtest of 5 September 2026 asked for a settings
 * page that states rather than asks, so the name is on the left and the answer
 * is beside it, which is the shape the theme row beside it has always taken.
 *
 * **It read `Weekly time` until 11 September 2026**, and the captain's own
 * words that day were to make the setting more comprehensive and to name it
 * `Time investment`. The row's answer is no longer a band's own sentence
 * either, because there are no bands behind it: it is whatever three parts the
 * gardener gave, written by `investmentPhrase` below.
 *
 * One name for the row and for the view's own bar, because the row is the way
 * in to that view and a second wording would have the two disagree about what
 * the gardener pressed.
 */
export const TIME_INVESTMENT = 'Time investment';

/**
 * The rows under `Notifications`, in the order they are drawn.
 *
 * `Phone notifications` is drawn only where the phone is refusing, because it
 * is the way through rather than a setting of this product's: it opens the
 * phone's own list. `Delivery time` is drawn only while the daily message is
 * on, because with frost warnings only there is no hour to state.
 *
 * `Frost warnings` is the row that makes the smaller answer safe, and it is a
 * stated row rather than a sentence under another one.
 * `screens-daily-message.html` refuses a bare switch here in as many words: "A
 * toggle would state one of the two answers and leave the gardener to work out
 * the other, and the other is the one that matters: the frost warning." So the
 * other answer is a row of its own, in two words, rather than a paragraph under
 * the first. It is drawn in both states, because a phone that is refusing is
 * exactly when what happens to a frost warning is worth saying; what changes is
 * the answer beside it, which is `NOT_DELIVERED` there.
 */
export const PHONE_NOTIFICATIONS = 'Phone notifications';
export const DAILY_MESSAGE = 'Daily message';
export const DELIVERY_TIME = 'Delivery time';
export const FROST_WARNINGS = 'Frost warnings';

/** The three rows under `Display`, in the order the design system draws them. */
export const THEME = 'Theme';
export const MEASUREMENTS = 'Measurements';
export const TEMPERATURE = 'Temperature';

/**
 * The two answers a row states where what is stored is a state rather than a
 * value out of a vocabulary.
 *
 * They are the words the platform's own settings lists use for the same two
 * states, which is the convention the captain asked this surface to follow.
 * Two letters and three are also what lets the answer stand on the row beside
 * the name: the design system's own words for these two answers are `One
 * message a day` and `Frost warnings only`, and neither fits to the right of
 * anything.
 *
 * Nothing is lost by the shortening, because the answer the short word hides is
 * the `Frost warnings` row under it rather than a sentence nobody reads.
 */
export const ON = 'On';
export const OFF = 'Off';

/**
 * What the frost row states while the phone is letting messages through.
 *
 * The promise no answer on this tab can take away, in the fewest words that
 * still make it. It is a fact rather than a control, so the row carries no
 * handler and no mark.
 */
export const ALWAYS_ON = 'Always on';

/**
 * What the same row states while the phone is refusing everything.
 *
 * **An extension to the design system, marked as one.** The system says this on
 * a screen that no longer exists, as a paragraph reading "Nothing I write
 * reaches you until they are on, not even a frost warning", and it publishes no
 * row for the fact. The paragraph is what the captain asked to be rid of and
 * the fact is what has to survive it, so it is one answer on the row that
 * already states the promise. See
 * `docs/design-requests/2026-09-06-settings-that-read-like-settings.md`.
 *
 * The row keeps its name in both states, because the subject is the same one in
 * both: what moves is whether the promise `ALWAYS_ON` makes is being kept. The
 * answer is deliberately not `OFF`, which would read as something the gardener
 * had turned off, and they have turned nothing off: the phone is refusing, the
 * row above says so and opens the phone's own list, and this says what that
 * costs. It is what stops the two rows between them, which state the gardener's
 * own stored answers, reading as messages a refusing phone will deliver.
 */
export const NOT_DELIVERED = 'Not delivered';

/**
 * What a row whose press is the whole change promises.
 *
 * The accessibility hint on the three `Display` rows and on the daily message,
 * which are the rows that step to the next value in place rather than opening
 * anything. A row states where it is and the hint states where a press takes
 * it, because a value on its own does not say that pressing it does anything at
 * all, and there is no chevron on such a row to say so either.
 *
 * It was written into `you-screen.tsx` as a template until 6 September 2026,
 * which put four words a gardener reads outside the file the prose gates read.
 *
 * @param value - What the row will say afterwards.
 * @returns The hint.
 */
export function changesItTo(value: string): string {
  return `Changes it to ${value}`;
}

/**
 * What the Account screen's `Email` row states under its name where the session
 * names no address of its own.
 *
 * That screen's alone since 6 September 2026, when the You tab's account row
 * gained a fallback of its own. The two are one fact in two slots: this one
 * stands in a caption, so it is a sentence in the caption's own lower case, and
 * `NO_EMAIL` stands where a row's name goes, so it is a name.
 *
 * Unreachable through Google sign-in, which always returns one, and the same
 * wording the screen already used before it had rows. It is stated rather than
 * left blank for the reason `profile.ts` names its own two fallbacks: a row that
 * simply goes empty reads as a screen that failed to load.
 */
export const NO_ADDRESS = 'no email on this account';

/**
 * What the You tab's account row is called where the session names no address.
 *
 * That row is named after the address rather than captioned with it, so its
 * fallback is a name and not a caption: two words and capitalised, which is what
 * every other name on the tab is and what lets it pass all three sweeps in
 * `copy.test.ts` without an exception of its own.
 *
 * It is not `Account`, because the heading over the row already says that word,
 * and saving it is the whole of what naming the row after the address bought.
 */
export const NO_EMAIL = 'No email';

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

/** The same answer where a sentence carries it, which is the card's failure card. */
const FROST_WARNINGS_ONLY_PHRASE = 'frost warnings only';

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

/* ---------------------------------------------------------------------------
 * The sheet the delivery-time row opens
 * ------------------------------------------------------------------------ */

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

/**
 * The heading over the hours.
 *
 * `screens-daily-message.html` settles it, in the same table as the other two:
 * "a noun phrase naming what the group answers, which is what the group
 * headings on the same tab are". It was carried here as a declared extension
 * until the card landed on 15 August 2026.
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
 * What pressing the scrim over the list of hours does.
 *
 * **An extension to the design system, marked as one.** The system states the
 * scrim and states that a sheet carries no close control, and it publishes no
 * name for the scrim, so a screen reader would announce the only way off the
 * sheet as an unnamed button. This wording is the act rather than the shape,
 * and it is the count sheet's own sentence said about an hour: the sheet has no
 * confirm, because pressing an hour is already the change, so leaving it keeps
 * what it says rather than discarding anything. See
 * `docs/design-requests/2026-08-22-naming-the-scrim.md`.
 */
export const CLOSE_AND_KEEP_THE_HOUR = 'Close and keep the hour';

/** The half of the failure sentence before the answer that is still stored. */
const STILL_GET = 'You still get ';

/** The half after it, which says nothing moved and offers the answers as the retry. */
const NOTHING_HAS_CHANGED = ' and nothing has changed. Try again.';

/**
 * The first half of the two unit rows' own sentence, whose answer is what a
 * gardener reads.
 *
 * It says what the rows read rather than what the account still holds, which is
 * where this parts from the two sentences beside it. A press against the units
 * is kept on this phone and owed to the account rather than being put back, so
 * the rows are showing the gardener's own answer and a sentence claiming nothing
 * had changed would be arguing with the screen under it.
 */
const YOU_READ = 'You read ';

/**
 * The half after it, which says where that answer has got to.
 *
 * No *Try again*, because the two rows are not the retry here: the press is
 * kept, and the app offers it again on its own when signal comes back and when
 * the gardener next picks the phone up. Asking them to press it a second time
 * would be asking for work the product has already taken on.
 */
const STILL_TO_REACH_THE_ACCOUNT =
  ' here. Your account has not taken that yet, and I will keep offering it.';

/** The same first half for the city, whose answer is what a new bed is planned against. */
const STILL_PLAN_AGAINST = 'I still plan a new bed against ';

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
 * is the sentence under it. Both settings are named rather than the one that was
 * pressed, because the pair goes to the account in one call and one of them
 * would be true about one row and silent about the other.
 *
 * **It is the one failure sentence on this screen that does not say the answer
 * went back**, and that is a change of 29 August 2026 rather than a departure
 * from the card. The three sentences beside it belong to settings whose press is
 * put back where the account still has it, so *and nothing has changed* is a
 * fact the screen can see. A unit press is not put back: a garden is a place
 * with no signal in it, so the press is kept on this phone and stays owed to the
 * account until it can be sent. The rows therefore read what the gardener
 * pressed, and this says where that answer has got to instead of claiming it was
 * discarded.
 *
 * It is said once, for the one failure worth saying: the account itself refusing
 * the press. A write that never reached the account says nothing about the
 * units, so it draws no card at all. See `use-unit-preferences.ts`, and
 * `docs/design-requests/2026-08-29-a-unit-press-waiting-for-signal.md` for what
 * the design system is being asked to settle.
 *
 * @param owed - What both rows read, which is the press the account has not
 *   taken and is what the sentence names.
 * @returns The sentence under the heading.
 */
export function couldNotSaveUnitsSentence(owed: UnitPreferences): string {
  const answer = `${settingValueLabel(owed.length)} and ${settingValueLabel(owed.temperature)}`;
  return `${YOU_READ}${answer}${STILL_TO_REACH_THE_ACCOUNT}`;
}

/* ---------------------------------------------------------------------------
 * The Time investment view, which the second row of "Garden" opens
 * ------------------------------------------------------------------------ */

/**
 * The row opened a sheet of five bands until 11 September 2026, and the captain
 * asked that day for complete dynamic control over how much time a gardener can
 * invest: an amount, a unit and a length, so that "10 minutes a week", "1 hour a
 * day" and "30 minutes bi-weekly" are all sayable.
 *
 * A band is a closed answer and this is three open ones, so the row opens a view
 * of its own rather than a list, which is the captain's own standing rule that a
 * setting carrying more than one control gets a view reached from the You page.
 * What is written below is every word that view says and the one sentence the
 * tab says when the account would not take an answer.
 *
 * **The words a gardener reads are built from the figure they gave and never
 * from a band.** `bandOfInvestment` still exists, because setting up asks the
 * question as a list and the planner's own tables were band-keyed, and nothing
 * on this view reads it: a week the five bands could not have stated is exactly
 * the week this view was built to let somebody give, so a phrase read off a band
 * would go quiet on it.
 */

/**
 * How each period reads after a count of time, which is mid-sentence.
 *
 * A `Record` over the vocabulary, so a period added to `data/enums/time_period.yaml`
 * fails to compile here until somebody has said how it reads.
 *
 * `every_two_weeks` is the one that cannot take the article the other four do,
 * and it is the one the captain called bi-weekly. The catalogue records why the
 * value states the reading rather than the word: bi-weekly means twice a week to
 * some gardeners and every two weeks to others, so the product says which it
 * means and never makes anybody guess.
 */
export const EVERY: Readonly<Record<TimePeriod, string>> = {
  day: 'a day',
  week: 'a week',
  every_two_weeks: 'every 2 weeks',
  month: 'a month',
  year: 'a year',
};

/**
 * How each period reads on its own control, which is at the head of a line.
 *
 * A second wording rather than the phrase above capitalised, because the two are
 * doing different jobs: `a day` is what a sentence carries and `Every day` is
 * what a gardener presses. Reusing one for the other would put "A day" on a
 * control or "every day a day" in a sentence.
 */
export const PERIOD_LABEL: Readonly<Record<TimePeriod, string>> = {
  day: 'Every day',
  week: 'Every week',
  every_two_weeks: 'Every 2 weeks',
  month: 'Every month',
  year: 'Every year',
};

/**
 * How each unit reads on its own control.
 *
 * Plural on both, because the control names the unit the dial counts in rather
 * than one of anything; the noun that agrees with the figure is drawn under the
 * figure itself, by `timeNoun`.
 */
export const UNIT_LABEL: Readonly<Record<TimeUnit, string>> = {
  minute: 'Minutes',
  hour: 'Hours',
};

/**
 * The whole answer in plain words, which is what the view states back and what
 * the row on the tab carries.
 *
 * The captain asked for the resulting figure in plain words, and this is the one
 * place it is written, so the view the gardener sets it on, the row they read it
 * off and the sentence the failure card says all say it identically.
 *
 * The count and its noun come from `timePhrase`, which is the one place in this
 * app a count of time meets its noun; see `onboarding/copy.ts`.
 *
 * @param investment - The three parts the gardener gave.
 * @returns The phrase, such as "30 minutes a week".
 */
export function investmentPhrase(investment: TimeInvestment): string {
  return `${timePhrase(investment.amount, investment.unit)} ${EVERY[investment.period]}`;
}

/**
 * What each of the dial's two targets does, for a screen reader.
 *
 * The counting panel's own labels are `One fewer` and `One more`, in
 * `garden/copy.ts`, and they are wrong here: this dial's minute step is five, so
 * a press is five minutes rather than one of anything. They name the direction
 * instead, which is true at either step and in either unit.
 */
export const LESS_TIME = 'Less time';
export const MORE_TIME = 'More time';

/**
 * The one sentence the view says about what the plan can honestly do with an
 * answer given over a period that is not a week.
 *
 * Every period on offer is stored and planned with, because the planner reads
 * one canonical figure, which is minutes a week; `packages/domain/src/time-investment.ts`
 * is where that conversion is made. So an hour a month is really planned for and
 * is not quietly rounded away, and what it is not is an hour saved up and spent
 * on one morning of that month.
 *
 * Said rather than hidden, because the gardener decides: the option stays on the
 * view and this says what choosing it means. It is one sentence, because the
 * whole tab reads as a settings list and a paragraph explaining a control is
 * exactly what the captain's playtest of 5 September 2026 cut from it.
 */
export const PLANNED_A_WEEK_AT_A_TIME =
  'I plan a week at a time, so your answer becomes a share of each week rather than being saved for the day or the month you named.';

/** The half of the failure sentence before the answer the account still holds. */
const STILL_HAVE = 'You still have ';

/**
 * What the card above the rows says when the account would not take an answer.
 *
 * The heading is `FAILED_HEADING`, which `component-surfaces.html` states word
 * for word. This is the sentence under it, and the card's own rule is that it
 * "states two facts and no code: what I could not do, and what is still true".
 *
 * The card draws that sentence around `thirty_minutes` as "You still have 30
 * minutes a week and nothing has changed", so the shape is the card's and only
 * the phrase in the middle is now built rather than chosen: it is whatever three
 * parts the account still holds, which is more weeks than five wordings could
 * have covered.
 *
 * @param stored - The investment the account still holds.
 * @returns The sentence under the heading.
 */
export function couldNotSaveTimeInvestment(stored: TimeInvestment): string {
  return `${STILL_HAVE}${investmentPhrase(stored)}${NOTHING_HAS_CHANGED}`;
}

/* ---------------------------------------------------------------------------
 * The city screen, which the first row of "Garden" opens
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
 * The words after the verb are what that city is for, which is a bed nobody has
 * described yet and nothing already standing. It is in the agent's own first
 * person for that reason: the planning is the product's, where getting a
 * message and reading a figure are the gardener's.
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
 * What a change would do, on the band over the two controls of the give-back.
 *
 * The card's own line: "Your 5 beds keep Minneapolis. New beds will use
 * Portland." It is the resting band rather than a caution, because nothing here
 * has gone wrong and nothing is being warned about.
 *
 * **The singular is an agreement of the card's own sentence and is marked as an
 * extension.** The system publishes the plural alone, and "Your 1 beds" is not a
 * sentence, so the count is inflected, which is the cure
 * `count-agreement.test.ts` states for exactly this.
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

/**
 * The heading over what the Account screen says about the copy drawing it.
 *
 * One word, as the You tab's own four headings are, and the same question
 * decides it: the two rows under it are about the app rather than about the
 * account, so they are not under the account's own rows.
 */
export const APP = 'App';

/**
 * The two rows about the account itself, and the one answer the second states.
 *
 * They were a legend over a figure over a sentence until 6 September 2026, so
 * the screen spent three lines and nine words saying an address and a
 * provider: `Signed in as`, the address, and `You signed in with Google.` under
 * it. The captain's playtest of 5 September asked for fewer words on exactly
 * this kind of surface, so each is a name with its answer beside it, which is
 * the shape every row of the tab that opens this screen already takes.
 *
 * The address stands in the caption rather than at the far end of the row, for
 * the reason the city does on the You tab: it is the one answer here whose
 * length nobody in this repository decides, and a caption wraps where a value
 * does not.
 */
export const EMAIL = 'Email';
export const SIGNED_IN_WITH = 'Signed in with';
export const GOOGLE = 'Google';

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
