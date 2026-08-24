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

/** What is beside the space, which is question three of the four. */
export const BESIDE_ANSWERS = ['open', 'one_side', 'two_or_more', 'not_sure'] as const;
export type BesideAnswer = (typeof BESIDE_ANSWERS)[number];

/** What is above it, which is question four. */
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

/** Which way it faces, which is step four. `not_sure` is a first-class answer. */
export const ASPECT_ANSWERS = ['east', 'south', 'west', 'not_sure'] as const;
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
   * Whether the container already holds its fill, which is question three.
   *
   * Null where nobody has answered, which is what a container written before the
   * question existed carries: the engine reads that as nobody having said and
   * raises the filling job exactly as it already did.
   */
  readonly alreadyFilled: AlreadyFilledAnswer | null;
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
  beside: null,
  above: null,
  aspect: null,
  purpose: null,
  name: null,
  timeBudget: null,
  picks: [],
};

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

/** One of the three bearings the compass offers, which is every one but `not_sure`. */
export type Bearing = Exclude<AspectAnswer, 'not_sure'>;

/** Degrees clockwise from north for each bearing the compass offers. */
const BEARING_DEGREES: Readonly<Record<Bearing, number>> = {
  east: 90,
  south: 180,
  west: 270,
};

/**
 * Which bearing a stored `aspect_degrees` is, read back.
 *
 * The inverse of the table above rather than a second table, so the two can
 * never come to disagree about what 180 degrees is called. A reading the
 * compass could not have produced has no bearing here and gets null: the three
 * answers are the whole of what a gardener is ever offered, and naming a fourth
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
 * How many hours of sun a day the space is reckoned to get.
 *
 * Six, which is the one figure the design system states for this question and
 * it states it twice: `scenario-onboarding.html` draws "I will assume six hours
 * of sun and correct it as things grow" against the south bearing, and its own
 * table says "I am not sure" "assumes six hours and corrects itself from how
 * things actually grow".
 *
 * It does not vary by bearing, and that is the enumeration's own division of
 * labour rather than an omission: `shade_level` is defined as "how much the
 * space is shaded by things the sun-hours estimate does not already capture",
 * so what is beside and above the bed carries the rest and this figure carries
 * the open-sky case. What corrects it is the same thing the card names, which
 * is how the plants actually grow.
 */
export const ASSUMED_SUN_HOURS = 6;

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
