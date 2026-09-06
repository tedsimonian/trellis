import {
  defaultUnitPreferences,
  type ClimateCell,
  type ContainerKind,
  type Exposure,
  type GreenhouseStructure,
  type Location,
  type ShadeLevel,
  type SpacePurpose,
  type UnitPreferences,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import type { StartingRoute } from '@trellis/task-engine';

import { ACCOUNT_DEFAULT_TIME_BUDGET } from '../you/time-budget';

/**
 * Everything the gardener has said so far, in one record.
 *
 * One reducer for the whole flow, which is `scenario-onboarding.html`'s own
 * React Native note: "the answers in one reducer, so back always works and
 * nothing is written to the server until the last step". Every field is null
 * until it is answered, and null is genuinely "not said" rather than a default
 * standing in for one. Step 5 in particular has no default and no skip,
 * because a shortlist assembled without it "would be the agent guessing at the
 * one thing it was told never to guess at".
 */

/** Where the gardener is, and what that place's climate turned out to be. */
export interface FoundPlace {
  /** The place, in the shape `garden_spaces.location` holds. */
  readonly location: Location;
  /** The cell derived for the rounded coordinate, before the terrain guard. */
  readonly climate: ClimateCell;
}

/** What is beside the space, which is question four. */
export const BESIDE_ANSWERS = ['open', 'one_side', 'two_or_more', 'not_sure'] as const;
export type BesideAnswer = (typeof BESIDE_ANSWERS)[number];

/** What is above it, which is question five. */
export const ABOVE_ANSWERS = ['open_sky', 'tree', 'roof', 'one_end'] as const;
export type AboveAnswer = (typeof ABOVE_ANSWERS)[number];

/**
 * The two answers to whether the container already holds its fill.
 *
 * A vocabulary of its own rather than a boolean, because it is stored as the
 * identity the answer was offered under, which is what every other closed
 * question in step 3 stores and what the marked answer is compared against. It
 * becomes `containers.already_filled` in `space.ts`, which is where it stops
 * being a press and starts being a fact about a bed.
 */
export const ALREADY_FILLED_ANSWERS = ['yes', 'no'] as const;
export type AlreadyFilledAnswer = (typeof ALREADY_FILLED_ANSWERS)[number];

/**
 * Which of the two answers means the container already holds its fill.
 *
 * Named rather than compared against a bare `'yes'`, because two surfaces turn
 * that press into `containers.already_filled` and a literal typed twice is a
 * literal one of them can get wrong.
 */
export const IT_IS_ALREADY_FILLED: AlreadyFilledAnswer = 'yes';

/**
 * The two answers to whether anything is already growing in the container.
 *
 * The second half of question six, which `garden-containers.html` draws as two
 * screens and of which only the first was built until now. The same shape as the
 * answer above and for the same reason: it is stored as the identity it was
 * offered under, which is what the marked answer is compared against when the
 * question is reopened.
 *
 * Unlike that one it is not a column anywhere. Nothing about a container records
 * whether plants stand in it, because the plantings themselves are that record;
 * the answer decides whether the plant list is opened and stops mattering the
 * moment it has been.
 */
export const ALREADY_GROWING_ANSWERS = ['yes', 'no'] as const;
export type AlreadyGrowingAnswer = (typeof ALREADY_GROWING_ANSWERS)[number];

/**
 * Which of the two answers opens the plant list.
 *
 * Named rather than compared against a bare `'yes'`, for the reason
 * `IT_IS_ALREADY_FILLED` is named: two flows read this press and a literal typed
 * twice is a literal one of them can get wrong.
 */
export const SOMETHING_IS_ALREADY_GROWING: AlreadyGrowingAnswer = 'yes';

/**
 * How one picked crop is started, and whether the gardener was given a say.
 *
 * The answer half of the route question. `route.ts` is the judgement that makes
 * one and every rule about it; this is only the shape, and it lives here so that
 * `flow.ts` can count the screens step 7 has without reaching a crop record, a
 * climate cell or the clock.
 */
export interface StartingAnswer {
  /** Which crop, by the slug the pick is held under. */
  readonly slug: string;
  /**
   * The route it will be started by.
   *
   * The product's own recommendation until the gardener moves it, which is why
   * a screen draws it as the answer that stands: `FacingScreen` lands with south
   * already marked for the same reason, because a screen naming one answer in
   * words and marking none is one screen stating two answers.
   */
  readonly route: StartingRoute;
  /**
   * Whether more than one route could be planned, which is what makes this a
   * question rather than a statement.
   */
  readonly asked: boolean;
}

/**
 * Which way it faces, which is step four. `not_sure` is a first-class answer.
 *
 * In compass order, which is the order the card draws the four bearings in and
 * therefore the order `BEARING_PLACES` is written in and the compass draws them.
 */
export const ASPECT_ANSWERS = ['north', 'east', 'south', 'west', 'not_sure'] as const;
export type AspectAnswer = (typeof ASPECT_ANSWERS)[number];

/** Everything the flow has been told. */
export interface OnboardingAnswers {
  readonly place: FoundPlace | null;
  readonly exposure: Exposure | null;
  /**
   * What kind of greenhouse it is, asked at step 2 and only of a greenhouse.
   *
   * Null everywhere else, and the one profile field onboarding gathers. See
   * `copy.ts` for why it is asked there rather than as a fifth question.
   */
  readonly greenhouseStructure: GreenhouseStructure | null;
  readonly containerKind: ContainerKind | null;
  /** How many of them, which is the container's own `quantity`. */
  readonly count: number | null;
  /** The identity of the band picked for each dimension. See `bands.ts`. */
  readonly lengthBandId: string | null;
  readonly widthBandId: string | null;
  readonly depthBandId: string | null;
  /**
   * Whether the container already holds its fill, which is question six.
   *
   * Null where nobody has answered, which is what a container written before the
   * question existed carries: the engine reads that as nobody having said and
   * raises the filling job exactly as it already did.
   */
  readonly alreadyFilled: AlreadyFilledAnswer | null;
  /**
   * Whether anything is already growing in the container, which is question six
   * asked a second time.
   *
   * Null where nobody has answered. It is never written to the account, unlike
   * every other answer on this record: what it buys is the list behind it, and
   * what that list produces are the plantings in `growing` below.
   */
  readonly alreadyGrowing: AlreadyGrowingAnswer | null;
  /**
   * The crops the gardener said are already in the container, in the order they
   * named them.
   *
   * Beside `picks` rather than folded into it, because the two mean opposite
   * things: a pick is a crop to sow and one of these is a crop that is up. They
   * are written as two different plantings, `planned` and `active`, and only a
   * pick is asked how it would be started, since a plant already growing has
   * been. See `garden/already-growing.ts`.
   */
  readonly growing: readonly string[];
  /**
   * How much sun the bed gets, which is question three.
   *
   * The gardener's own observation, and the one thing on this record the
   * generator reads about the light. Null until it is answered, and the vague
   * band is an answer rather than a null: somebody who has not watched the bed
   * presses `not_sure` and is planned for, which is not the same thing as
   * nobody having pressed anything.
   */
  readonly sunHours: SunHoursAnswer | null;
  readonly beside: BesideAnswer | null;
  readonly above: AboveAnswer | null;
  readonly aspect: AspectAnswer | null;
  readonly purpose: SpacePurpose | null;
  /**
   * What the gardener calls this space, or null where nobody asked.
   *
   * The last of the six questions a second space is asked, and one of the two
   * free text fields in the whole product. Null through the first flow, which
   * never asks: `garden-plot.html` says the name is "its own step this time,
   * rather than folded into the confirmation", so setting up a first garden
   * takes the phrase the gardener already confirmed and adding a second space
   * asks. `space.ts` is where the two meet.
   */
  readonly name: string | null;
  readonly timeBudget: WeeklyTimeBudget | null;
  /** The slugs the gardener ticked on the shortlist. Nothing is pre-ticked. */
  readonly picks: readonly string[];
  /**
   * How each of those crops is started, and which of them the gardener is asked
   * about.
   *
   * Written where a crop is ticked rather than where it is asked, because the
   * recommendation is a judgement about a day and the day a crop was picked is
   * the honest one to make it on. `route.ts` owns the whole of it; this record
   * carries what it decided, so `flow.ts` can count the screens step 7 has
   * without reaching a crop record, a climate cell or the clock.
   *
   * Empty is a garden nobody has ticked anything for, and also a crop the
   * product can recommend no route for at all: both leave `sourceForPick` on the
   * reading it made before the question existed.
   */
  readonly routes: readonly StartingAnswer[];
}

/** Nothing said yet, which is where every run of the flow starts. */
export const NO_ANSWERS: OnboardingAnswers = {
  place: null,
  exposure: null,
  greenhouseStructure: null,
  containerKind: null,
  count: null,
  lengthBandId: null,
  widthBandId: null,
  depthBandId: null,
  alreadyFilled: null,
  alreadyGrowing: null,
  sunHours: null,
  beside: null,
  above: null,
  aspect: null,
  purpose: null,
  name: null,
  timeBudget: null,
  picks: [],
  growing: [],
  routes: [],
};

/**
 * The band step 6 opens on, and the band an unanswered step 6 records.
 *
 * `ACCOUNT_DEFAULT_TIME_BUDGET` under the name onboarding reads it by, rather
 * than a second reading of `WEEKLY_TIME_BUDGET_VALUES[0]`. The catalogue states
 * the order and its reason in one line, "ordered, low to high, because an
 * unanswered question falls to the lowest band", and there is exactly one
 * derivation from it in the app: two would be two places for the fall-through
 * to disagree about which band is the lowest.
 *
 * It is the shape `COUNT_OPENS_AT` in `questions.ts` already takes, and it is
 * there for the same reason: a question answered by a control that records
 * without moving the flow on has to open on a real answer, because pressing on
 * without touching it is itself an answer.
 */
export const TIME_BUDGET_OPENS_AT: WeeklyTimeBudget = ACCOUNT_DEFAULT_TIME_BUDGET;

/** The named answers, with their nulls taken off. */
export type Given<K extends keyof OnboardingAnswers> = {
  readonly [P in K]: NonNullable<OnboardingAnswers[P]>;
};

/**
 * The named answers, or null where any one of them has not been given.
 *
 * Several screens need three or four answers at once and can draw nothing
 * without all of them. Written out, that is a guard of four `=== null` arms per
 * screen, which is four ways to forget one. This is the same guard once, and it
 * narrows, so what comes back cannot still be null.
 *
 * `picks` is the one field this never helps with, because an empty list is a
 * real answer and not an absent one.
 *
 * @param answers - Everything said so far.
 * @param keys - Which of them the caller needs.
 * @returns Those answers with their nulls removed, or null.
 */
export function answered<K extends keyof OnboardingAnswers>(
  answers: OnboardingAnswers,
  keys: readonly K[],
): Given<K> | null {
  const given: Partial<Record<K, unknown>> = {};
  for (const key of keys) {
    const value = answers[key];
    if (value === null) return null;
    given[key] = value;
  }
  return given as Given<K>;
}

/**
 * The shade one answer implies, on the enumeration's own ladder.
 *
 * `data/enums/shade_level.yaml` is ordered, and each value carries what it
 * means: `none` is nothing blocking the sun through the day, `light` is dappled
 * or brief shade that does not change crop suitability, `partial` is a
 * meaningful part of the day, and `heavy` is most of it.
 *
 * `not_sure` is `none` because the four-questions card says so outright: "Not
 * sure is a real answer here and is treated as open. Sun is measured again by
 * what actually grows, so a wrong guess corrects itself within a season."
 */
const SHADE_BESIDE: Readonly<Record<BesideAnswer, ShadeLevel>> = {
  open: 'none',
  one_side: 'light',
  two_or_more: 'partial',
  not_sure: 'none',
};

/**
 * The shade the thing overhead implies, on the same ladder.
 *
 * A roof is the only answer that reaches `heavy`, because it is the only one
 * that removes the sky rather than filtering it. A tree is `partial` because a
 * canopy is dappled for part of the day and open for the rest, and one end of a
 * bed being covered is `light` for the bed as a whole.
 */
const SHADE_ABOVE: Readonly<Record<AboveAnswer, ShadeLevel>> = {
  open_sky: 'none',
  one_end: 'light',
  tree: 'partial',
  roof: 'heavy',
};

/** The ladder itself, low to high, so two answers can be compared. */
const SHADE_ORDER: readonly ShadeLevel[] = ['none', 'light', 'partial', 'heavy'];

/**
 * How shaded the space is, from what is beside it and what is over it.
 *
 * The heavier of the two rather than a sum, because the field states one
 * condition and a bed under a roof is shaded whatever stands next to it. The
 * enumeration is ordered, which is what makes "heavier" a fact about the
 * vocabulary rather than a judgement made here.
 *
 * Under cover there is nothing over it to ask about, so `above` is null and the
 * answer is whatever stands beside it. That is not a default standing in for an
 * observation: the roof of a greenhouse is the greenhouse, and `exposure`
 * already says so.
 *
 * @param beside - What is next to the space.
 * @param above - What is over it, or null where the question was not asked.
 * @returns The value `garden_spaces.shade_level` takes.
 */
export function shadeLevelFrom(beside: BesideAnswer, above: AboveAnswer | null): ShadeLevel {
  const fromBeside = SHADE_BESIDE[beside];
  if (above === null) return fromBeside;
  const fromAbove = SHADE_ABOVE[above];
  return SHADE_ORDER.indexOf(fromAbove) > SHADE_ORDER.indexOf(fromBeside) ? fromAbove : fromBeside;
}

/** One of the four bearings the compass offers, which is every one but `not_sure`. */
export type Bearing = Exclude<AspectAnswer, 'not_sure'>;

/**
 * Degrees clockwise from north for each bearing the compass offers.
 *
 * North is 0 rather than absent, and every reader of this table takes it with
 * `??` rather than `||` for that reason: a bearing of nought degrees is an
 * answer and a falsy one.
 */
const BEARING_DEGREES: Readonly<Record<Bearing, number>> = {
  north: 0,
  east: 90,
  south: 180,
  west: 270,
};

/**
 * Which bearing a stored `aspect_degrees` is, read back.
 *
 * The inverse of the table above rather than a second table, so the two can
 * never come to disagree about what 180 degrees is called. A reading the
 * compass could not have produced has no bearing here and gets null: the four
 * answers are the whole of what a gardener is ever offered, and naming a fifth
 * point would be the product inventing a word the design system never wrote.
 *
 * @param degrees - The bearing stored on the space, or undefined where the
 *        gardener said they were not sure.
 * @returns The bearing, or null where there is none to name.
 */
export function bearingFromDegrees(degrees: number | undefined): Bearing | null {
  for (const answer of ASPECT_ANSWERS) {
    if (answer !== 'not_sure' && BEARING_DEGREES[answer] === degrees) return answer;
  }
  return null;
}

/**
 * The bearing the space faces, or null where the gardener said they did not know.
 *
 * Null rather than a guess, and `aspect_degrees` is optional in the schema for
 * exactly this: "I am not sure" is a first-class answer and writing a bearing
 * for it would be the product inventing an observation.
 *
 * @param aspect - What the gardener picked on the compass.
 * @returns The bearing in degrees, or null.
 */
export function aspectDegreesFrom(aspect: AspectAnswer): number | null {
  return aspect === 'not_sure' ? null : BEARING_DEGREES[aspect];
}

/**
 * How many hours of sun a day the space is reckoned to get, where nobody has
 * watched it.
 *
 * Six, which is the one figure the design system states for this question and
 * it states it twice: `scenario-onboarding.html` draws "I will assume six hours
 * of sun and correct it as things grow" against the south bearing, and its own
 * table says "I am not sure" "assumes six hours and corrects itself from how
 * things actually grow".
 *
 * **It is what the vague answer means and no longer what every space gets.**
 * The captain settled it on 25 August 2026: the gardener is asked how much sun
 * the bed gets and the product plans against their answer. Until then this
 * constant was written onto every space on every route and nothing anywhere
 * changed it, so the sentence the compass printed was a promise the product had
 * never kept. It stays because somebody who has not watched the bed for a day
 * still has to be planned for, and this is the figure they are planned against:
 * thirty-two of the thirty-five curated records ask for exactly six hours, so it
 * is the answer that leaves the catalogue open rather than a round number.
 *
 * It does not vary by bearing, and that is the enumeration's own division of
 * labour rather than an omission: `shade_level` is defined as "how much the
 * space is shaded by things the sun-hours estimate does not already capture",
 * so what is beside and above the bed carries the rest and this figure carries
 * the open-sky case.
 */
export const ASSUMED_SUN_HOURS = 6;

/**
 * The three figures the curated catalogue decides something at.
 *
 * Every crop record states `suitability.sun_hours_min`, and across the whole
 * catalogue those figures are exactly these three: four on lettuce and spinach,
 * six on thirty-two records and eight on celosia. They are the band boundaries
 * below, the ranges the inverse reads, and the figures the labels state, so the
 * words a gardener reads and the arithmetic behind them cannot drift apart.
 *
 * `sun-bands.test.ts` reads the catalogue and fails when a curated record adds a
 * decision point this table has no boundary for.
 */
export const SUN_BOUNDARY = {
  /** Lettuce and spinach, the two records that grow on less than half a day. */
  few: 4,
  /** Thirty-two of the thirty-five records, which is the catalogue's own middle. */
  most: 6,
  /** Celosia, the one record that asks for a whole day of it. */
  all: 8,
} as const;

/** How a band's two ends are joined into the middle the product plans with. */
const BAND_MIDPOINT_DIVISOR = 2;

/** The bottom of the bottom band, because a day cannot give less sun than none. */
const NO_SUN_AT_ALL = 0;

/**
 * How much sun the space gets, in bands, which is question three.
 *
 * The captain settled the shape on 25 August 2026: "if you ask them how much sun
 * do they get add multiple choice, where they can select 0 to a few hours or a
 * few hours to multiple hours or 8 hours plus... The user won't be able to be
 * specific, but they should be able to choose between some ranges."
 *
 * **The boundaries are the decision points the curated set actually has**, which
 * is the rule `DEPTH_BANDS` is built on rather than a shape invented here. The
 * captain's middle band is split at six because six is where the catalogue turns:
 * see `SUN_BOUNDARY`.
 *
 * **Nothing here goes through `formatMeasurement`.** An hour is an hour in both
 * unit systems, so a sun band is one table rather than two and carries no
 * `Measurement`, which is the same reading the sun row on a bed's own settings
 * already takes of the same figure through `hoursPhrase`.
 *
 * `not_sure` is last, where every other vocabulary in this flow puts it, and it
 * is a real answer rather than a skip: see `SUN_HOURS`.
 */
export const SUN_HOURS_ANSWERS = [
  'under_4h',
  '4h_to_6h',
  '6h_to_8h',
  'over_8h',
  'not_sure',
] as const;

/** One of `SUN_HOURS_ANSWERS`. */
export type SunHoursAnswer = (typeof SUN_HOURS_ANSWERS)[number];

/** The middle of a band, which is the figure a band with two ends plans with. */
function middleOf(low: number, high: number): number {
  return (low + high) / BAND_MIDPOINT_DIVISOR;
}

/**
 * The figure each band plans with.
 *
 * A band with two ends is taken at its middle, which is `figureOf`'s own rule
 * for the sizes and its own reason: the band is what the gardener can answer
 * honestly and the figure is what the agent computes with. Each one is derived
 * from the boundaries above rather than transcribed, so a boundary that moves
 * moves the figure with it.
 *
 * **The bottom band has a middle because a day cannot give less sun than none.**
 * `Less than 4 hours` is nought to four whether or not the label spells the
 * nought out, so it is closed at both ends like the two above it. Reading it as
 * open at the bottom and taking its boundary, which is what `figureOf` does with
 * an open end, would plan a bed that gets an hour of sun as though it got four.
 *
 * `8 hours or more` is genuinely open at the top and takes its own boundary,
 * which understates. That is the safe direction here: overstating the sun offers
 * a crop that will fail in the ground, and understating it moves the crop onto
 * the list that struggles, where `Grow it anyway` is on every row.
 *
 * `not_sure` takes `ASSUMED_SUN_HOURS`, which is what every space in this
 * product was planned against before the question existed. So the gardener who
 * has not watched the bed is planned for exactly as every gardener already was,
 * and thirty-four of the thirty-five curated crops are still on offer to them.
 */
const SUN_HOURS: Readonly<Record<SunHoursAnswer, number>> = {
  under_4h: middleOf(NO_SUN_AT_ALL, SUN_BOUNDARY.few),
  '4h_to_6h': middleOf(SUN_BOUNDARY.few, SUN_BOUNDARY.most),
  '6h_to_8h': middleOf(SUN_BOUNDARY.most, SUN_BOUNDARY.all),
  over_8h: SUN_BOUNDARY.all,
  not_sure: ASSUMED_SUN_HOURS,
};

/**
 * The figure a band plans with.
 *
 * @param answer - The band the gardener pressed.
 * @returns The hours, which is what `garden_spaces.sun_hours_estimate` holds.
 */
export function sunHoursFrom(answer: SunHoursAnswer): number {
  return SUN_HOURS[answer];
}

/** The bands with two ends, low to high, which is what the inverse walks. */
const SUN_BAND_CEILINGS: readonly (readonly [SunHoursAnswer, number])[] = [
  ['under_4h', SUN_BOUNDARY.few],
  ['4h_to_6h', SUN_BOUNDARY.most],
  ['6h_to_8h', SUN_BOUNDARY.all],
];

/**
 * Which band a stored figure was answered as.
 *
 * The inverse of the table above, and the reason a space's own settings screen
 * can mark the answer that stands: the row has to mark what the gardener
 * pressed, and what they pressed is a band rather than a figure.
 *
 * A figure this product wrote is one of the five above, so the exact match is
 * what answers every space the app can produce, and it is asked first for the
 * one figure two bands could otherwise claim: six is the vague answer's own
 * figure and it is also inside `6h_to_8h`, so a garden written before this
 * question existed reads back as the vague answer it really was rather than as
 * an observation nobody made.
 *
 * Anything else is read against the bands' own ranges, which is what a fixture
 * or a hand-written row can produce.
 *
 * @param hours - The figure the space carries.
 * @returns The band that holds it.
 */
export function sunHoursAnswerFor(hours: number): SunHoursAnswer {
  const exact = SUN_HOURS_ANSWERS.find((answer) => SUN_HOURS[answer] === hours);
  if (exact !== undefined) return exact;
  const held = SUN_BAND_CEILINGS.find(([, ceiling]) => hours < ceiling);
  return held?.[0] ?? 'over_8h';
}

/**
 * Which length system these answers are stated in, or null before there is a place.
 *
 * The same rule the account itself starts on, read from the place the gardener
 * gave rather than from a setting, because onboarding runs before there is a
 * settings screen to change one on.
 *
 * @param answers - Everything said so far.
 * @returns The system, or null.
 */
export function systemOf(answers: OnboardingAnswers): UnitPreferences['length'] | null {
  const country = answers.place?.location.country;
  return country === undefined ? null : defaultUnitPreferences(country).length;
}

/**
 * The answers after a patch, forgetting a size the new place cannot read.
 *
 * A size is stored as its band's own id, and the two band tables share no id at
 * all: `1 m to 2 m` is not in the imperial table and `4 in to 8 in` is not in
 * the metric one. A gardener who answers step 3, goes back to step 1 and names
 * a town in a country on the other system therefore carries three answers their
 * own table cannot look up, and `bandById` hands back the shallowest band
 * rather than failing, so the product would quietly plan against a bed under
 * four inches deep and then tell them almost nothing grows in it.
 *
 * So the three are dropped and the questions are asked again. Losing three taps
 * is the price of not inventing an answer, which is the one thing this product
 * must never do. Nothing else is dropped, because nothing else is stated in a
 * unit: what the container is, how many, what is beside it and what is over it
 * are all true in either system.
 *
 * @param answers - Everything said so far.
 * @param patch - What the gardener just said.
 * @returns The answers, with the three sizes cleared where the system moved.
 */
export function answersAfter(
  answers: OnboardingAnswers,
  patch: Partial<OnboardingAnswers>,
): OnboardingAnswers {
  const merged = { ...answers, ...patch };
  const before = systemOf(answers);
  if (before === null || before === systemOf(merged)) return merged;
  return { ...merged, lengthBandId: null, widthBandId: null, depthBandId: null };
}

/**
 * Whichever crops are ticked, with this one added or taken out.
 *
 * Here rather than in either flow, because two acts tick a crop and a tick means
 * the same thing in both: setting a garden up, and putting one more plant in a
 * space that already exists.
 *
 * @param picks - What is ticked.
 * @param slug - The crop that was pressed.
 * @returns What is ticked afterwards.
 */
export function togglePick(picks: readonly string[], slug: string): readonly string[] {
  return picks.includes(slug) ? picks.filter((held) => held !== slug) : [...picks, slug];
}

/**
 * The same, with this one added whether or not it was already there.
 *
 * "Grow it anyway" is a decision and not a switch: it says yes once, and
 * pressing the same control on the same crop twice cannot quietly mean no.
 *
 * @param picks - What is ticked.
 * @param slug - The crop that was chosen anyway.
 * @returns What is ticked afterwards.
 */
export function withPick(picks: readonly string[], slug: string): readonly string[] {
  return picks.includes(slug) ? picks : [...picks, slug];
}
