import {
  WEEKLY_TIME_BUDGET_VALUES,
  type TimePeriod,
  type TimeUnit,
  type WeeklyTimeBudget,
} from './generated/enums.js';

/**
 * How much time a gardener says they can put into their garden.
 *
 * The captain asked for this on 11 September 2026: "the user should be able to
 * have complete dynamic control over how much time they can invest into
 * gardening, they can input 10 minutes a week, 1 hour a day, 30 minutes
 * bi-weekly, and so on". So the thing a gardener states is three parts, an
 * amount, the unit it is stated in and the period it comes round on, and this
 * module is the whole of what that means.
 *
 * **The canonical figure is minutes a week, and `minutesAWeekOf` is the only
 * place it is worked out.** A week is the grain because the only gate that has
 * ever read this answer counts a trailing seven days per profile, which is
 * `WEEKLY_RELEASE_WINDOW_DAYS` and `rejectForVolume`. So every consumer reads
 * one number in one named unit rather than a band name, and a period the
 * planner does not itself count in is normalised on the way in rather than
 * being carried around as a second kind of answer.
 *
 * **The three parts are what is stored and the figure is what is derived.** The
 * gardener said "30 minutes a fortnight" and the product has to be able to say
 * it back to them; storing 15 minutes a week instead would lose the sentence
 * and leave the dial with nothing to open on. So the account holds the three
 * parts and every reader takes the figure off them.
 *
 * **Two tables downstream turn that figure into a number of things, and both
 * read one curve.** `weeklyReleaseCap` is here, because it is the promise the
 * question makes, and the crop shortlist's own length is in the app beside the
 * shortlist. Each is a set of anchors read by `alongTheCurve`, so the two
 * cannot come to interpolate differently between the same two points.
 *
 * **Every band a gardener has already answered has a figure here**, in
 * `TIME_INVESTMENT_BY_WEEKLY_BAND`, and each one reproduces that band's own two
 * downstream numbers exactly. That is what makes the move a migration rather
 * than a re-ask.
 */

/** Minutes in one hour. */
const MINUTES_PER_HOUR = 60;

/**
 * Days in the mean Gregorian year.
 *
 * The calendar's own rule rather than a measurement: 365 days, a leap day every
 * fourth year, none in a century year, and one again every four hundredth. It
 * is here so a month and a year agree with each other about how many months
 * there are in one, which four weeks to a month would not.
 */
const MEAN_GREGORIAN_YEAR_DAYS = 365.2425;

/** Months in a year. */
const MONTHS_IN_A_YEAR = 12;

/** Minutes in one of each unit, which is what the amount is multiplied by. */
const MINUTES_IN_ONE: Readonly<Record<TimeUnit, number>> = {
  minute: 1,
  hour: MINUTES_PER_HOUR,
};

/**
 * How many days each period spans.
 *
 * Every figure is the period's own definition rather than a convenience: a
 * fortnight is two sevens, a month is a twelfth of the mean year and a year is
 * that mean year. The week's own entry is what a figure is normalised against,
 * so there is no second statement anywhere of how long a week is.
 */
const DAYS_IN_A_PERIOD: Readonly<Record<TimePeriod, number>> = {
  day: 1,
  week: 7,
  every_two_weeks: 14,
  month: MEAN_GREGORIAN_YEAR_DAYS / MONTHS_IN_A_YEAR,
  year: MEAN_GREGORIAN_YEAR_DAYS,
};

/** What a gardener said about the time their garden gets. */
export interface TimeInvestment {
  /** How many of the unit, which is what the number dial counts. */
  readonly amount: number;
  /** Which unit the amount is stated in. */
  readonly unit: TimeUnit;
  /** How often that amount comes round. */
  readonly period: TimePeriod;
}

/**
 * The amount alone, in minutes, with nothing said about how often.
 *
 * @param investment - What the gardener said.
 * @returns The amount converted to minutes.
 */
export function minutesOf(investment: TimeInvestment): number {
  return investment.amount * MINUTES_IN_ONE[investment.unit];
}

