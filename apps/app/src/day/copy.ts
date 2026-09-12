import {
  formatMeasurement,
  GREENHOUSE_SUNNY_DAY_FRACTION,
  isFreezing,
  type ForecastDay,
  type TaskFamily,
  type UnitPreferences,
} from '@trellis/domain';
import { COMPLETION_WORDS_BY_FAMILY } from '@trellis/task-engine';

import type { Away, AwayPlace } from './away';
import { dayAndMonth, monthName } from './calendar';

/**
 * Every sentence this slice writes for a gardener, in one file.
 *
 * The engine writes the task copy from its own catalogue; these are the strings
 * around it, which no template owns: the window bar's slack, the counted line,
 * the quiet day, and what the app says when it cannot check the weather.
 *
 * They are together for the same reason `packages/task-engine/src/templates.ts`
 * is one file. `eslint.config.mjs` names both in the folk-measure and
 * hardcoded-unit gates, so a dimension written here has to be a number and a
 * unit and the unit has to come from the gardener's own setting. Add a file to
 * that list the moment the product speaks from a new one.
 *
 * Two rules from the voice card decide how a number is written. A duration or a
 * measurement is digits, because it is a figure: "3 days left". A count of
 * things inside a sentence is a word up to nine and digits from ten, because it
 * is prose: "four done", "20 more things".
 */

/** Numbers one to nine, as prose spells them. Ten and above are digits. */
const SMALL_NUMBER_WORDS = [
  'nothing',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
] as const;

/**
 * The same numbers as the word that puts a thing in an order.
 *
 * One entry per number word above, because the count line names a position in
 * the day and the day is capped at `renderRule.dayMaxCards`. Nothing past the
 * cap can reach the fifth of these, and they are written out anyway so that
 * raising the cap does not quietly fall through to the digits below.
 */
const SMALL_ORDINAL_WORDS = [
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
  'eighth',
  'ninth',
] as const;

/** Days in a week, for stating a long window as weeks rather than as a fortnight of days. */
const DAYS_PER_WEEK = 7;

/** The shortest window that reads better as weeks than as a count of days. */
const WEEKS_FROM_DAYS = 14;

/**
 * The rainfall a day has to reach before the header names rain, in millimetres.
 *
 * `component-surfaces.html` settled it at 1 mm on 17 August 2026, and the reason
 * is the gardener rather than the arithmetic: 0.2 mm is a trace that a gardener
 * standing in it would not call rain, so a line naming it tells them about
 * weather they did not have. The figure this file carried was 0.2 and it cited
 * nothing at all.
 *
 * The card counted both against the 245-day Minneapolis season recording
 * committed here. 0.2 named rain on 123 days, which is exactly half the season,
 * and because rain replaces the sky it hid the sky on half the days of the year.
 * 1 names 86 days, about a third, at a median of 4.7 mm. The 37 days between the
 * two figures have a median of 0.4 mm, and those are the days that get their sky
 * back. 2 was measured too, at 66 days, and was not taken because it starts
 * dropping days a gardener would have felt.
 */
const RAIN_WORTH_NAMING_MM = 1;

/**
 * The day's strongest sustained wind at or below which the header says still, in
 * kilometres per hour.
 *
 * The top of light breeze, which is force 2 on the Beaufort scale: wind felt on
 * the face, leaves rustling, a vane moved. Force 3 begins at 12 and is leaves
 * and small twigs in constant motion, which nobody calls a still day. So
 * `component-surfaces.html` takes the published boundary rather than a figure
 * chosen for this product, which is the same move the sky's two thresholds make
 * below by being eighths.
 *
 * Kilometres per hour because that is the unit the source answers in and the
 * unit the forecast row stores. The comparison is made against that stored
 * figure, exactly as the freezing test is, so the answer is a property of the
 * weather rather than of who is reading it.
 *
 * The boundary sits at the top of light breeze rather than in the middle of it
 * for a reason the card states plainly: the wind is a 25 km grid mean, which is
 * the air over a district rather than the air behind one fence, and no threshold
 * repairs that. The word is earned only when the district's strongest wind of
 * the whole day was still light, and a garden more sheltered than the grid was
 * calmer than that.
 *
 * Counted against the 245-day Minneapolis season recording committed here: the
 * threshold is met on 34 days, a frost speaks for two of them and rain for four,
 * so the word is drawn on 28. The lowest daily maximum in those 245 days is 6.9,
 * so force 0 and force 1 never occur at all and a threshold set at the calm end
 * would have been a word that fires on nothing.
 */
const STILL_UP_TO_KMH = 11;

/**
 * The share of a day's daylight with direct sun at or above which the sky is
 * bright, 0 to 1.
 *
 * The greenhouse ventilation rule's own figure rather than a second number for
 * one idea, which is what `component-surfaces.html` asks for by name: the header
 * and that rule read the same field for the same word, so a day either is bright
 * to both of them or to neither. Half is the plainest reading a share can carry,
 * which is that the sun was out for more of the daylight than it was not.
 */
const SKY_BRIGHT_FROM = GREENHOUSE_SUNNY_DAY_FRACTION;

/**
 * The share of a day's daylight with direct sun below which the sky is overcast,
 * 0 to 1.
 *
 * One eighth, from `component-surfaces.html`. The sky is conventionally counted
 * in eighths and overcast is the whole eight eighths of cloud, so the word is
 * earned by the sun breaking through for under an eighth of the daylight.
 */
const SKY_OVERCAST_BELOW = 0.125;

/**
 * A count as a sentence spells it.
 *
 * @param count - How many things.
 * @returns The word for one to nine, and the digits from ten.
 */
export function countWord(count: number): string {
  return SMALL_NUMBER_WORDS[count] ?? String(count);
}

/**
 * How much slack a window has left, in words.
 *
 * @param days - Whole days from today to the day the window closes.
 * @returns The sentence the window bar states under its track.
 */
export function daysLeftSentence(days: number): string {
  if (days <= 0) return TODAY_IS_THE_LAST_DAY;
  if (days === 1) return TOMORROW_IS_THE_LAST_DAY;
  if (days >= WEEKS_FROM_DAYS) return `${String(Math.floor(days / DAYS_PER_WEEK))} weeks`;
  return `${String(days)} days left`;
}

/**
 * What the window bar states on the last day of a window, and on the day before
 * it.
 *
 * Named rather than written inline because the status kicker above the card
 * says the same two things: a deadline inside a day of now is not a weekday any
 * more, so naming one there would have the kicker and the bar under it
 * disagreeing about which day the gardener is looking at.
 *
 * Exported so `kicker-length.test.ts` can hold a weather card away from both of
 * them by name rather than by retyping the sentences it is checking against.
 */
export const TODAY_IS_THE_LAST_DAY = 'Today is the last day';
export const TOMORROW_IS_THE_LAST_DAY = 'Tomorrow is the last day';

