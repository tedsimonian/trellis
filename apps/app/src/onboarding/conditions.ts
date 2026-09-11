import type { CropRecord } from '@trellis/crop-schema/pure';
import { canHoldAFinalPosition, differenceInDays, lastDayHasPassed } from '@trellis/domain';
import type {
  ClimateCell,
  Container,
  ContainerKind,
  Exposure,
  GrowingMedium,
} from '@trellis/domain';
import {
  dateOfFirstAutumnFrost,
  daysFromSowingToHarvest,
  lastSowingThatMatures,
  sowingOutlookFor,
  type SowingOutlook,
} from '@trellis/task-engine';

import {
  barelyTooShallowLine,
  neverReachesTheGroundLine,
  noSowingLeftLine,
  noSowingToStandBehindLine,
  notEnoughSunLine,
  notIndoorsLine,
  runsPastSeasonLine,
  sownOutdoorsOnlyLine,
  tooLateThisYearLine,
  tooShallowForItLine,
  underCoverWindowShutLine,
  wrongContainerLine,
  wrongFillLine,
} from './copy';
import { depthSuffices } from './depth';

/**
 * The one comparison between a crop and a garden, condition by condition.
 *
 * **The captain's playtest of 11 September 2026 is what this answers.** Their
 * words were that the sentence on a catalogue card "are incorrect most of the
 * time and do not make sense", and what they asked for instead is a fixed list:
 * "have a list of conditions and show a checkmark, and a x mark based on which
 * conditions your garden and environment meet with the plant. So at a glance the
 * user knows what is missing and what works. This way every plant has a
 * deterministc set of coniditons and values we can compare our garden with to
 * get the correct status and grouping." The comparison they name is a pricing
 * table: every plan lists the same rows, and what differs is which are ticked.
 *
 * **The prose was not wrong by accident, it was wrong by shape.** What drew
 * those cards was a ladder: the first refusal that matched won, every check
 * below it was never made, and the sentence the gardener read was therefore one
 * true fact chosen out of an unknown number of them. A bed too shallow for a
 * carrot and eight hours short of the sun it wants said only that it was too
 * shallow, and a gardener who went and got a deeper bed met the sun refusal for
 * the first time. Nothing about that is fixable by rewording: a card that states
 * one of several facts is a card that cannot be read as a whole.
 *
 * So every condition is evaluated for every crop, every verdict is kept, and the
 * status, the grouping and the colour are all read off the same list of
 * verdicts. There is no second judgement anywhere: `struggleFor` in
 * `shortlist.ts` is the first unmet condition of this report rather than a walk
 * of its own, so the ladder the rest of the product still reads is a view of
 * this matrix and can never disagree with it.
 *
 * **The set is closed and the tables over it are total.** `GROWING_CONDITIONS`
 * is the declaration, the union is read off it, and every table here is a
 * `Record` over that union, which is `missing-answer.ts`'s own shape. A ninth
 * condition therefore fails to typecheck until somebody has said how it is
 * checked. A crop cannot invent one, because a condition is a question this
 * module asks rather than a field a record offers.
 *
 * **Every condition is grounded in a curated field and a garden fact, and
 * nothing here is invented.** The captain's own list named "climate, moisture,
 * sun, shade, wind, and many other conditions", and four of those are not in the
 * set: no crop record publishes a wind tolerance, none publishes a moisture the
 * garden could be compared against, `shade_level` is what stands around a bed
 * rather than a figure a crop states, and `sun_requirement` is already the band
 * `sun_hours_min` is the floor of, so a shade row would be a second reading of
 * the sun row. Each of those is a curation question rather than a comparison
 * this module could make honestly, and
 * `docs/design-requests/2026-09-11-a-catalogue-of-every-plant.md` carries them.
 */

/**
 * Every growing condition, in the order a card lists them.
 *
 * Place first and calendar last, which is the order the ladder already walked
 * and the order a gardener would notice: what a bed is cannot be argued with,
 * what is in it can be changed this afternoon, and what the date is changes by
 * itself. The order is load bearing in one place beyond the drawing, which is
 * that the first unmet condition is the one `struggleFor` reports.
 */