/**
 * The canonical figure: how many minutes a week the gardener's answer comes to.
 *
 * Every consumer of this answer reads this rather than a band name, and the
 * unit is named in the function's own name because a bare number of minutes and
 * a bare number of minutes a week are two different things.
 *
 * @param investment - What the gardener said.
 * @returns Minutes a week, which may be a fraction.
 */
export function minutesAWeekOf(investment: TimeInvestment): number {
  return (minutesOf(investment) * DAYS_IN_A_PERIOD.week) / DAYS_IN_A_PERIOD[investment.period];
}

/** One point a curve is drawn through: at this figure of minutes, this many. */
export interface CurveAnchor {
  /** Where along the curve this point sits. */
  readonly minutesAWeek: number;
  /** What the curve answers there. */
  readonly figure: number;
}

/**
 * A run of anchors and the smallest answer they may produce.
 *
 * Ascending by `minutesAWeek`, with no two anchors at the same figure of
 * minutes, because the reader interpolates between neighbours and two points at
 * one place have no gradient between them.
 */
export interface Curve {
  /** The points, ascending, at least one of them. */
  readonly anchors: readonly [CurveAnchor, ...CurveAnchor[]];
  /** The smallest figure the curve may ever answer. */
  readonly floor: number;
}

/**
 * Where the curve is flat, which is its furthest anchor along.
 *
 * @param curve - The anchors and the floor.
 * @returns The anchor at the greatest figure of minutes a week.
 */
function ceilingOf(curve: Curve): CurveAnchor {
  const [first] = curve.anchors;
  return curve.anchors.reduce(
    (furthest, anchor) => (anchor.minutesAWeek > furthest.minutesAWeek ? anchor : furthest),
    first,
  );
}

/**
 * The curve's own answer before it is rounded or floored.
 *
 * Below the first anchor the line runs straight back to the origin, because no
 * time at all buys nothing and the floor is what keeps a small answer usable.
 * Between two anchors it is a straight line. Past the last it is flat, so the
 * last anchor is the ceiling.
 *
 * @param anchors - The points, ascending by minutes a week.
 * @param minutesAWeek - Where to read the curve.
 * @returns The unrounded figure there.
 */
function rawFigureAt(
  anchors: readonly [CurveAnchor, ...CurveAnchor[]],
  minutesAWeek: number,
): number {
  const [first] = anchors;
  if (minutesAWeek <= first.minutesAWeek) {
    return (first.figure * minutesAWeek) / first.minutesAWeek;
  }

  let lower = first;
  for (const upper of anchors) {
    if (minutesAWeek <= upper.minutesAWeek) {
      const run = upper.minutesAWeek - lower.minutesAWeek;
      return (
        lower.figure + ((upper.figure - lower.figure) * (minutesAWeek - lower.minutesAWeek)) / run
      );
    }
    lower = upper;
  }
  return lower.figure;
}

/**
 * How many of something a gardener's week buys, read off a curve.
 *
 * One reader for every table that turns minutes a week into a count, so two
 * tables cannot come to interpolate differently between the same two points.
 * The answer is a whole number, because everything downstream counts things.
 *
 * @param curve - The anchors and the floor.
 * @param minutesAWeek - What the gardener's answer comes to.
 * @returns A whole number, never below the curve's floor.
 */
export function alongTheCurve(curve: Curve, minutesAWeek: number): number {
  return Math.max(curve.floor, Math.round(rawFigureAt(curve.anchors, minutesAWeek)));
}