/**
 * The kicker over a card that is not late: when the job runs out.
 *
 * Five shapes. Weather is stated as a span up to the day it falls on while a
 * day remains, and as the last day for it once none does, and either way it is
 * named in words, because frost and heat share one hue and a glyph cannot carry
 * the difference between them: "Before Thursday" left the flake and the flame to
 * say which, and the icon set allows a glyph to replace a word only for back,
 * close and camera. Naming the weather also puts the warning somewhere a
 * converted figure cannot lose it, since minus two reads as 28 to a Fahrenheit
 * gardener and 28 carries no alarm at all.
 *
 * Everything else is stated as a span, because a routine job can be done on any
 * day of its window and stating a single day would invent a deadline the
 * gardener does not have. A window with a fortnight left names weeks for the
 * same reason `daysLeftSentence` does: a weekday two weeks out is ambiguous.
 *
 * Inside a day of the deadline the weekday is dropped, because "before
 * Wednesday" said on a Wednesday morning reads as already too late. **Weather
 * keeps its word there rather than losing it with the weekday.** The last-day
 * shapes below carry no weather at all, so a frost card on the night of the
 * frost read "Today is the last day" and left the flake to carry the whole
 * difference between frost and heat, which is the one thing
 * `component-status-line.html` is most emphatic that a glyph may never do. The
 * captain settled the pair on 22 August 2026: `{Weather}, last day for it`, the
 * same construction the passed status uses, so the three weather lines read as
 * one family. Read off the card as well as counted, on the pinned Roboto and in
 * the 235.00dp box at the container floor: the frost shape measures 164.63dp
 * and the heat one 155.84, against the 218.28 the widest sentence in the set
 * takes.
 *
 * **An extension to the design system, marked as one.** The system publishes
 * `{Weather} before {weekday}` for the days before the deadline, and that day is
 * `lastUsableDate`, which is the last day the job can still be done: on a frost
 * card it is the night of the frost itself, so the kicker read `Frost before
 * Saturday` over a headline that then read `Cover the tomato on Saturday night`;
 * the headline names no night at all since 23 August 2026, so this line and the
 * window bar beside it are the whole of what says when the job has to be done. The
 * shape was unreachable for a frost card until the window was corrected on 22
 * August 2026, which is why it survived. Making the fact fit the words was
 * rejected outright, because naming a later day than the frost is the worse of
 * the two errors by a long way, so the captain settled the words instead:
 * `{Weather}, up to {weekday}`, which is the `{Weather}, {when}` family the last
 * day already uses carrying the inclusive sense the span one row down states in
 * the design system's own words. `Frost, up to Wednesday` is the widest of them
 * at 22 characters and 178.77dp of the same box.
 * `docs/design-requests/2026-08-22-a-weather-deadline-that-reads-inclusively.md`
 * is what the system is asked to settle.
 *
 * **The long span reads "within" rather than "in the next".** The captain
 * settled it on 15 August 2026: "Any time in the next {n} weeks" reached 32
 * characters at three, seven and eight weeks and took a second row at four as
 * well, which is four of the nine counts that slot takes. The same span in five
 * fewer characters holds one row at every count. `kicker-length.test.ts` is the
 * gate over every shape here, and `kicker-cap.test-helper.ts` is where the 27
 * characters it allows are derived from: the narrowest container the product
 * draws leaves the kicker's words 235.00dp, and that is what they buy.
 *
 * @param days - Whole days from today to the last day the job can be done.
 * @param day - That day's weekday, in words.
 * @param weather - The word naming the weather that closes the window, or null.
 * @returns The phrase the kicker carries, at the kicker step and in the status ink.
 */
export function deadlineKicker(days: number, day: string, weather: string | null): string {
  if (weather !== null)
    return days <= 0 ? `${weather}, last day for it` : `${weather}, up to ${day}`;
  if (days <= 0) return TODAY_IS_THE_LAST_DAY;
  if (days === 1) return TOMORROW_IS_THE_LAST_DAY;
  if (days >= WEEKS_FROM_DAYS) {
    return `Any time within ${countWord(Math.floor(days / DAYS_PER_WEEK))} weeks`;
  }
  return `Any day up to ${day}`;
}

/**
 * What an overdue card says where its bar would have been.
 *
 * Both shapes open on "Still open", because the whole point of the line is that
 * the job can still be done: `timeline-window-bar.html` titles this state
 * "Closed and still open" and puts the sentence where the bar would have been.
 *
 * **A window that closed earlier today is nought days past, not one.** The
 * sentence floored at a day until 22 August 2026, so a window that shut at six
 * in the evening said "Still open, 1 day past" within the hour.
 *
 * On the day that is the only case there is, which is why the floor was worth
 * finding: `coversDay` in `./day` keeps a card only while its window still
 * touches the day being drawn, so a job whose window closed yesterday is gone
 * by this morning and a late one is always a job that ran out during today. The
 * counted shape is kept because it is the line
 * `component-status-line.html` publishes for a list of cards, which is a
 * surface the app does not draw yet.
 *
 * @param days - Whole days since the window closed, which may be nought.
 * @returns The sentence, which states that the job is still open.
 */
export function daysPastSentence(days: number): string {
  if (days <= 0) return CLOSED_TODAY_AND_STILL_OPEN;
  return days === 1 ? 'Still open, 1 day past' : `Still open, ${String(days)} days past`;
}

/**
 * What the same line says on the day the window itself closed.
 *
 * Named rather than written inline because it is the one shape in this pair
 * that states a day instead of counting them, and because the count it replaces
 * is the thing that was wrong.
 *
 * "Closed" against "still open" is the window bar card's own pairing rather than
 * a contradiction: it titles this state "Closed and still open", where the job
 * is what stays open and the window is what closed. Measured at 188.47dp of the
 * 235.00dp box on the pinned Roboto, which is one row with 46.53 to spare.
 */
const CLOSED_TODAY_AND_STILL_OPEN = 'Still open, closed today';

/**
 * How the weather line opens on a day that goes below freezing.
 *
 * The word comes first and the figure follows it, which is the shape the design
 * system's own frost sentence takes: "Frost is forecast for Thursday night, at
 * minus 2°C". A line that led with the figure would be carrying the warning in
 * the number, and the number changes: minus 2 becomes 28 for a Fahrenheit
 * reader, and 28 carries no alarm at all.
 *
 * "A low around" is the frost task's own phrase for the same figure, so the
 * header and the card say one thing one way.
 */
const FROST_OPENING = 'Frost, a low around';

/** The day's weather, as the header states it. */
export interface WeatherLine {
  /** The sentence, which names frost in words before it states any figure. */
  readonly sentence: string;
  /**
   * True when the day goes below freezing, which is what marks the line in the
   * frost colour and puts the frost glyph in front of it.
   */
  readonly frost: boolean;
}