export const GROWING_CONDITIONS = [
  'season_length',
  'space_type',
  'starting_route',
  'container_kind',
  'rooting_depth',
  'growing_medium',
  'sunlight',
  'sowing_window',
] as const;

/** One condition a crop is compared against a garden on. */
export type GrowingCondition = (typeof GROWING_CONDITIONS)[number];

/**
 * How this garden answers one condition.
 *
 * Three marks rather than two, and the third is the one the product's own rules
 * already insist on everywhere else: a fact nobody has stated is not a fact that
 * is false. A container whose fill the gardener has never been asked about must
 * not be drawn as a container with the wrong fill in it. `not_said` is that
 * answer, it never moves the status, and exactly one condition can produce it;
 * see `growingMediumMet`.
 *
 * It is the same three states the have-or-need mark already publishes, which is
 * the comparison the captain drew themselves: a tick, a cross, and the row
 * nobody has answered yet. `READINESS_MARK_VALUES` is that list one tab over
 * and this is the list here, for the reason the two lists above are lists: the
 * shape and the ink a mark is drawn as are total tables over it, and a table is
 * only provably total where something can walk the set.
 */
export const CONDITION_MARKS = ['met', 'unmet', 'not_said'] as const;

/** One of those three. */
export type ConditionMark = (typeof CONDITION_MARKS)[number];

/**
 * The ways a crop cannot be grown in this space this year.
 *
 * Named as well as written, because three readers tell them apart rather than
 * only drawing them: `CAN_BE_OVERRULED` below decides whether the gardener may
 * press through one, `garden/already-growing.ts` decides which of them a plant
 * already in the ground has settled, and `onboarding/space.ts` decides which of
 * them mean the gardener is buying a plant rather than a packet of seed.
 */
export type StruggleKind =
  | 'runs_past_your_season'
  | 'too_late_this_year'
  | 'no_sowing_left'
  | 'no_sowing_to_stand_behind'
  | 'needs_to_be_outside'
  | 'sown_outdoors_only'
  | 'never_reaches_the_ground'
  | 'wrong_container'
  | 'not_deep_enough'
  | 'wrong_fill'
  | 'not_enough_sun';

/**
 * Why a crop cannot be grown in this space, in the forms a row needs.
 *
 * One sentence and not two. It used to carry a short label as well, on the
 * understanding that the label sat beside the crop's name and the sentence went
 * under it. Nothing ever drew it there: the row prefixed the label onto the
 * sentence instead, and three of the six sentences already opened with their own
 * constraint, so a gardener setting a garden up in August read "Too late this
 * year. Too late to start this year. It needs 70 days from sowing". The card
 * settles it, and it draws one caption under the crop's name: "Runs past your
 * season. It needs 100 days of warmth and you have 74 before the first frost."
 */
export interface Struggle {
  /** Which constraint it broke, for the readers that have to tell them apart. */
  readonly kind: StruggleKind;
  /** The constraint it breaks, with both numbers, in one sentence. */
  readonly reason: string;
}

/** One condition, answered for one crop in one garden. */
export interface ConditionVerdict {
  readonly condition: GrowingCondition;
  readonly mark: ConditionMark;
  /** How it is unmet, in the row's own words, or null on any other mark. */
  readonly struggle: Struggle | null;
}

/**
 * What this garden can do with a crop, read off the verdicts and nowhere else.
 *
 * The captain's own three: "different statuses and groupings for the plants
 * based on if they will struggle to grow, if it is impossible to grow, what has
 * a chance at succeeding". `cannot_grow_here` is the product saying it has no
 * plan it could build rather than the garden being hopeless, which is what makes
 * it the one status a press cannot go through; see `CAN_BE_OVERRULED`.
 */
export const CROP_STATUSES = ['fits_here', 'will_struggle', 'cannot_grow_here'] as const;

/**
 * One of those three.
 *
 * Read off the list rather than written twice, which is `missing-answer.ts`'s
 * own shape said about a status: the catalogue groups by status, filters by
 * status and colours by status, so a fourth one has to reach every one of those
 * three tables and a union nobody can enumerate reaches none of them.
 */