/**
 * How many tasks one gardener may be handed in a week.
 *
 * This is the promise the question makes, and it is the only place the promise
 * is written as a number. Setting up's own weekly question tells the gardener
 * exactly what it buys: "This sets how many jobs I hand you in a week. It does
 * not decide what you can grow." It replaces `WEEKLY_RELEASE_CAP_BY_TIME_BUDGET`,
 * which said the same thing per band and is gone, and every anchor here is one
 * of that table's own figures at the minutes the band it came from states.
 *
 * Where they come from. The design system's own week of notifications runs one
 * gardener with two raised beds through seven days and five of those days carry
 * work, so thirty minutes a week buys five. The lowest anchor follows from the
 * bands' own stated minutes, 10 : 30, and the ceiling is the most this product
 * will hand anybody. Nothing here is a measurement of how long a job takes,
 * because no task, template or crop record carries a duration; they are a
 * stated volume, and retuning the promise is retuning these anchors.
 *
 * **The middle anchors are the captain's decision of 5 September 2026.** There
 * were three bands until that day and the step from thirty minutes to the top
 * doubled the work handed out, which was the coarsest step in the product: a
 * gardener with an hour and a gardener with a whole afternoon were told the same
 * thing and handed the same ten jobs. The run decelerates on purpose. The first
 * step is the largest because a gardener at ten minutes has almost no week to
 * spend and the one at thirty has a real one; the last is the smallest because
 * ten a week is the most this product will hand anybody.
 *
 * **The last anchor is derived rather than chosen.** The five bands stated
 * their own minutes and the top one did not, so there was no figure at which
 * ten was known to be reached. The gradient of the last real segment is one job
 * per thirty minutes, which carried on from two hours reaches ten at 150, and
 * the curve is flat from there. That reproduces every one of the five bands
 * exactly, which is what makes the move to a free figure a migration rather
 * than a retune.
 *
 * **Every one of the five bands is a week a gardener really meets**, which is
 * measured rather than assumed:
 * `packages/task-engine/src/every-weekly-band-binds.test.ts` walks a real week
 * at each band's own figure and each releases exactly the number this curve
 * answers there, where the same bed with nobody asked releases far more. So
 * moving an anchor moves a gardener's week, and none of these is a figure that
 * binds on nothing.
 *
 * **The floor is one job and not none.** A gardener who asked for any time at
 * all and is handed nothing is the product going silent on somebody who is
 * using it, and the planner counts a week at a time, so one is the smallest
 * honest answer.
 *
 * Per profile and not per space. It is the gardener's time, a bed does not have
 * any, and somebody with three beds does not have three times as much.
 */
const WEEKLY_RELEASE_CAP_CURVE: Curve = {
  anchors: [
    { minutesAWeek: 10, figure: 2 },
    { minutesAWeek: 30, figure: 5 },
    { minutesAWeek: 60, figure: 7 },
    { minutesAWeek: 120, figure: 9 },
    { minutesAWeek: 150, figure: 10 },
  ],
  floor: 1,
};

/** The most jobs a week this product will hand anybody, whatever they ask for. */
export const MOST_JOBS_A_WEEK = ceilingOf(WEEKLY_RELEASE_CAP_CURVE).figure;

/** The fewest, which is what a gardener who asked for very little still gets. */
export const FEWEST_JOBS_A_WEEK = WEEKLY_RELEASE_CAP_CURVE.floor;

/**
 * How many tasks the gardener's own answer buys in a week.
 *
 * @param minutesAWeek - What their answer comes to, from `minutesAWeekOf`.
 * @returns A whole number of jobs a week, between the floor and the ceiling.
 */
export function weeklyReleaseCap(minutesAWeek: number): number {
  return alongTheCurve(WEEKLY_RELEASE_CAP_CURVE, minutesAWeek);
}

/** What the number dial may count to, in one unit. */
export interface AmountBounds {
  /** The smallest amount the dial offers. */
  readonly least: number;
  /** The largest. */
  readonly most: number;
  /** How far one press of the dial moves it. */
  readonly step: number;
}

/**
 * What the number dial offers, per unit.
 *
 * **An impossible answer is unreachable at the control rather than refused
 * after the fact**, which is why the bounds are here and not in a validator.
 *
 * Minutes run from five to fifty-five in fives. Fifty-five because sixty
 * minutes is an hour and the unit selector beside the dial is how a gardener
 * says that, so a dial that could reach sixty would offer one quantity two
 * names. Fives because somebody answering in minutes is stating a rough amount
 * rather than a stopwatch reading, and both bands this replaces that were
 * stated in minutes, ten and thirty, land on a five. Five at the bottom because
 * below it is not an amount of gardening anybody plans a week around.
 *
 * Hours run from one to twelve in ones. **Twelve is derived rather than
 * chosen**: the shortest period on offer is a day, so the ceiling is the most
 * of one day a gardener could be in the garden, which is half of it. A figure
 * above that would let the dial state more of a day than a day has left over,
 * and that is the absurd combination this bound exists to make unreachable.
 * These two are firstmate's own figures of 11 September 2026, because the
 * captain's instruction names the units and the periods and says nothing about
 * how far the dial runs.
 */
