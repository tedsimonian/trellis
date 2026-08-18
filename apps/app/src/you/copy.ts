import type { ZoneSource } from '@trellis/domain';

import { LOOK_AT_THE_GARDEN, countWordCapitalised } from '../day/copy';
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

/** The three groups the screen sorts its rows into, in the order it draws them. */
export const YOUR_GARDEN = 'Your garden';
export const HOW_I_REACH_YOU = 'How I reach you';
export const THE_APP = 'The app';

/** The three rows under the last of those, in the order the design system draws them. */
export const THEME = 'Theme';
export const MEASUREMENTS = 'Measurements';
export const TEMPERATURE = 'Temperature';

/** The last row of that group, whose sentence is the address signed in with. */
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
 * What that row leads to, which is the Garden tab and nothing else.
 *
 * It said "Add, rename or archive a space" until 2026-08-13 and did none of the
 * three: the row switches to the Garden tab, adding a space is entered
 * elsewhere, and renaming and archiving a space are not built anywhere in the
 * product. That is the captain's rule of 2026-08-12 broken twice over, because a
 * mark promising a destination is drawn only where the destination exists, and
 * here the mark was right and the words were wrong.
 *
 * So the row says what it does, in the words the day's own way in to the garden
 * already uses, from the one place they are written: two surfaces naming one
 * destination must not drift apart. The old words come back when rename and
 * archive do.
 */
export const SEE_THE_GARDEN = LOOK_AT_THE_GARDEN;

/**
 * How many messages a day the product sends, in words.
 *
 * The count is spelled rather than written in digits, which is the prose rule
 * `countWordCapitalised` already holds for the day. It is plural-aware because
 * the figure is `renderRule.digestPerDay` and belongs to the design system, so
 * this sentence has to stay true if the system ever moves it.
 *
 * @param count - How many messages a day the product sends at most.
 * @returns The row's own heading, and the answer that switches the digest on.
 */
export function messagesPerDayLine(count: number): string {
  return `${countWordCapitalised(count)} ${count === 1 ? 'message' : 'messages'} a day`;
}

/**
 * The same row, for a gardener who does not want a daily message.
 *
 * **Declared extension.** `scenario-notifications.html` writes three channels
 * and every sentence they carry, and writes nothing at all for the gardener who
 * has switched the digest off. This is built from the system's own words rather
 * than invented beside them: `frost.interrupt` is the channel that survives, and
 * *frost warning* is what the scenario calls what it carries. See
 * `docs/design-requests/2026-08-13-notifications.md`.
 *
 * It is the row's heading and the answer that switches the digest off, in one
 * string used twice, because the screen has to offer the state the row states.
 */
export const FROST_WARNINGS_ONLY = 'Frost warnings only';

/**
 * How often the product speaks, in words.
 *
 * @param reach - What the account says about reaching the gardener.
 * @returns The row's own heading.
 */
export function digestLine(reach: Reach): string {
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

/** The same promise on its own, which is the whole of the caption with the digest off. */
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
 * alone. **Declared extension**, for the reason `FROST_WARNINGS_ONLY` is.
 *
 * @param reach - What the account says about reaching the gardener.
 * @returns The sentence under the heading.
 */
export function digestCaption(reach: Reach): string {
  return reach.enabled
    ? `At ${hourLabel(reach.hourLocal)}, and ${FROST_PROMISE}`
    : WHENEVER_THEY_COME;
}

/* ---------------------------------------------------------------------------
 * The screen the daily-message row opens
 * ------------------------------------------------------------------------ */

/**
 * The heading over the hours.
 *
 * **Declared extension**, for the reason `FROST_WARNINGS_ONLY` is: the design
 * system draws no surface for moving the hour, so it writes no heading over
 * one. Four words in the system's own register for a group heading, which is a
 * noun phrase naming what the group answers, as `How I reach you` and `Your
 * garden` on the same tab are.
 */
export const WHEN_IT_ARRIVES = 'When it arrives';

/* ---------------------------------------------------------------------------
 * The place screen, which the zone row opens
 * ------------------------------------------------------------------------ */

/** The title of the screen the zone row opens. */
export const PLACE_TITLE = 'Your place';

/** The kicker over the place the garden is in, in the shape onboarding's give-back uses. */
export const YOUR_GARDEN_IS_IN = 'Your garden is in';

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