export type CropStatus = (typeof CROP_STATUSES)[number];

/** Every condition answered for one crop, and what the answers add up to. */
export interface ConditionReport {
  /** One verdict per condition, in `GROWING_CONDITIONS` order, always the whole set. */
  readonly verdicts: readonly ConditionVerdict[];
  /** What the verdicts add up to, which is the only thing a status is read from. */
  readonly status: CropStatus;
}

/** One container the comparison may put a crop in. */
export interface FactContainer {
  readonly kind: ContainerKind;
  /** Usable rooting depth, in centimetres, which is the unit the schema holds. */
  readonly depthCm: number;
  /**
   * What the gardener said is in it, or absent where nobody has said.
   *
   * Optional for the reason `containers.growing_medium` is optional on the
   * account: absent means the question was not asked, and setting up does not
   * ask it at all, so filling it in would be the product inventing the one
   * container field where a wrong assumption costs the crop. The comparison
   * reads that silence as silence; see `growingMediumMet`.
   *
   * Written `| undefined` beside the `?` because this workspace sets
   * `exactOptionalPropertyTypes`, so a caller holding an optional field of its
   * own hands it straight over rather than spreading it in conditionally.
   */
  readonly growingMedium?: GrowingMedium | undefined;
}

/**
 * The facts a comparison is made against: the space, its place and the day.
 *
 * Every one of them is something the gardener answered, something the climate
 * cell derived, or the date the question is being asked on. There is no purpose
 * here on purpose: purpose decides what is offered, never what is possible.
 */
export interface SpaceFacts {
  readonly exposure: Exposure;
  /**
   * What the plants will be growing in, which is every container the space has.
   *
   * A list rather than one kind and one depth, because a space that exists can
   * hold a raised bed and a windowsill tray at once and a crop that suits either
   * of them suits the space. Onboarding describes one container and hands over a
   * list of one, which is the same answer it always gave.
   */
  readonly containers: readonly FactContainer[];
  /** Hours of sun a day the space is reckoned to get. */
  readonly sunHours: number;
  /** The cell for the place, after the terrain guard. */
  readonly climate: ClimateCell;
  /**
   * The day the comparison is being made on.
   *
   * Injected, never read from a clock, for the reason the engine's own rules
   * take an instant: a narrowing that reads the clock cannot be replayed, and
   * this one narrows on the date. `apps/app/src/clock.ts` is where the app reads
   * it, once, for every surface.
   */
  readonly today: Date;
}

/** Everything one comparison is made from. */
export interface ConditionInput {
  readonly crop: CropRecord;
  readonly facts: SpaceFacts;
  /** Writes a length in centimetres in the gardener's own units. */
  readonly depthOf: (centimetres: number) => string;
  /** What the space's containers are called, in the gardener's words. */
  readonly containerName: string;
}

/** One comparison with the engine's own answer about sowing already taken. */
interface Asked extends ConditionInput {
  /** What the product can still do about starting this crop here today. */
  readonly outlook: SowingOutlook;
}

/** What one condition answered: met, unanswered, or unmet with its reason. */
type Answer = Struggle | 'met' | 'not_said';

/**
 * Whether the gardener may overrule this refusal, one answer per kind.
 *
 * The control exists so a gardener can overrule the app's judgement about their
 * own garden. Too shallow, wrong time of year, a pot of the wrong kind: every one
 * of those is the app's opinion about a place it has never seen, and the gardener
 * standing in front of the bed is entitled to a different one. The captain said
 * the same thing again on 11 September 2026: "If they decide to plant something
 * that is clearly impossible to grow, we provide the necessary information, but
 * it is ultimately there decision to go forward with it."
 *
 * **Two of the eleven are not opinions, and both are statements about the
 * product rather than about the garden.** `never_reaches_the_ground` is raised
 * where a crop has to be started under cover and no curated route from the tray
 * into the ground exists, and `no_sowing_to_stand_behind` is raised where the
 * crop's own sowing figures are curated low confidence. Neither leaves the
 * gardener anything to disagree with, and honouring either press builds a plan
 * that cannot exist: before 21 August 2026 a sweet pepper grown anyway in an open
 * bed drew two cards telling the gardener to buy seed and raised-bed mix, and
 * then said nothing at all for the remaining two hundred days, because no sowing
 * task could ever be generated for it. The second refusal is the same failure by
 * the other door, and `AGENTS.md` states the invariant it rests on: a field
 * marked low confidence blocks every task built from it.
 *
 * A `Record` over every kind rather than one comparison, so a twelfth struggle
 * cannot be added without somebody deciding which of the two it is.
 */