/**
 * The word for the wind, from the day's strongest sustained wind at ten metres.
 *
 * One word splits it and not a ladder, because there is no second thing this
 * line is able to say about wind: `component-surfaces.html` publishes one
 * threshold and no middle word.
 *
 * **The word is earned by the day's worst moment, not by its average.** The
 * figure is the day's maximum, so still says the air never got worse than light
 * breeze at any hour of it. A daily mean would call a calm morning followed by a
 * thirty-kilometre afternoon a still day, and it is the afternoon that lifts a
 * fleece, flattens a seedling and carries fine seed off the bed. It is also what
 * makes the word checkable, since force 2 is defined by what leaves do and a
 * gardener can look out of the window and see whether the line is telling the
 * truth.
 *
 * **A wind reading that is missing never makes a still day.** The variable is
 * absent from every recording made before 18 August 2026 and from any source
 * that does not publish it, and silence is not calm: an absent figure drops the
 * line straight past this shape to the sky. It is the same answer the sunshine
 * share gets below, and it matters more here, because the reading a gardener
 * would act on is the permissive one.
 *
 * @param speed - The day's strongest sustained wind, or null where the source published none.
 * @returns The word, or null where the day was windier than that or published nothing.
 */
function windWord(speed: number | null): string | null {
  if (speed === null) return null;
  return speed <= STILL_UP_TO_KMH ? 'still' : null;
}

/**
 * The word for the sky, from the share of the day's daylight that had direct sun.
 *
 * Three words and not four, because the forecast row holds a duration of
 * sunshine over a duration of daylight and nothing that counts cloud. A share
 * can say the sun was out; it cannot say the sky was empty, since a full share
 * of sun happens under high cloud as readily as under none. So
 * `component-surfaces.html` makes `bright` the honest top of this ladder and
 * publishes no threshold for `clear` at all. `still` was retired beside it and
 * came back on 18 August 2026 as a shape of its own above this one, once the
 * weather layer landed the wind: it is `windWord` above, and it is the wind
 * rather than the sky. `damp` and `dry` stay retired and the card publishes no
 * threshold for either, so neither may be added here: the first is a second
 * design pass on a quantity nothing reads yet, and the second carried two
 * different claims at once.
 *
 * Measured across every weather recording committed here the share is nearly
 * binary: 82.6 per cent of 266 days read bright, 10.5 overcast and 6.7 cloudy.
 * The middle word is rare rather than wrong, because both recorded coordinates
 * are continental and a maritime coast would fill that band every week. What the
 * measurement does settle is that bright is the default reading and not a
 * compliment, so no copy anywhere may treat it as one.
 *
 * @param share - The share of daylight with direct sun, or null where the source published none.
 * @returns The word, or null where the share is missing and the line says nothing about the sky.
 */
function skyWord(share: number | null): string | null {
  if (share === null) return null;
  if (share >= SKY_BRIGHT_FROM) return 'bright';
  return share < SKY_OVERCAST_BELOW ? 'overcast' : 'cloudy';
}

/**
 * The second half of the line, once the frost row has had its say.
 *
 * Three shapes in the card's own order, and the first one whose condition is met
 * is the whole of it: the rain, then the wind, then the sky. There is one second
 * half and never two, so no shape here is compounded with another and none may
 * be.
 *
 * **A still day and a wet day happen together, and the rain wins.** Four days of
 * the committed season recording are both, and rain is the row above, so the
 * line is the rain on all four.
 *
 * **Still outranks the sky and replaces it**, which it has to or the word never
 * appears at all: every one of the 245 days in that recording carries a
 * published sunshine share, so a wind word placed under the sky would be reached
 * on no day of the season and the product would be publishing a word nobody ever
 * sees. What it costs is the word bright on all 28 of the days it is drawn on,
 * because a calm day over a continent is a high-pressure day. The card calls
 * that the right way round for the same reason it does with rain: bright is the
 * default reading rather than a compliment, and still tells a gardener something
 * they can act on, which is that fine seed will stay where it is put and a fleece
 * will stay on the bed.
 *
 * @param day - The forecast row for the day being shown.
 * @returns The word after the figure, or null where the day states its temperature alone.
 */
function secondHalf(day: ForecastDay): string | null {
  if (day.precipitation_mm >= RAIN_WORTH_NAMING_MM) return 'rain';
  return windWord(day.wind_speed_max_kmh) ?? skyWord(day.sunshine_fraction);
}

/**
 * The line beside the day's date: the temperature, and what the day is doing.
 *
 * The recording is daily, so the figure is the day's high on an ordinary day.
 * On a freezing one it is the day's low instead, because the low is the figure
 * the warning is about and stating the high beside the word frost would be
 * answering a question nobody asked.
 *
 * The freezing test is made against the stored Celsius value the recording
 * carries, never against the string this function returns, so the same night is
 * named a frost whichever scale the gardener reads. It is the reading's own
 * temperature rather than the forecast's frost band, because the band is a
 * probability across ensemble members and belongs to the task the engine
 * generates; this line states what the day itself does.
 *
 * Every figure goes through the conversion layer like every other measurement in
 * the product, which is why this function needs the gardener's settings.
 *
 * **The second half is a closed set of five shapes in order of precedence, and
 * the first shape whose condition is met is the whole line.** There is one
 * second half and never two, which `component-surfaces.html` settled on 17
 * August 2026 and extended on 18 August, when the weather layer landed the wind:
 * a freezing day is the frost sentence and nothing else, a day that reaches the
 * rain figure names the rain, a day whose strongest wind stayed at or below the
 * still figure names the wind, a day carrying a published sunshine share names
 * the sky, and a day carrying none is the temperature on its own. This function
 * is the frost row and the figure every row states; `secondHalf` is the four
 * under it.
 *
 * **Each shape replaces the one under it rather than competing with it.** The
 * card is explicit that something real is dropped in saying so, because 52 of
 * the 86 days that clear the rain figure on the committed season recording are
 * also bright, and that it is the right way round: a gardener who knows it
 * rained can skip the watering, and a gardener who knows it was sunny cannot do
 * anything with that.
 *
 * @param day - The forecast row for the day being shown.
 * @param units - The gardener's two unit settings.
 * @returns The weather in a few words, and whether it is a frost.
 */
export function weatherLine(day: ForecastDay, units: UnitPreferences): WeatherLine {
  const frost = isFreezing({ value: day.temperature_min_c, unit: 'C' });
  const reading = frost ? day.temperature_min_c : day.temperature_max_c;
  const figure = formatMeasurement({ value: reading, unit: 'C' }, units);
  if (frost) return { sentence: `${FROST_OPENING} ${figure}`, frost };
  const word = secondHalf(day);
  return { sentence: word === null ? figure : `${figure}, ${word}`, frost };
}

/**
 * A phrase as the thing it opens spells it.
 *
 * The one place this app changes the case of copy, and it exists because three
 * surfaces state the same phrase in two positions: the counted line opens on a
 * number and the finished sentence carries the same word mid-clause, the You
 * tab's daily-message row opens on an answer the card's failure card states
 * mid-sentence, and either half of the quiet day's reason opens the sentence
 * where the other half does not hold. Writing each phrase twice would be two
 * strings to keep in step.
 *
 * @param phrase - The phrase, as a sentence carries it.
 * @returns The same phrase with a capital first letter.
 */
export function capitalised(phrase: string): string {
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}

/**
 * The same count, as the first word of a sentence spells it.
 *
 * The counted line opens on the number, so the number is capitalised there. The
 * finished sentence carries the same word mid-clause and leaves it lowercase,
 * which is how the design system draws both.
 *
 * @param count - How many things.
 * @returns The word or the digits, with a capital first letter.
 */