export const AMOUNT_BOUNDS_BY_UNIT: Readonly<Record<TimeUnit, AmountBounds>> = {
  minute: { least: 5, most: 55, step: 5 },
  hour: { least: 1, most: 12, step: 1 },
};

/**
 * The amount held inside the bounds of its own unit, snapped to the dial's step.
 *
 * @param amount - Any figure, including one the dial could not have produced.
 * @param unit - Which dial it has to sit on.
 * @returns The nearest amount that dial can really state.
 */
function nearestAmount(amount: number, unit: TimeUnit): number {
  const bounds = AMOUNT_BOUNDS_BY_UNIT[unit];
  const stepped = Math.round(amount / bounds.step) * bounds.step;
  return Math.min(bounds.most, Math.max(bounds.least, stepped));
}

/**
 * The same investment with the dial moved.
 *
 * @param investment - What stands.
 * @param steps - How many presses, negative for fewer.
 * @returns The investment with its amount moved and held inside the bounds.
 */
export function withAmountStep(investment: TimeInvestment, steps: number): TimeInvestment {
  const bounds = AMOUNT_BOUNDS_BY_UNIT[investment.unit];
  return {
    ...investment,
    amount: nearestAmount(investment.amount + steps * bounds.step, investment.unit),
  };
}

/**
 * The same investment stated in another unit.
 *
 * **It snaps to the nearest amount the new dial can express rather than
 * refusing**, because the two dials cannot say all of the same quantities: two
 * hours is 120 minutes and the minute dial stops at 55, so it lands on 55, and
 * thirty minutes is half an hour and the hour dial has no halves, so it lands
 * on one. That is the honest ceiling of what each dial can say, and the view
 * states the figure the gardener has ended up with immediately underneath, so
 * nothing is changed behind their back.
 *
 * @param investment - What stands.
 * @param unit - The unit to state it in.
 * @returns The investment in that unit, at the nearest amount the dial holds.
 */
export function withUnit(investment: TimeInvestment, unit: TimeUnit): TimeInvestment {
  if (unit === investment.unit) return investment;
  return {
    ...investment,
    amount: nearestAmount(minutesOf(investment) / MINUTES_IN_ONE[unit], unit),
    unit,
  };
}

/**
 * The free figure each band a gardener has already answered comes to.
 *
 * This is the migration, and it is a table rather than a derivation because
 * `hour_plus` states no figure at all: it was open at the top, so there is no
 * reading of its own label to convert. Three hours a week is what it becomes,
 * which is the first whole hour past the 150 minutes the release cap saturates
 * at, so a gardener who answered it keeps the ten jobs a week they had.
 *
 * **Every one of the five reproduces that band's own two downstream numbers
 * exactly**, which is the whole claim the migration rests on: the release cap
 * at these figures is 2 : 5 : 7 : 9 : 10 and the crop shortlist's own length is
 * 2 : 4 : 6 : 7 : 8, which is what the two band-keyed tables held.
 *
 * **Every one of the five also sits on a dial the gardener can then move**,
 * which is the other half of it: ten and thirty are multiples of the minute
 * dial's step and inside its bounds, and one, two and three hours are inside
 * the hour dial's. So a migrated gardener opens the view on their own answer
 * rather than on a figure the controls cannot state.
 *
 * It earns its keep in two places rather than one, because onboarding still
 * asks the question as a band: see `apps/app/src/onboarding/space.ts`.
 */
export const TIME_INVESTMENT_BY_WEEKLY_BAND: Readonly<Record<WeeklyTimeBudget, TimeInvestment>> = {
  ten_minutes: { amount: 10, unit: 'minute', period: 'week' },
  thirty_minutes: { amount: 30, unit: 'minute', period: 'week' },
  one_hour: { amount: 1, unit: 'hour', period: 'week' },
  two_hours: { amount: 2, unit: 'hour', period: 'week' },
  hour_plus: { amount: 3, unit: 'hour', period: 'week' },
};