const CAN_BE_OVERRULED: Readonly<Record<StruggleKind, boolean>> = {
  // Nine judgements about this garden, every one of them the gardener's to
  // disagree with. Their bed may be deeper than the band they picked, their
  // autumn milder than the frost date, their windowsill brighter than the
  // hours they gave, and the bag of compost in the shed not the one they said.
  runs_past_your_season: true,
  too_late_this_year: true,
  no_sowing_left: true,
  needs_to_be_outside: true,
  sown_outdoors_only: true,
  wrong_container: true,
  not_deep_enough: true,
  wrong_fill: true,
  not_enough_sun: true,
  // The two statements about the product rather than about the garden.
  never_reaches_the_ground: false,
  no_sowing_to_stand_behind: false,
};

/**
 * How each condition is answered, one function per condition.
 *
 * A total record, so a condition declared above and never checked fails to
 * typecheck rather than answering `met` by falling through.
 */
const CHECK_BY_CONDITION: Readonly<Record<GrowingCondition, (asked: Asked) => Answer>> = {
  season_length: seasonLengthMet,
  space_type: spaceTypeMet,
  starting_route: startingRouteMet,
  container_kind: containerKindMet,
  rooting_depth: rootingDepthMet,
  growing_medium: growingMediumMet,
  sunlight: sunlightMet,
  sowing_window: sowingWindowMet,
};

/**
 * Every condition answered for one crop in one garden.
 *
 * @param input - The crop, the garden, and the two writers a reason needs.
 * @returns One verdict per condition and the status they add up to.
 */
export function conditionsFor(input: ConditionInput): ConditionReport {
  const { crop, facts } = input;
  const asked: Asked = {
    ...input,
    outlook: sowingOutlookFor(crop, facts.climate, facts.today, facts.exposure),
  };
  const verdicts = GROWING_CONDITIONS.map((condition) =>
    verdictOf(condition, CHECK_BY_CONDITION[condition](asked)),
  );
  return { verdicts, status: statusFrom(verdicts) };
}

/**
 * What the verdicts add up to, which is the one place a status is decided.
 *
 * The colour, the grouping and the words a card carries are all read off this
 * answer, so there is one judgement rather than one per surface.
 *
 * @param verdicts - Every condition, answered.
 * @returns What this garden can do with the crop.
 */
function statusFrom(verdicts: readonly ConditionVerdict[]): CropStatus {
  if (refusingIn(verdicts) !== null) return 'cannot_grow_here';
  return verdicts.some(isUnmet) ? 'will_struggle' : 'fits_here';
}

/**
 * The condition that refuses this crop outright, where one does.
 *
 * One rule with two readers, because the status and the press have to agree
 * about the same crop: `statusFrom` above answers `cannot_grow_here` where any
 * unmet condition cannot be overruled, so a reader taking `firstUnmet` instead
 * would hand the press a struggle the status was never about. A carrot in a
 * windowsill tray is that crop: it crosses the container first, which the
 * gardener may overrule, and the sowing window after it, which nobody can.
 *
 * @param verdicts - Every condition, answered.
 * @returns The first refusal a press cannot go through, or null where none of
 *          them is one.
 */
function refusingIn(verdicts: readonly ConditionVerdict[]): Struggle | null {
  const refusing = verdicts
    .filter(isUnmet)
    .find((verdict) => !CAN_BE_OVERRULED[verdict.struggle.kind]);
  return refusing?.struggle ?? null;
}