export function countWordCapitalised(count: number): string {
  return capitalised(countWord(count));
}

/**
 * The horizon a counted line names when everything it counted falls inside the
 * month being looked at.
 */
export const THIS_MONTH = 'this month';

/**
 * The horizon it names when the count runs past the end of that month.
 *
 * @param month - The month the counted work all falls before.
 * @returns The phrase the line ends on.
 */
export function beforeMonth(month: string): string {
  return `before ${month}`;
}

/**
 * The counted line, which says exactly how much is being held back.
 *
 * A number is the honest form of that sentence. "More" on its own is a tease,
 * and a hidden overview is a lie the screen would be telling all season.
 *
 * The horizon is half of that honesty and the number is the other half. The
 * count is taken over everything the season still holds, so the sentence has to
 * reach as far as the count does: the design system draws it both ways, "Two
 * more things this month" and "20 more things before September", and a line
 * naming a nearer horizon than the count covers is the lie this line exists to
 * prevent.
 *
 * @param count - Everything the day is not showing, over the whole horizon.
 * @param horizon - How far the count reaches, as the two phrases above state it.
 * @returns The line, or null when there is genuinely nothing behind it.
 */
export function countedLine(count: number, horizon: string): string | null {
  if (count <= 0) return null;
  const things = count === 1 ? 'more thing' : 'more things';
  return `${countWordCapitalised(count)} ${things} ${horizon}`;
}

/**
 * What the finished state says once every job has been answered.
 *
 * The tally is deliberately not in it. The count line above the stage carries
 * that, and the design system draws the two together: "All three done" over the
 * progress row, and this sentence on the stage under it. Saying the number
 * twice in adjacent lines is the one thing having both would produce.
 *
 * @param heldBack - How many the day kept back, which is the cap doing its work.
 * @returns The sentence, at the size the finished state draws it.
 */
export function finishedSentence(heldBack: number): string {
  if (heldBack <= 0) return EVERYTHING_FOR_TODAY;
  return `${EVERYTHING_FOR_TODAY} I have kept ${countWord(heldBack)} more back for tomorrow.`;
}

/** What the finished day opens with, which is the design system's own heading for it. */
const EVERYTHING_FOR_TODAY = 'That is everything for today.';

/**
 * The count line on a day with nothing on it at all.
 *
 * It is the legend of the progress row rather than the heading of the stage,
 * which is the design system's arrangement: the row says how much of the day is
 * left and this names the amount, while the stage below states what that means
 * for the gardener.
 */
const NOTHING_TODAY = 'Nothing today';

/** The sentence on the stage of that day, which states the position rather than apologising. */
export const REST_SENTENCE = 'Nothing needs you today.';

/**
 * The second half of the quiet day's reason, as the joined sentence carries it.
 *
 * A lowercase clause with no stop, because the card writes it after a comma.
 * `restReasonLine` is what capitalises whichever half opens the sentence, so
 * this word is written once rather than once per position.
 */
export const NOTHING_CLOSING_CLAUSE = 'nothing has a window closing this week';

/** How the card joins its two halves, comma and all. */
const REST_REASON_JOIN = ', and ';

/**
 * The clauses of the quiet day's reason, made into the sentence the card draws.
 *
 * `scenario-quiet-day.html` calls this "the whole load-bearing sentence" and
 * writes it in two halves: "Monday's rain covered the watering, and nothing has
 * a window closing this week." The card is explicit that both halves are facts
 * the engine holds and that neither is generated, so the day states the halves
 * it holds and says nothing where it holds nothing. That rule is what makes this
 * a list rather than two booleans: one half, the other half, or both, and the
 * card's own order decides which of them opens.
 *
 * **The rain half is said in the future tense**, which is the captain's decision
 * of 22 August 2026 and the one place the app parts from the card's own words.
 * The card writes a rainfall that fell on Monday; `waterFacts` sums the forecast
 * from the day being planned, so the rain that stopped the watering has not
 * fallen yet. Skipping today's watering because rain is due is itself a
 * forward-looking decision, so the engine is right and the card's tense is
 * wrong, and firstmate is correcting the card rather than the app matching it.
 * `held/spoken.ts` writes that half and names the horizon it was counted over,
 * because a sentence with no when in it leaves a gardener unable to tell a
 * rainfall from a forecast, which is the ambiguity the tense was fixed to
 * remove.
 *
 * @param clauses - The halves the day can stand behind, in the card's order.
 * @returns The sentence, or null where the day holds neither half.
 */
export function restReasonLine(clauses: readonly string[]): string | null {
  const [first, ...rest] = clauses;
  return first === undefined ? null : restSentenceOf(first, ...rest);
}

/**
 * The same join, where at least one clause is known to exist.
 *
 * Split out so `restReasonLine` answers null in one place and this answers a
 * string in one place, rather than one function doing both and every caller
 * having to narrow a value it already knows.
 *
 * @param first - The clause that opens the sentence and takes the capital.
 * @param rest - Every later clause, in the card's order.
 * @returns The joined sentence, capitalised and stopped.
 */
function restSentenceOf(first: string, ...rest: readonly string[]): string {
  return `${capitalised([first, ...rest].join(REST_REASON_JOIN))}.`;
}

/**
 * The reason on a quiet day where the closing half is all the app holds.
 *
 * Derived from the clause rather than typed out, so the words a gardener reads
 * on a day that also holds rain and on a day that does not are one string with
 * one position's worth of case applied to it.
 */
export const REST_REASON_NOTHING_CLOSING = restSentenceOf(NOTHING_CLOSING_CLAUSE);

/** The count line once a one-job day has been answered. */
const NOTHING_LEFT_TODAY = 'Nothing left today';

/** The count line on a day holding exactly one job that has not been answered. */
const THE_ONLY_ONE_TODAY = 'The only one today';

/**
 * The line between the progress row and the card: where in the day this is.
 *
 * The number is the point, in the same way it is on the counted line under the
 * footer. A gardener handed one job at a time has no other way to tell a day of
 * one from a day of four, and a screen that will not say which is asking to be
 * trusted about the pace without showing its working.
 *
 * Five sentences cover every day, and all five are the design system's own. The
 * two singular ones are separate strings rather than the plural ones with a one
 * in them, because "The first of one" and "All one done" are not English.
 *
 * @param answered - How many of the day's jobs have been answered.
 * @param total - How many the day handed over.
 * @returns The line, at the legend step above the stage.
 */
export function dayCountLine(answered: number, total: number): string {
  if (total <= 0) return NOTHING_TODAY;
  if (answered >= total) return total === 1 ? NOTHING_LEFT_TODAY : `All ${countWord(total)} done`;
  if (total === 1) return THE_ONLY_ONE_TODAY;
  const ordinal = SMALL_ORDINAL_WORDS[answered];
  if (ordinal === undefined) return `${String(answered + 1)} of ${String(total)}`;
  return `The ${ordinal} of ${countWord(total)}`;
}

/** What the after line says on the last job of a day. */
const THE_LAST_ONE = 'The last one';