/**
 * Where an unanswered question lands.
 *
 * The lowest band's own figure, read off the catalogue's order rather than
 * typed again: `data/enums/weekly_time_budget.yaml` is ordered low to high
 * "because an unanswered question falls to the lowest band", and this is the
 * one reading of that order on this road.
 */
export const TIME_INVESTMENT_UNTIL_ASKED: TimeInvestment =
  TIME_INVESTMENT_BY_WEEKLY_BAND[WEEKLY_TIME_BUDGET_VALUES[0]];

/**
 * The table above read through the one answer that is not a band.
 *
 * Null is nobody having been asked, and there is no investment for that: it is
 * what the season simulator and the seeded season run on, and it leaves the
 * per-day and per-space caps to do the work on their own. Every caller that
 * holds a band at all holds a nullable one, because every one of them reads a
 * flag or a stored season that may say nothing, so lifting the table over null
 * once here is what keeps that ternary out of each of them.
 *
 * @param band - The band they picked, or null where nobody was asked.
 * @returns What they said they would give, or null.
 */
export function timeInvestmentForBand(band: WeeklyTimeBudget | null): TimeInvestment | null {
  return band === null ? null : TIME_INVESTMENT_BY_WEEKLY_BAND[band];
}

/**
 * Whether two investments are the same three parts.
 *
 * Part for part rather than by what they come to, because thirty minutes a week
 * and one hour every two weeks are the same quantity and are not the same
 * answer: the gardener said one of them, and a control marking the other would
 * be restating their answer back to them in words they did not choose.
 *
 * The band lookup below is one reader and the account store is the other: an
 * investment is three parts rather than a label, so the store cannot ask whether
 * what stands is what the account holds with `===` the way it could of a band.
 *
 * @param one - An investment.
 * @param other - Another.
 * @returns True where every part matches.
 */
export function sameInvestment(one: TimeInvestment, other: TimeInvestment): boolean {
  return one.amount === other.amount && one.unit === other.unit && one.period === other.period;
}

/**
 * Which band an investment is exactly, or null where it is none of them.
 *
 * The inverse of the table above, and it is a lookup rather than a reading of
 * the figure for the reason the table is one: three hours a week is `hour_plus`
 * because that row says so, and nothing about 180 minutes says it.
 *
 * **Null is an ordinary answer here and not a failure.** A gardener who has
 * moved the dial off a preset holds a figure no band names, which is the whole
 * point of the view, so the one surface that asks this is setting up's own band
 * sheet: it marks the row the standing answer sits on and falls to the lowest
 * where the answer sits on none of them, which is the fall-through that
 * question has always had.
 *
 * @param investment - What stands, or null where nobody has been asked.
 * @returns The band it is exactly, or null.
 */
export function bandOfInvestment(investment: TimeInvestment | null): WeeklyTimeBudget | null {
  if (investment === null) return null;
  const said = investment;
  return (
    WEEKLY_TIME_BUDGET_VALUES.find((band) =>
      sameInvestment(TIME_INVESTMENT_BY_WEEKLY_BAND[band], said),
    ) ?? null
  );
}

/**
 * What a band a gardener picked comes to, as the figure the planner reads.
 *
 * The table above and `minutesAWeekOf` composed once rather than at each
 * caller, because `--time-budget` is still a band on both simulators and the
 * engine behind them reasons in minutes a week. Five words a person can type is
 * what a command line wants, and the committed figures this repository quotes
 * are quoted from arms that name one, so the flag stays a band and the crossing
 * is made here.
 *
 * It is deliberately not the crossing a season being described makes: a stored
 * season and a garden being written both carry the gardener's own three parts,
 * so they read `timeInvestmentForBand` and let the pass cross to a figure on
 * its own way in.
 *
 * Null in and null out, for the reason above it.
 *
 * @param band - The band they picked, or null where nobody was asked.
 * @returns Minutes a week, or null.
 */
export function minutesAWeekForBand(band: WeeklyTimeBudget | null): number | null {
  const investment = timeInvestmentForBand(band);
  return investment === null ? null : minutesAWeekOf(investment);
}