/**
 * That same condition, read off a whole report.
 *
 * This is what a catalogue card hands the press, rather than `firstUnmet`: the
 * card is coded by the status, so the struggle it offers has to be the one the
 * status was decided on.
 *
 * @param report - Every condition, answered.
 * @returns The refusing struggle, or null where the crop can be planted.
 */
export function refusingCondition(report: ConditionReport): Struggle | null {
  return refusingIn(report.verdicts);
}

/**
 * Whether the press has to be refused, whatever the plan's room says.
 *
 * Read off the struggle rather than off the status, because the two surfaces
 * that ask it hold a `GrowRequest` rather than a report: a card of the catalogue
 * reads its own off `refusingCondition` above, and a row of a headed list has
 * carried one since before the matrix existed.
 *
 * @param struggle - How the crop does not fit, or null on a crop that fits.
 * @returns True where the app has no route to plan and the press cannot stand.
 */
export function refusesGrowAnyway(struggle: Struggle | null): boolean {
  return struggle !== null && !CAN_BE_OVERRULED[struggle.kind];
}

/** An unmet verdict, narrowed so its struggle can be read without a guard. */
interface UnmetVerdict extends ConditionVerdict {
  readonly struggle: Struggle;
}

/**
 * Whether this verdict is a refusal carrying a reason.
 *
 * @param verdict - One answered condition.
 * @returns True where the condition is unmet.
 */
function isUnmet(verdict: ConditionVerdict): verdict is UnmetVerdict {
  return verdict.mark === 'unmet' && verdict.struggle !== null;
}

/**
 * The first condition this garden does not meet, which is what the ladder
 * reports.
 *
 * `GROWING_CONDITIONS` order is what "first" means, and it is the order the
 * ladder walked before the matrix existed, so every reader that still takes one
 * struggle reads exactly the struggle it always read.
 *
 * @param report - Every condition, answered.
 * @returns The first refusal, or null where nothing is unmet.
 */
export function firstUnmet(report: ConditionReport): Struggle | null {
  return report.verdicts.find(isUnmet)?.struggle ?? null;
}

/**
 * One answer in the shape a report carries.
 *
 * @param condition - Which condition was asked.
 * @param answer - What it answered.
 * @returns The verdict.
 */
function verdictOf(condition: GrowingCondition, answer: Answer): ConditionVerdict {
  if (answer === 'met') return { condition, mark: 'met', struggle: null };
  if (answer === 'not_said') return { condition, mark: 'not_said', struggle: null };
  return { condition, mark: 'unmet', struggle: answer };
}

/**
 * Whether the place has enough growing season for the crop to finish.
 *
 * Both figures are published: the record's own span from sowing to picking, and
 * the cell's season counted between its two median frost dates.
 *
 * @param asked - The crop and the garden.
 * @returns Met, or the refusal with both numbers in it.
 */
function seasonLengthMet(asked: Asked): Answer {
  const season = asked.facts.climate.growing_season_days;
  const needs = asked.crop.sowing.days_to_maturity.max;
  if (needs <= season) return 'met';
  return { kind: 'runs_past_your_season', reason: runsPastSeasonLine(needs, season) };
}

/**
 * Whether the crop produces anything worth having in a space of this kind.
 *
 * The question is only ever asked of a dwelling, because `indoor_viable` is a
 * claim about growing indoors and says nothing about a bed or a greenhouse.
 *
 * @param asked - The crop and the garden.
 * @returns Met, or the refusal.
 */
function spaceTypeMet(asked: Asked): Answer {
  if (asked.facts.exposure !== 'indoor') return 'met';
  if (asked.crop.suitability.indoor_viable !== 'no') return 'met';
  return { kind: 'needs_to_be_outside', reason: notIndoorsLine() };
}

/**
 * Whether this space could take any of the ways the crop is started.
 *
 * The engine's own answer rather than a reading of the record taken here, which
 * is the whole discipline of this seam: a second reading is how the catalogue and
 * the rules that release a sowing job came to disagree about the same crop three
 * times running.
 *
 * @param asked - The crop, the garden, and the engine's answer.
 * @returns Met, or the refusal.
 */