/**
 * The line under the card: how much of the day is behind it.
 *
 * Digits rather than a word, because it is the design system's own drawing and
 * because the sentence is a count of things still coming rather than prose
 * about them. It is the other half of the count line above the stage: that one
 * says where this job is, and this one says what is left after it.
 *
 * @param after - How many jobs the day still holds behind the one on the stage.
 * @returns The line, or the sentence that says there are none.
 */
export function afterLine(after: number): string {
  return after <= 0 ? THE_LAST_ONE : `${String(after)} more after this`;
}

/** The kicker above the next dated thing, on the finished and the quiet day alike. */
export const NEXT_LABEL = 'Next';

/**
 * The next dated thing, which both the finished and the quiet day end on.
 *
 * @param day - The day it falls on, in words.
 * @param headline - The job's own headline, which the engine wrote.
 * @returns One line naming the day and the job.
 */
export function nextThingLine(day: string, headline: string): string {
  return `${day} - ${headline}`;
}

/**
 * What the quiet day offers instead of work. An invitation, at the weight of one.
 *
 * `scenario-quiet-day.html` draws this control twice and labels it two different
 * ways: "Add a note about the garden" on one quiet day, and "Look at the back
 * beds" on the other. What the card says the control is, it says once: "One
 * quiet way in to the garden. It is the answer to 'then why did I open this'."
 *
 * The first of those two labels promises the note composer, which is decided and
 * routed and is not built, and pressing it opened a diary with nothing on it to
 * write with. So the control takes the label the card gives it for the
 * destination that does exist, and goes there. The note wording comes back with
 * the composer.
 */
export const LOOK_AT_THE_GARDEN = 'Look at the garden';

/** The primary action on a card inside its window. A verb the gardener would say. */
const DONE = 'Done';

/**
 * The same action on a card whose window has closed.
 *
 * The late-completion card draws it as "Mark done", because the tap no longer
 * says the work happened now: it opens the question of which day it happened on.
 * The label states that before it is pressed rather than after.
 */
const MARK_DONE = 'Mark done';

/**
 * Which of the two the primary on the day carries.
 *
 * The day is a stack worked through one job at a time, and the design system
 * draws these two words on every specimen of it: `screens-season-today.html`,
 * `screens-at-every-width.html` at all five widths, `foundations-dark-theme.html`
 * and the captain's own prototype. The task detail view is the one surface that
 * departs from them; see `jobPrimaryLabel`.
 *
 * @param windowClosed - True once the job is past its own window.
 * @returns The label the primary draws.
 */
export function donePrimaryLabel(windowClosed: boolean): string {
  return windowClosed ? MARK_DONE : DONE;
}

/**
 * How the gardener claims an act, which is the opening of the one sentence they
 * are the subject of.
 *
 * The present perfect rather than the past simple: the gardener is saying the
 * job is now done, not narrating when. The diary is what narrates, and it writes
 * the past simple, one `diary_headline` per template.
 */
const I_HAVE = 'I have';

/**
 * The primary on the task detail view, in the job's own words.
 *
 * The captain settled this on 2026-08-17, decision `task-detail-primary-label`:
 * the task detail screen's main control says the job's own words, not "Done".
 * `timeline-task-detail.html` draws "I have sown them" and the prototype draws
 * it too; the app drew "Done" until then.
 *
 * **It is the day card's words that stay "Done", and only this screen that
 * changes.** The day hands over one job at a time and the same two controls are
 * pressed all season, so the words there are short and never change under the
 * stack. This screen is a document about one job, its primary is the only
 * full-width control on it, and the gardener arrived by asking a question about
 * that job in particular. `donePrimaryLabel` above is the other half, and every
 * drawn specimen of the day card in the design system and in the prototype says
 * "Done", so that half is not drift.
 *
 * **The words are read rather than written here.** They are the family's own,
 * out of `COMPLETION_WORDS_BY_FAMILY`, which is the same record
 * `whichDayQuestion` reads and the same one the engine's "Did you water it?"
 * reads. There is no second table of completion wording, because a second table
 * drifts away from the first: a family added to `data/enums/task_family.yaml`
 * has to declare both forms of its phrase or the build stops.
 *
 * **There is no second label for a closed window.** "Done" needs "Mark done"
 * because "Done" reads as done now, and the tap on a late job opens the question
 * of which day instead. A claim in the perfect states no day at all, so the
 * question that follows it is the natural next one rather than a surprise, and
 * one label covers both.
 *
 * @param family - The kind of job the screen is about.
 * @returns The label the primary draws.
 */
export function jobPrimaryLabel(family: TaskFamily): string {
  return `${I_HAVE} ${COMPLETION_WORDS_BY_FAMILY[family].claimed}`;
}

/**
 * The answer that ends the plant, on a harvest job for a crop picked again and
 * again.
 *
 * The gardener's own words rather than the catalogue's: `successive_pick` is
 * what a crop record calls it and "that was the last of it" is what somebody
 * says standing over a bed with nothing left on the plant. It states the fact
 * and never the consequence, because the consequence is that the product stops
 * asking, and a control labelled with that would be the app talking about
 * itself.
 *
 * It is a claim about the past, like Done beside it, and not an instruction. The
 * captain settled the shape on 20 August 2026 and left the wording here; see
 * `day/last-of-it.ts` for which jobs carry it.
 */
export const LAST_OF_IT = 'That was the last of it';

/**
 * The answer that says where the plant went, on a job that moves one.
 *
 * The captain's instruction of 24 August 2026: a card that calls for a move
 * offers the move. Planting out, potting on and grafting all put a plant
 * somewhere else, and until now the account went on holding it wherever it was
 * first written, so every figure read off the container was read off the wrong
 * one.
 *
 * It is the boundary control for the reason `LAST_OF_IT` beside it is: Done is
 * what the screen is asking for, and this is a second true answer rather than
 * the expected one. The two never appear together, because the families that
 * move a plant and the family that is picked again and again are different
 * families; `day/moving.ts` and `day/last-of-it.ts` are what decide each.
 *
 * The gardener's own words, a claim about the past, and it states the fact
 * rather than the consequence, exactly as the two labels around it do. Which
 * container it went into is the screen behind it and not this label, because a
 * bed is something the gardener names and a control cannot carry free text.
 *
 * **An extension to the design system, marked as one**, and staged with the
 * screen it opens in
 * `docs/design-requests/2026-08-24-moving-a-plant-from-the-card-that-asks.md`.
 */
export const PUT_IT_SOMEWHERE_ELSE = 'I put it somewhere else';

/** The quiet action beside it. Deferral is the pressure valve, so it is always there. */
export const NOT_TODAY = 'Not today';

/** What the failed state offers. One action, and it is the one that helps. */
export const TRY_AGAIN = 'Try again';

/**
 * The question a late completion asks, and its three answers.
 *
 * The design system's confirmation rule is degrees rather than a boolean, no
 * more of them than `renderRule.confirmationMaxDegrees` allows, in the order of
 * the thing being measured. Here the thing being measured is how long ago, so
 * the order runs from the most recent answer to the one that needs a list.
 * Nothing here implies the gardener failed: the question is about the record,
 * never about them.
 *
 * These are the words. `COMPLETION_DEGREES` in `./completion` is the list the
 * footer draws, and it is what that ceiling is asserted against.
 */
export const WHEN_DID_YOU_DO_IT = 'When did you do it?';

/** The first degree, and the primary. One tap covers the common case. */
export const JUST_NOW = 'Just now';

/** The second degree, and by a long way the second most common answer. */
export const YESTERDAY = 'Yesterday';

/** The third, which opens the list rather than answering by itself. */
export const PICK_A_DAY = 'Pick a day';

/**
 * The heading on the list of days, written from the job's own verb.
 *
 * @param family - The kind of job being filed.
 * @returns The question, naming the work rather than the tap.
 */
export function whichDayQuestion(family: TaskFamily): string {
  return `Which day did you ${COMPLETION_WORDS_BY_FAMILY[family].asked}?`;
}

/**
 * What pressing the scrim over the list of days does.
 *
 * **An extension to the design system, marked as one.** The system states the
 * scrim and states that this sheet carries no close control, and it publishes no
 * name for the scrim, so a screen reader announced the only way off the sheet as
 * an unnamed button. This wording is the act rather than the shape: leaving this
 * sheet closes it and answers nothing, which is exactly what `onDismiss` does.
 * See `docs/design-requests/2026-08-22-naming-the-scrim.md`.
 */
export const CLOSE_WITHOUT_ANSWERING = 'Close without answering';

/** What the row for the day the window closed says about itself. */
export const WINDOW_CLOSED = ' - the day the window closed';

/** What the earliest row says when the task's own start is what stops the list. */
export const GAVE_YOU_THIS = ' - the day I gave you this';

/**
 * What the list says about where it stops.
 *
 * Stated rather than hidden. A list that silently refuses a day teaches the
 * gardener that the record is not theirs to correct, and the reason it stops is
 * a fact about the task rather than a limit imposed on them.
 *
 * @param dayPhrase - The earliest day offered, as a sentence names it.
 * @param boundedByTask - True when the task's own start is what stops the list.
 * @returns The sentence under the heading.
 */
export function backstopSentence(dayPhrase: string, boundedByTask: boolean): string {
  const stem = `Anything back to ${dayPhrase}`;
  return boundedByTask ? `${stem}, when I gave you the task.` : `${stem}.`;
}

/**
 * What the app says once a late completion has been filed.
 *
 * The response to a late completion is a fact about the record, and the system
 * showing its working is the strongest possible reason to tell it the truth next
 * time. Never a word of forgiveness, because nothing needed forgiving.
 *
 * @param day - The day it was filed on, in words.
 * @returns The line under the finished state.
 */
export function filedOnLine(day: string): string {
  return `Filed on ${day}, which is the day you did it and not today.`;
}

/**
 * Everything the task detail view says that no template owns.
 *
 * The screen that says exactly how to do the job on the card, which is where
 * every figure the crop record holds is stated. The four questions below are
 * the questions a gardener asks in the order they ask them, and they are the
 * design system's own words for them rather than the schema's: the record calls
 * the second of the two spacings `spacing_in_row_cm`, and nobody standing over
 * a row of seedlings calls it that.
 *
 * The figures themselves are not here. They come out of the curated record
 * through `formatMeasurement`, which is what puts them in the gardener's own
 * units; `day/detail.ts` is what reads them.
 */

/** What a screen reader says in place of the back chevron. */
export const BACK = 'Back';

/** The heading over the table of figures. */
export const THE_FIGURES = 'The figures';

/** The heading over the one part of a job no other surface carries. */
export const KNOW_IT_WORKED = 'You will know it worked when';

/** How deep the seed goes. */
export const HOW_DEEP = 'How deep';

/** How far apart it goes in, and how far apart the plants stand when they are set out. */
export const HOW_FAR_APART = 'How far apart';

/** How far apart the seedlings are left once the weaker ones have been taken out. */
export const THIN_TO = 'Thin to';

/** How long the crop takes from this job to something worth picking. */
export const READY_IN = 'Ready in';

/**
 * When the thinning happens, which is the one figure on this screen with a
 * condition on it rather than a date.
 *
 * A thinning distance with no cue is a figure a beginner cannot act on: too
 * early and the row is thinned to seedlings that were never going to make it,
 * too late and the roots come up together. The first true leaves are the cue
 * every consulted source gives, and it is a thing to look at rather than a day
 * to count to.
 */
export const ONCE_THE_TRUE_LEAVES_OPEN = 'once the first true leaves open';

/**
 * What the disclosure over the weather reasoning says closed.
 *
 * What it says open is `HIDE_THE_REASON` in `garden/copy.ts`, and this is now
 * the one disclosure left holding a reason; that file says why the words stay
 * there. Import them rather than writing them again here.
 */
export const WHY_NOW = 'Why now?';

/**
 * The escape at the foot of the detail view.
 *
 * The same answer the quiet control on the card gives, said as the gardener
 * would say it. It is a disclosure rather than a second primary because the
 * window bar is what absorbs a day missed, so nothing here is a failure state
 * and nothing here apologises.
 */
export const COULD_NOT_DO_THIS_TODAY = 'I could not do this today';

/**
 * A curated range, as the detail view states it.
 *
 * Both ends, never a midpoint. Two sources that disagree produce a range and
 * the honest form of it is to say so; a number nobody published is the one
 * thing this product will not print. A range whose ends meet collapses to one
 * figure, because "2 cm to 2 cm" is a range only in the data.
 *
 * @param low - The bottom of the published range, already written.
 * @param high - The top of it, already written.
 * @returns One figure, or both with the word between them.
 */
export function figureRange(low: string, high: string): string {
  return low === high ? low : `${low} to ${high}`;
}

/**
 * How long the crop takes, which is a count of days rather than a measurement.
 *
 * Days are the same word in both unit systems, so this is the one figure on the
 * screen that does not go through the conversion layer. Digits, because a
 * duration is a figure and the voice card spells figures in digits.
 *
 * @param low - The fewest days any consulted source published.
 * @param high - The most.
 * @returns The figure, with its unit.
 */
export function daysRange(low: number, high: number): string {
  const days = low === high ? String(low) : `${String(low)} to ${String(high)}`;
  return `${days} days`;
}

/**
 * The task family the icon set names a glyph for.
 *
 * Frost is the one weather the design system draws, and the one the app has to
 * name in words wherever it states a figure below freezing. Typed against
 * `TaskFamily` for the reason `COMPLETION_WORDS_BY_FAMILY` is: a family renamed
 * in `data/enums/task_family.yaml` has to fail to compile here rather than
 * quietly stop matching.
 */
export const FROST_FAMILY: TaskFamily = 'frost.protect';

/** The word that names frost, wherever the product marks a figure as one. */
export const FROST_WORD = 'Frost';