function startingRouteMet(asked: Asked): Answer {
  if (asked.outlook.kind === 'needs_outdoors') {
    return { kind: 'sown_outdoors_only', reason: sownOutdoorsOnlyLine() };
  }
  if (asked.outlook.kind === 'never_reaches_the_ground') {
    return { kind: 'never_reaches_the_ground', reason: neverReachesTheGroundLine() };
  }
  return 'met';
}

/**
 * Whether anything in the space is a kind of container the crop is grown in.
 *
 * @param asked - The crop and the garden.
 * @returns Met, or the refusal naming what the gardener calls their containers.
 */
function containerKindMet(asked: Asked): Answer {
  if (asked.facts.containers.some((container) => kindSuits(asked.crop, container))) return 'met';
  return { kind: 'wrong_container', reason: wrongContainerLine(asked.containerName) };
}

/**
 * Whether the space gives the crop room to root.
 *
 * **Depth and kind are two conditions here where the ladder made them one**,
 * which is the change a matrix is for: a gardener whose grow bags are both too
 * shallow for a carrot and the wrong kind for one reads two crosses and knows a
 * deeper bag would still not do it, where the ladder could only ever say the
 * first thing it found.
 *
 * **Measured over the containers the crop's own record names, and over every
 * container the space has where it names none of them**, which is what keeps
 * both readings true statements about a real container rather than two halves of
 * one. A crop stands in one container, so a space holding a deep bed the crop is
 * never grown in and a shallow tray it is has room in neither; measuring the
 * deepest thing in the space regardless would tick this row off the bed and let
 * such a crop through as fitting.
 *
 * The comparison is `depthSuffices` and not a second reading of the two numbers.
 * A bed of exactly the wanted depth has never been refused here, and one short of
 * it by less than the rounding both figures carry is not refused either; that
 * module says why.
 *
 * @param asked - The crop, the garden and the writer a length needs.
 * @returns Met where nothing is wanted or something is deep enough, or the refusal.
 */
function rootingDepthMet(asked: Asked): Answer {
  const wanted = asked.crop.suitability.container_depth_min_cm;
  if (wanted === undefined) return 'met';
  const deepest = deepestFor(asked.crop, asked.facts.containers);
  if (deepest === null || depthSuffices(wanted, deepest)) return 'met';
  const needs = asked.depthOf(wanted);
  const has = asked.depthOf(deepest);
  return { kind: 'not_deep_enough', reason: tooShallowLine(needs, has) };
}

/**
 * The deepest container this crop could be measured against.
 *
 * @param crop - The curated record.
 * @param containers - Every container the space has.
 * @returns The depth in centimetres, or null where the space holds nothing.
 */
function deepestFor(crop: CropRecord, containers: readonly FactContainer[]): number | null {
  const named = containers.filter((container) => kindSuits(crop, container));
  const measured = named.length > 0 ? named : containers;
  if (measured.length === 0) return null;
  return Math.max(...measured.map((container) => container.depthCm));
}

/**
 * Whether anything the gardener has filled a container with is a fill the crop
 * grows in.
 *
 * The record's `medium.media` is an allow-list exactly as `container_kinds` is,
 * and `containers.growing_medium` is the gardener's own answer about one
 * container. Nothing in the product had ever compared the two, and the crop
 * schema is emphatic about what that costs: "A container gardener who fills a pot
 * with garden soil loses the crop to compaction, and until this group existed
 * nothing in the product could say so."
 *
 * **A container nobody has been asked about answers nothing**, which is the whole
 * of why the mark has three states. Setting up does not ask what is in the bed,
 * so every garden it writes leaves this row unanswered, and reading that as a
 * wrong fill would put a cross on every crop in the catalogue.
 *
 * @param asked - The crop and the garden.
 * @returns Met, unanswered, or the refusal.
 */