/**
 * The word for the window a job stands in, at the trailing end of its legend.
 *
 * The window bar's legend is a two-ended row: how long is left at the leading
 * end, and the word for the window it stands under at the trailing end. That is
 * what `tokens.type.scale.legend.usage` states the step is for, and what
 * `timeline-task-detail.html` draws on both the detail view and the same job on
 * the card: `12 days left` against `Sowing window`.
 *
 * **The record is exhaustive over `TaskFamily`, for the reason
 * `COMPLETION_WORDS_BY_FAMILY` is.** A family added to
 * `data/enums/task_family.yaml` with no word here fails to compile, and there
 * is deliberately no fallback: a window nobody has named is a window the
 * gardener would be shown an invented word for.
 *
 * **Two shapes, and which one a family takes is decided by one thing.** A job
 * window is named after the work, as the design system names the sowing one. A
 * window named after a thing a greenhouse physically has would be read as that
 * thing, so those families take the bare noun instead, which is the shape the
 * design system already draws for weather: `Frost` on the window bar card, with
 * no suffix on it.
 *
 * Every word below is taken from the family's own templates in
 * `packages/task-engine/src/templates.ts` where it has any, and from the
 * family's rationale in `data/enums/task_family.yaml` where it has none yet.
 * Nothing here is a new register.
 *
 * The vocabulary past `Sowing window`, `Frost` and `Heat` is an extension the
 * design system does not publish. It is staged for hand-back in
 * `docs/design-requests/2026-08-15-the-word-for-a-window.md`.
 */
export const WINDOW_NAME_BY_FAMILY: Readonly<Record<TaskFamily, string>> = {
  // The design system's own words, on both drawings in `timeline-task-detail.html`.
  // One name covers all three, the way one completion verb does: what the
  // gardener is being given a window for is the sowing.
  'sow.indoor': 'Sowing window',
  'sow.direct': 'Sowing window',
  'sow.succession': 'Sowing window',
  // "Move a seedling into a larger container", and the verb is "pot it on".
  pot_on: 'Potting-on window',
  // "Start hardening off the {plant_name}", and the verb is "harden it off".
  harden_off: 'Hardening-off window',
  // "Plant out the {plant_name}". The gardener's word for it, not the schema's.
  transplant: 'Planting-out window',
  // "Graft the {plant_name} onto the rootstock", and the verb is "graft it".
  graft: 'Grafting window',
  // One name for all three, because the gardener is being given a window to
  // water in and where the water lands is the template's business.
  'water.outdoor': 'Watering window',
  'water.indoor': 'Watering window',
  'water.greenhouse': 'Watering window',
  // The bare noun the window bar card itself draws at this end of the legend.
  [FROST_FAMILY]: FROST_WORD,
  // The other weather word the app already publishes, in the same shape.
  'heat.protect': 'Heat',
  // "Thin the {plant_name} seedlings".
  thin: 'Thinning window',
  // "Put a {support_kind} in for the {plant_name}". The kind is the template's
  // slot, so the window is named after the support rather than after a stake.
  support: 'Support window',
  // "Pinch out the side shoots" and "the tips".
  'prune.pinch': 'Pinching window',
  // "Watch for the female {plant_name} flowers". The window is the flush, which
  // is the thing that opens and closes rather than the watching.
  pollinate: 'Flowering window',
  // Moving a plant or changing a grow light. Named bare, because a light window
  // in a garden is an aperture.
  'light.adjust': 'Light',
  // "Hold the greenhouse for the {plant_name}", which is holding a temperature
  // band. Named bare and after the warmth, because a greenhouse window is a
  // pane of glass.
  'greenhouse.condition': 'Warmth',
  // Opening or closing it. Bare for the same reason, and one word covers both
  // directions the way the family's own verb does.
  'greenhouse.vent': 'Venting',
  // "Read the greenhouse thermometer". Bare for the same reason.
  'greenhouse.read': 'Thermometer',
  // "Harvest the {plant_name}", and the crop schema already calls the period a
  // harvest window.
  harvest: 'Harvest window',
  // `acquire.ts` dates this backwards from the job that needs the item, one
  // acquisition window ahead of it, so the window is the lead time. Never a
  // shop, a price or a link, per design system amendment A10.
  acquire: 'Lead time',
  // A question the engine cannot answer any other way. What the gardener did
  // was look.
  'observe.confirm': 'Checking window',
  // "The planting is finished. Clear it and record the outcome."
  end_of_life: 'Clearing window',
};

/**
 * The word that names the weather closing a window.
 *
 * The icon set says an icon may replace a word only for back, close and camera,
 * so weather always carries its word. There is one word per weather family and
 * the family is what the engine already decided.
 *
 * Partial over `TaskFamily`, deliberately, and the one record in this file that
 * is: most families are not weather at all, so an exhaustive one would need a
 * word for potting on. The keys are still checked against the union, which is
 * what stops a renamed family leaving a tag that matches nothing.
 *
 * The words are read out of `WINDOW_NAME_BY_FAMILY` rather than restated, so a
 * weather family cannot end up named one thing on a window bar's legend and
 * another on the Garden tab's attention line.
 */
export const WEATHER_TAGS: Readonly<Partial<Record<TaskFamily, string>>> = {
  [FROST_FAMILY]: WINDOW_NAME_BY_FAMILY[FROST_FAMILY],
  'heat.protect': WINDOW_NAME_BY_FAMILY['heat.protect'],
};

/**
 * What the app says about how long the gardener has been away.
 *
 * `scenario-coming-back.html` publishes all three, and every one of them opens
 * on the same clause and closes on whichever second half is true. The opening
 * clause is replaced rather than qualified, because a reassurance with an
 * exception after it is not a reassurance.
 *
 * **The count is spelled by rule 3 of `voice-rules.html` and not by the card's
 * own specimen.** That rule is the published one: "inside a sentence a count of
 * things is a word up to nine and digits from ten", which is what `countWord`
 * already writes everywhere else in this app. The card draws "eleven days" in
 * one specimen and "34 days" in the next, so the two disagree at exactly the
 * range between them; the rule wins over a card's literal, as the type scale
 * does, and the difference is raised back to the system.
 *
 * **The bed's own name heads the clause, which is the card's rule.** It names
 * one bed and it names the one the sentence is about, and it names the garden
 * where more than one bed was being tended, because a list of beds grows without
 * limit. A space name is the gardener's own text, so a singular one reads against
 * the plural verb the card publishes; that is a correction owed to the system
 * rather than a wording this app may invent, and it is raised in
 * `docs/design-requests/2026-08-25-coming-back-after-being-away.md`.
 *
 * @param away - Which of the three shapes is true, from `day/away.ts`.
 * @returns The sentence the band states.
 */
export function awayLine(away: Away): string {
  const opening = awayOpening(away.place);
  if (away.kind === 'season_turned') {
    return `${opening} since ${monthName(away.since)}. ${SEASON_IS_OVER}`;
  }
  const clause = `${opening} for ${countWord(away.days)} days.`;
  return away.kind === 'nothing_ended'
    ? `${clause} ${NOTHING_HAS_GONE_WRONG}`
    : `${clause} ${didNotMakeIt(away.ending.crop, away.ending.on)}`;
}

/** The opening clause, which names the bed or the garden and nothing else. */
function awayOpening(place: AwayPlace): string {
  return place.kind === 'space'
    ? `Your ${place.name} have been on their own`
    : 'Your garden has been on its own';
}

/** The second half where every plant that was standing is still standing. */
const NOTHING_HAS_GONE_WRONG = 'Nothing has gone wrong.';

/** The second half past a whole season, which says where everything went. */
const SEASON_IS_OVER = 'That season is over and it is all in your diary.';

/**
 * The second half where a plant came to nothing.
 *
 * The gardener's own phrase. `died` is not what a person says about their own
 * basil and `failed` is banned outright by `voice-rules.html`.
 *
 * @param crop - The crop's common name, lowered.
 * @param on - The day it ended, in `YYYY-MM-DD` form.
 * @returns The sentence.
 */
function didNotMakeIt(crop: string, on: string): string {
  return `The ${crop} did not make it through the frost on ${dayAndMonth(on)}.`;
}

/**
 * What the app says when it is showing weather it could not check.
 *
 * Not an error and never the word. It states what is true, timestamps it, and
 * gets out of the way. A frost warning resting silently on a stale forecast is
 * the worst failure in the product, so the staleness is said out loud.
 *
 * @param day - The day the weather was last known good for, in words.
 * @returns The sentence.
 */
export function staleWeatherLine(day: string): string {
  return `I have not been able to check your weather since ${day}. This is what I knew then.`;
}

/** What the app says when it has no signal at all. */
export function offlineLine(day: string): string {
  return `No signal here. This is what I knew on ${day}.`;
}

/**
 * What the app says about a garden it has never had a forecast for.
 *
 * The one weather sentence that names no day, because there is no day to name:
 * a place the source publishes nothing for has never had a forecast reach the
 * phone, which is exactly why neither of the two sentences above it can be said
 * here. It takes no argument for that reason.
 *
 * `scenario-add-space.html`'s own words, published on 30 August 2026 and
 * transcribed rather than composed. The second half is there because the first
 * on its own says what the app could not do and not what that costs the
 * gardener, and what it costs is that nothing in front of them is weather.
 *
 * @returns The sentence.
 */
export function neverKnownWeatherLine(): string {
  return 'I have never been able to check the weather here. Nothing on this day is read off a forecast.';
}

/**
 * What the task detail view says when the day it is drawn from has moved on.
 *
 * The screen is opened on one job off the day's own stage, and the app's one
 * clock reads again on two events by design: the app coming back to the
 * foreground, and the phone's calendar turning over. Either can rebuild the day
 * so the stage is a different job, with nothing answered and therefore nothing
 * to close the screen with. It drew an empty canvas until 23 August 2026, with
 * the bar and the way back inside the branch that was not taken.
 *
 * `timeline-task-detail.html` settles both halves of what is said here, under
 * "When the day has moved on from the job", and both are transcribed rather
 * than composed. It is a statement about time passing rather than about
 * anything going wrong, which is why the card it goes on is ruled in the
 * unconfirmed status's slate rather than in the rust of a failure. See
 * `missing-answer.ts`.
 */
export const DAY_MOVED_ON_HEADING = 'The day has moved on from this job';

/** The line under it: what happened to the job, and what is still true. */
export const DAY_MOVED_ON_SENTENCE =
  'This job was on an earlier day, and the day I am holding now does not carry it. Anything you had already told me about it is written down, and the rest of your day is untouched.';

/** The heading on the one state where something genuinely went wrong. */
export const FAILED_HEADING = 'I could not save that';

/** What it says under the heading: what happened, and what is safe. */
export const FAILED_SENTENCE =
  'Your answer is still here and I will try again. Nothing has been lost.';

/** The heading over an answer the record would not take. */
export const REFUSED_HEADING = 'That one did not stand';

/**
 * What it says under the heading.
 *
 * It names the job and says what the record holds instead, because a refusal is
 * only ever the lattice: something else already settled this job, and the
 * gardener's answer arrived after it. No code and no word the voice rules ban.
 *
 * @param job - The headline of the job whose answer was refused.
 * @returns The sentence.
 */
export function refusedSentence(job: string): string {
  return `"${job}" was already settled before your answer reached me, so the record still says what it said.`;
}

/**
 * The kicker over a question, which states the record rather than a deadline.
 *
 * The design system's own confirmation kicker names what the record holds and
 * that nobody has confirmed it, as in "12 mm forecast, not confirmed". A missed
 * job has no figure behind it at all, so what the record holds is nothing.
 */
export const NOTHING_WRITTEN_DOWN = 'Nothing written down';

/**
 * The two answers to a question, most to least.
 *
 * Words the gardener would actually say, and neither repeats the verb: the
 * headline already carries the job, so an answer naming it again would be the
 * product saying one thing twice. `day/confirmation.ts` is what pairs each of
 * them with the fact it settles.
 */
export const CONFIRMATION_LABELS = {
  did: 'I did',
  didNot: 'I did not',
} as const;

/**
 * The two answers to what a plant looks like, most to least.
 *
 * The same rule as the pair above, applied to the other of the two questions in
 * the `observe.confirm` family. The card already carries the question in the
 * crop record's own words, so neither answer repeats it, and both are words a
 * gardener would say standing over the bed.
 *
 * Neither of them is a "no". `voice-confirmation.html` bans "Yes / No / Not
 * sure" by name, and the ban is about what the middle one means rather than
 * about the count: a control that settles nothing is the failure. These two both
 * settle something. The first says the plant has got there, which moves it on;
 * the second says it has not got there yet, which is a fact about a plant still
 * coming rather than a refusal to answer, and it is why `record/answers.ts`
 * carries a fourth answer at all.
 */
export const OBSERVATION_LABELS = {
  seen: 'I can see it',
  notYet: 'Not yet',
} as const;

/**
 * The two answers to whether a crop is finished, most to least.
 *
 * `voice-is-it-finished.html`'s own strings, approved by the captain on 24
 * August 2026, at 13 and 21 characters. The card states the rule behind them
 * outright: "both answers are claims about the plant rather than instructions to
 * the app, which is what the gardener is in a position to say". So neither is
 * *Remove it* and neither is *Keep it*, because the gardener is answering about
 * their garden rather than telling the product what to do with a record.
 *
 * The first is the ink primary and the second is the quiet one, which the card
 * draws and which the three weights in `component-controls.html` explain: the
 * question on the screen is whether the crop is finished, so the answer it is
 * asking for takes the fill, and the answer that leaves everything as it was
 * takes the weight every other way out of a card takes. Neither one is a
 * boundary control, because neither is a second true answer to a question whose
 * first answer is expected: they are the two answers.
 *
 * `Not today` is drawn under them and is imported from the pair above, because
 * it is the deferral every card in this product carries and nothing about this
 * question changes it.
 */
export const FINISHED_ANSWERS = {
  finished: 'It is finished',
  moreToCome: 'There is more to come',
} as const;

/** The four destinations, in the order the tab bar draws them. */
export const TAB_LABELS = {
  tasks: 'Tasks',
  garden: 'Garden',
  diary: 'Diary',
  you: 'You',
} as const;