function growingMediumMet(asked: Asked): Answer {
  const stated = asked.facts.containers
    .map((container) => container.growingMedium)
    .filter((medium): medium is GrowingMedium => medium !== undefined);
  if (stated.length === 0) return 'not_said';
  const grown = asked.crop.medium.media;
  if (stated.some((medium) => grown.includes(medium))) return 'met';
  return { kind: 'wrong_fill', reason: wrongFillLine(asked.containerName) };
}

/**
 * Whether the space gets the hours of direct sun the crop wants.
 *
 * @param asked - The crop and the garden.
 * @returns Met, or the refusal with both figures in it.
 */
function sunlightMet(asked: Asked): Answer {
  const needs = asked.crop.suitability.sun_hours_min;
  if (needs <= asked.facts.sunHours) return 'met';
  return { kind: 'not_enough_sun', reason: notEnoughSunLine(needs, asked.facts.sunHours) };
}

/**
 * Whether a sowing of this crop is still open to this garden this year.
 *
 * Last of the conditions and deliberately so. Every one above it is a fact about
 * the place and stays true tomorrow; this one is a fact about today.
 *
 * **A crop the product has no sowing for at all crosses this row rather than
 * leaving it blank**, which is the one place this parts from the narrowing that
 * came before it. `silenced` is the engine saying the crop's own sowing figures
 * are curated low confidence, so there is no window to name and no job any rule
 * could ever release: the shortlist answered that by dropping the crop from every
 * list it drew, and a catalogue that lists every plant there is cannot. So the
 * row carries a cross, the reason says what the product lacks rather than
 * inventing a fact about the garden, and `CAN_BE_OVERRULED` refuses the press.
 *
 * @param asked - The crop, the garden, and the engine's answer.
 * @returns Met, or the refusal.
 */
function sowingWindowMet(asked: Asked): Answer {
  if (asked.outlook.kind === 'silenced') {
    return { kind: 'no_sowing_to_stand_behind', reason: noSowingToStandBehindLine() };
  }
  const shut = sowingIsShutFor(asked);
  if (shut !== null) return shut;
  if (aSowingIsStillAhead(asked.outlook)) return 'met';
  return tooLateFor(asked) ?? 'met';
}

/**
 * Whether the outlook still names a sowing this crop has ahead of it here.
 *
 * **The countback below may not contradict the outlook, and until 22 August 2026
 * one crop could make it.** `tooLateFor` asks whether the crop still reaches
 * picking before the frost, which is the right question for every late sowing
 * meant to be picked in the year it goes in and the wrong one for a sowing that
 * goes in around the frost on purpose and is picked the following year. Sweet pea
 * in Minneapolis runs that countback down on 16 June and is offered an autumn
 * sowing until 23 September, so it would have carried a cross saying "too late to
 * start this year" while the sowing rule was releasing it a job.
 *
 * `closes` rather than the variant alone, because a record that states no sowing
 * whatsoever is also `available` and has no date on it; the calendar has nothing
 * to say about that crop and this is not the line that decides so.
 *
 * @param outlook - What the product can still do about starting this crop here.
 * @returns True where a dated sowing has not passed yet.
 */
function aSowingIsStillAhead(outlook: SowingOutlook): boolean {
  return outlook.kind === 'available' && outlook.closes !== null;
}

/**
 * A crop every way of starting has run out for, and how long ago it did.
 *
 * **Which of the two sentences the calendar writes is the record's answer, and
 * the date under it is the engine's.** `late_sowing_habit` is the record saying
 * outright that no consulted source publishes a later sowing for this crop, so
 * "no second sowing" is only ever the record's own claim repeated back; the
 * countback below is what speaks for every other crop.
 *
 * **A space that can hold no final position gets a third sentence, and it is the
 * only one true there.** Under cover is the whole of what such a space can be
 * offered, so a record's own claim about a late sowing is a claim about a window
 * that space could never take, and the countback measures a season that was never
 * the constraint.
 *
 * @param asked - The crop, the garden, and the engine's answer.
 * @returns The refusal, or null where a sowing is still open to this crop.
 */
function sowingIsShutFor(asked: Asked): Struggle | null {
  if (asked.outlook.kind !== 'shut') return null;
  const shutDaysAgo = Math.max(0, differenceInDays(asked.outlook.on, asked.facts.today));
  if (!canHoldAFinalPosition(asked.facts.exposure)) {
    return { kind: 'no_sowing_left', reason: underCoverWindowShutLine(shutDaysAgo) };
  }
  if (asked.crop.sowing.late_sowing_habit !== 'none') return null;
  return { kind: 'no_sowing_left', reason: noSowingLeftLine(shutDaysAgo) };
}

/**
 * A crop the year has run down past, counted off its own span and the frost.
 *
 * Asked only once the outlook has agreed there is nothing ahead, because this
 * countback measures one thing and the outlook measures the year.
 *
 * @param asked - The crop and the garden.
 * @returns The refusal, or null where there is still time.
 */
function tooLateFor(asked: Asked): Struggle | null {
  const { crop, facts } = asked;
  const year = facts.today.getUTCFullYear();
  const last = lastSowingThatMatures(crop, facts.climate, year);
  const needs = daysFromSowingToHarvest(crop);
  // The last sowing that still matures is a whole day, so it is over only once
  // that day is. `lastDayHasPassed` is the one definition of when a day named as
  // a deadline has gone, and reading the midnight that starts it instead is what
  // put this whole comparison a day ahead of the plan.
  if (last === null || needs === null || !lastDayHasPassed(last, facts.today)) return null;
  const frost = dateOfFirstAutumnFrost(facts.climate, year, crop.suitability.frost_tolerance);
  return {
    kind: 'too_late_this_year',
    reason: tooLateThisYearLine(needs, Math.max(0, differenceInDays(facts.today, frost))),
  };
}

/**
 * The depth refusal, in whichever of its two shapes the figures allow.
 *
 * Both figures where they are written differently, and the requirement alone
 * where they are not. `barelyTooShallowLine` says why the second shape exists;
 * this is the one place that chooses between them, so the sentence cannot come
 * apart from the comparison that produced it.
 *
 * @param needs - The crop's minimum, in the gardener's units.
 * @param has - The deepest container, in the same units.
 * @returns The row's reason.
 */
function tooShallowLine(needs: string, has: string): string {
  return needs === has ? barelyTooShallowLine(needs) : tooShallowForItLine(needs, has);
}

/** Whether the crop's record names this kind of container at all. */
function kindSuits(crop: CropRecord, container: FactContainer): boolean {
  return crop.suitability.container_kinds.includes(container.kind);
}

/**
 * Whether this container could hold this crop, on both curated gates at once.
 *
 * Exported because the flow that adds a plant to a space that already exists
 * chooses which container to put it in, and the flow that moves a plant offers
 * the containers it could stand in; both choose from the containers this rule
 * allows. Asking a second function would be a second answer to a question the
 * matrix has already given, and the two would come to disagree about a bed the
 * gardener can see.
 *
 * @param crop - The curated record.
 * @param container - One container of the space.
 * @returns True where the crop could stand in it.
 */
/**
 * One container the gardener has, as the comparison reads it.
 *
 * One mapping rather than three. It was written out at each of the three places
 * a stored container meets this comparison, which is adding a plant to a bed,
 * moving one between containers and naming what is already growing in one, so
 * the day the comparison learned to read a container's fill was a day three
 * copies had to learn it and two of them would have been missed.
 *
 * **The fill travels and the absence of one travels with it.** A container
 * nobody has been asked about carries no medium at all, which `growingMediumMet`
 * reads as silence rather than as the wrong fill; see `FactContainer`.
 *
 * @param container - The container as the garden holds it.
 * @returns The three facts a condition is answered from.
 */
export function factContainer(container: Container): FactContainer {
  return {
    kind: container.kind,
    depthCm: container.depth_cm,
    growingMedium: container.growing_medium,
  };
}

export function containerSuitsCrop(crop: CropRecord, container: FactContainer): boolean {
  return (
    kindSuits(crop, container) &&
    depthSuffices(crop.suitability.container_depth_min_cm, container.depthCm)
  );
}
