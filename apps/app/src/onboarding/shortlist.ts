import type { CropRecord } from '@trellis/crop-schema/pure';
import { canHoldAFinalPosition, differenceInDays, lastDayHasPassed } from '@trellis/domain';
import type {
  ClimateCell,
  ContainerKind,
  CropCategory,
  Exposure,
  SpacePurpose,
  WeeklyTimeBudget,
} from '@trellis/domain';
import {
  dateOfFirstAutumnFrost,
  daysFromSowingToHarvest,
  lastSowingThatMatures,
  sowingOutlookFor,
  type SowingOutlook,
} from '@trellis/task-engine';

import { dayAndMonth, windowDateOf } from '../day/calendar';
import {
  DISTINGUISHING_CLAUSE,
  barelyTooShallowLine,
  crowdedOutLine,
  maturityClause,
  neverReachesTheGroundLine,
  noSowingLeftLine,
  notEnoughSunLine,
  notIndoorsLine,
  notSownUntilLine,
  notWhatThisBedIsForLine,
  plantListReason,
  runsPastSeasonLine,
  shortlistFullLine,
  shortlistReason,
  sownOutdoorsOnlyLine,
  tooLateThisYearLine,
  tooShallowForItLine,
  underCoverWindowShutLine,
  wrongContainerLine,
} from './copy';
import { depthSuffices } from './depth';

/**
 * Which crops onboarding puts in front of a gardener, and why each one is
 * where it is.
 *
 * **Purpose changes what, time changes how many.** The design system states
 * that in one line and it is the whole architecture of this module: purpose
 * decides which categories are eligible, the time budget decides how long the
 * list is, and neither ever crosses into the other. Keeping them apart is what
 * stops either from becoming a difficulty setting: a gardener with ten minutes
 * a week is not offered an easier plant, they are offered fewer jobs about the
 * same plant.
 *
 * `garden_spaces.purpose` has no other reader. Nothing in `packages/task-engine`
 * reads it or should, because every generator rule is gated on a crop record's
 * own curated fields and on the space's physical facts, none of which a stated
 * purpose can honestly change.
 *
 * Nothing here writes a sentence about a plant. Every reason comes out of
 * `copy.ts`, and every figure inside one is read off a curated record or off
 * the climate cell.
 *
 * **Written for forty crops rather than for however many are curated today.**
 * `scenario-plant-list.html` is drawn against forty and says outright that a
 * shortlist of four out of forty is the pattern this whole flow rests on. Three
 * things follow, and each is marked where it happens: a purpose that excludes a
 * category gets its own left-off reason rather than being told the week was
 * full, no distinguishing clause is used twice on one list, and both long lists
 * are ordered so a gardener can find one specific crop by eye.
 *
 * **A row says when the crop can next be sown, and the offer is not narrowed for
 * it.** The captain settled that on 20 August 2026, against finding 5 of the
 * fifth walkthrough: in Seville on 1 March the shortlist offered basil first and
 * said nothing about the fact that nothing would be sown until 14 August, and a
 * hundred and ten days later it never had been. Narrowing the list instead would
 * hide a crop somebody may legitimately want to plan for and would make the
 * shortlist quieter the later in the year a gardener joins. `sowingWindowFor`
 * reads those dates off the engine's own judgement, so the row and the held
 * reason on the Tasks screen cannot name two different days.
 *
 * **It says both ends of the window, and it says them on every row a crop can be
 * taken from.** Both ends as of 21 August 2026 and finding 3 of MVP walkthrough
 * 8: cantaloupe and watermelon have three days in a Minneapolis bed, and the
 * near end alone would have described a season they do not have. The same change
 * put the sentence on every row of the long list as well, and finding 2 of the
 * ninth walkthrough took it back off the fitting group the next day, because a
 * row there carried no tick and the shortlist offered neither melon, so the
 * product was naming a plan nothing could take up. The captain gave that group a
 * control of its own later the same day, which is what made the row takeable and
 * left half the argument standing on nothing, and settled the rest of it on
 * 24 August 2026: the sentence is back on every fitting row, in the shortlist's
 * own words off the shortlist's own judgement. `sowingWindowFor` is the one
 * source of it, so a crop offered on the shortlist and read again on the long
 * list cannot be given two different pairs of days.
 *
 * The alternative was never a different sentence but a stronger one, saying that
 * the window would probably not open, and it stays refused: it would need the
 * day a Minneapolis cell reaches the 18.3 C both melon records publish, which no
 * curated figure anywhere states, so it would be the product inventing the
 * number the whole catalogue discipline exists to prevent.
 *
 * **A left-off reason that states how much of a bed one plant takes is retired
 * rather than pending.** The area a plant occupies needs the gap between rows as
 * well as the gap along one, and `spacing_in_row_cm` is the only spacing a
 * curated record carries, so squaring it would be this module inventing an area
 * no source published. The captain settled it on 18 August 2026: nothing here is
 * waiting on a curated footprint, and no reason on either list states a figure
 * for what a bed has left. `garden/add-planting.ts` keeps the same rule where it
 * chooses which container a plant goes in.
 */

/**
 * What a crop of this category is grown for, which is what a purpose selects on.
 *
 * A total record rather than two lists, so a category added to
 * `data/enums/crop_category.yaml` fails to typecheck here until somebody says
 * which side of the question it falls on. A list would have dropped it silently
 * and the crop would have vanished from every shortlist without a reason.
 *
 * `soft_fruit` and `tree_fruit` count as eating, which is one word wider than
 * `data/enums/space_purpose.yaml` puts it: that entry says the shortlist "leans
 * on the edible categories, which are the four vegetable and legume values plus
 * `herb`". It was written when nothing fruiting was curated, it says "leans on"
 * rather than naming a boundary, and a gardener who says the bed is for
 * something to eat and is never shown a strawberry has been given a wrong
 * answer by a parenthetical. The two ornamental categories are the boundary.
 */
const GROWN_FOR: Readonly<Record<CropCategory, 'eating' | 'looking'>> = {
  vegetable_leaf: 'eating',
  vegetable_root: 'eating',
  vegetable_fruit: 'eating',
  legume: 'eating',
  herb: 'eating',
  soft_fruit: 'eating',
  tree_fruit: 'eating',
  flowering_annual: 'looking',
  ornamental: 'looking',
};

/**
 * Whether this purpose puts this crop on the table at all.
 *
 * `flowers` is deliberately not `ornamental` alone: the enumeration says so, in
 * as many words, because `crop_category.ornamental` is the narrower botanical
 * statement and excludes `flowering_annual`. `both` and `trying_it` exclude
 * nothing, the first because it is a real answer rather than the absence of
 * one, and the second because it "should favour what succeeds quickly over what
 * the space could carry", which is an ordering and not a narrowing.
 *
 * @param purpose - What the gardener said the bed is for.
 * @param crop - The curated record.
 * @returns True where the crop is eligible for a bed with this purpose.
 */
function eligibleFor(purpose: SpacePurpose, crop: CropRecord): boolean {
  if (purpose === 'both' || purpose === 'trying_it') return true;
  return GROWN_FOR[crop.crop_category] === (purpose === 'food' ? 'eating' : 'looking');
}

/**
 * How many crops the shortlist offers, per band.
 *
 * **Every figure here is placed by the curve
 * `WEEKLY_RELEASE_CAP_BY_TIME_BUDGET` is placed by, and that is the one basis a
 * band added to this table is derived from.** Both tables answer how much, and
 * both decelerate as the week gets longer, so one curve places both: the run is
 * 2 : 4 : 6 : 7 : 8 beside that table's 2 : 5 : 7 : 9 : 10.
 *
 * **The basis changed on 5 September 2026 and this is the whole of the reason.**
 * It was the bands' own stated minutes until then, which reads well at three
 * bands and does not survive five: on the minutes alone an hour carries eight
 * crops, so two hours would have to carry sixteen and the shortlist would stop
 * being a shortlist. Derive a sixth band's figure off the curve and never off
 * the minutes its label states, or this table ends up holding two bases with
 * nothing saying which one a given entry was reasoned from.
 *
 * The three anchors the curve is drawn through are unmoved by that change and
 * each has an argument of its own. Four at `thirty_minutes`, because that is the
 * number `scenario-onboarding.html` draws and that band is the one the design
 * system's own week is written against; `data/enums/weekly_time_budget.yaml`
 * says so in as many words. Two at the lowest, floored there because a shortlist
 * of one is not a choice and the whole pattern rests on the gardener having one.
 * Eight at the top, which is as long as this list has ever been.
 *
 * Six and seven between them are firstmate's own figures of 5 September 2026
 * rather than the captain's: the captain's decision of that day approves the
 * five bands and the weekly release caps behind them, and says nothing about
 * this table. They interpolate monotonically between the two anchors either
 * side, and the only reader is a slice, so no value here can produce a wrong
 * answer; a `Record` total over the vocabulary is what made some figure
 * compulsory.
 *
 * A stated volume and not a measurement, exactly as that table is. Nothing in
 * this repository carries how long a job takes.
 */
const SHORTLIST_SIZE_BY_TIME_BUDGET: Readonly<Record<WeeklyTimeBudget, number>> = {
  ten_minutes: 2,
  thirty_minutes: 4,
  one_hour: 6,
  two_hours: 7,
  hour_plus: 8,
};

/** One container the narrowing may put a crop in. */
export interface FactContainer {
  readonly kind: ContainerKind;
  /** Usable rooting depth, in centimetres, which is the unit the schema holds. */
  readonly depthCm: number;
}

/**
 * The facts a narrowing is made against: the space, its place and the day.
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
   * The day the shortlist is being asked on.
   *
   * Injected, never read from a clock, for the reason the engine's own rules
   * take an instant: a narrowing that reads the clock cannot be replayed, and
   * this one narrows on the date. `apps/app/src/clock.ts` is where the app reads
   * it, once, for every surface.
   */
  readonly today: Date;
}

/**
 * The ways a crop cannot be grown in this space this year.
 *
 * Named as well as written, because one of them is read rather than only drawn:
 * a shortlist that offers nothing says a different sentence when the place is
 * wrong from the one it says when the year has simply run out.
 */
export type StruggleKind =
  | 'runs_past_your_season'
  | 'too_late_this_year'
  | 'no_sowing_left'
  | 'needs_to_be_outside'
  | 'sown_outdoors_only'
  | 'never_reaches_the_ground'
  | 'wrong_container'
  | 'not_deep_enough'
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
  /** Which constraint it broke, for the one reader that has to tell them apart. */
  readonly kind: StruggleKind;
  /** The constraint it breaks, with both numbers, in one sentence. */
  readonly reason: string;
}

/** One crop, in the place the narrowing rule put it. */
export interface ShortlistRow {
  readonly crop: CropRecord;
  /** Why it is where it is. Never a description of the plant. */
  readonly reason: string;
  /** How it does not fit, on a row that does not. */
  readonly struggle: Struggle | null;
}

/**
 * What step 7 and the screen behind it are both drawn from.
 *
 * The plant list groups by what the gardener ticked rather than by what was
 * offered, which is what the card's own arithmetic says: two ticked, thirty-one
 * fitting and seven struggling comes to forty, so the two offered crops that
 * were not ticked are in the middle group. That grouping is the screen's to do,
 * because only the screen knows what is ticked, so `fits` carries every crop
 * that grows here and `offered` is the subset the shortlist put in front of
 * them.
 */
export interface Shortlist {
  /** The crops offered, in the order they are drawn. Never longer than the band allows. */
  readonly offered: readonly ShortlistRow[];
  /**
   * Why the shortlist offered nothing, or null where it offered something.
   *
   * Two different facts and they need two different sentences. `nothing_curated`
   * is the honest failure the plant-list card names: no curated record suits this
   * place, and padding the list would be the failure the whole product exists to
   * avoid. `nothing_left_to_sow` is the year having run out, which is the state
   * the captain accepted on 13 August 2026 as the cost of a shortlist that only
   * offers what can still be sown.
   */
  readonly offeredNothingBecause: 'nothing_curated' | 'nothing_left_to_sow' | null;
  /**
   * Every crop that will grow in this place, including the offered ones, with
   * the reason each carries on the long list.
   *
   * Every crop the product can speak about, rather than every curated crop:
   * `speakableIn` drops a crop it could build no sowing job for today, and such
   * a crop is on none of these three lists. See that function for why it gets
   * no refusal sentence instead.
   */
  readonly fits: readonly ShortlistRow[];
  /** Every one of those that does not fit, with the way it does not. */
  readonly struggles: readonly ShortlistRow[];
  /** How long the band allows the list to be, which the left-off reason states. */
  readonly size: number;
}

/**
 * Whether this crop can be grown in this space at all, and how it cannot.
 *
 * Checked in the order a gardener would notice, which is also the order from
 * hardest to softest: a season that is too short cannot be argued with, a
 * container can be swapped, and a sun estimate corrects itself as things grow.
 *
 * **The exposure is asked twice and both answers sit at the hard end.** A crop
 * that will not live indoors is one refusal, and a crop whose record states no
 * way of starting it that this space could take is another; neither can be
 * argued with and neither changes tomorrow, so both stand above the container.
 * The second is `sowingOutlookFor`'s answer rather than a reading of the record
 * taken here, which is the whole discipline of this seam: a second reading is
 * how the shortlist and the rules that release a sowing job came to disagree
 * about the same crop three times running.
 *
 * @param crop - The curated record.
 * @param facts - What the gardener said about the space.
 * @param depthOf - Writes a length in centimetres in the gardener's own units.
 * @param containerName - What the space's container is called, in the gardener's words.
 * @returns The struggle, or null where the crop fits.
 */
export function struggleFor(
  crop: CropRecord,
  facts: SpaceFacts,
  depthOf: (centimetres: number) => string,
  containerName: string,
): Struggle | null {
  const { suitability } = crop;
  const season = facts.climate.growing_season_days;
  if (crop.sowing.days_to_maturity.max > season) {
    return {
      kind: 'runs_past_your_season',
      reason: runsPastSeasonLine(crop.sowing.days_to_maturity.max, season),
    };
  }
  if (facts.exposure === 'indoor' && suitability.indoor_viable === 'no') {
    return { kind: 'needs_to_be_outside', reason: notIndoorsLine() };
  }
  const outlook = outlookFor(crop, facts);
  if (outlook.kind === 'needs_outdoors') {
    return { kind: 'sown_outdoors_only', reason: sownOutdoorsOnlyLine() };
  }
  if (outlook.kind === 'never_reaches_the_ground') {
    return { kind: 'never_reaches_the_ground', reason: neverReachesTheGroundLine() };
  }
  const container = containerStruggleFor(crop, facts, depthOf, containerName);
  if (container !== null) return container;
  if (suitability.sun_hours_min > facts.sunHours) {
    return {
      kind: 'not_enough_sun',
      reason: notEnoughSunLine(suitability.sun_hours_min, facts.sunHours),
    };
  }
  return outOfYearFor(crop, outlook, facts);
}

/**
 * What the product can still do about starting this crop in this space today.
 *
 * One line, and the only place this module asks the question. `speakableIn` and
 * `struggleFor` both need the answer and neither may derive it, so both come
 * here and here alone reads the four things the engine's own judgement takes.
 *
 * @param crop - The curated record.
 * @param facts - The space, its cell, its exposure and the day being asked about.
 * @returns Whether a sowing is open, silent, out of year, or out of this space.
 */
function outlookFor(crop: CropRecord, facts: SpaceFacts): SowingOutlook {
  return sowingOutlookFor(crop, facts.climate, facts.today, facts.exposure);
}

/**
 * The shortlist row's sentence about when this crop is sown here, or null where
 * a sowing is open today.
 *
 * **One source, asked of every row a crop can be chosen on.** The shortlist is
 * one, the ticked group of the plant list is another, because that group is the
 * shortlist's own row carried across word for word, and since 24 August 2026 the
 * fitting group of the plant list is the third. All three reach this function
 * rather than each working the dates out, which is what makes the sentence
 * identical wherever one crop appears twice; `plantListReason` carries the
 * captain's argument for the third of them.
 *
 * **The engine's own dates, never a second reading of them.** `sowingOutlookFor`
 * gives both: the day the next sowing opens and the last day one is taken here
 * at all this year. They are `SowWindow`'s own, which is what `sowDirectHold`
 * and `sowingIsOverReason` write into the held reasons. From 22 August 2026 the
 * Garden tab states the same two days about a crop already chosen, off the held
 * reason itself, and `held/spoken.ts` is where both surfaces take the words
 * from. Working either one out here from the record's own offset would be the
 * second answer this whole seam exists to prevent.
 *
 * **Nothing is said where a sowing is open today**, which the fifth walkthrough
 * settled and this change leaves alone: the product is not holding the seed
 * back, so there is nothing for it to explain, and a sentence on every row would
 * be noise on the screen where the gardener chooses. Where a day is named at
 * all, both are, because a crop with three days in the year has its whole story
 * in the second one. `notSownUntilLine` says why in full.
 *
 * A crop the calendar has run past has neither, and no row this writes for is
 * ever such a crop: `struggleFor` reads the same outlook one step earlier and
 * puts a crop whose every window has shut on the struggling list with the
 * calendar's own sentence, which names the day it shut and keeps its control.
 * So the fitting group can never carry a date that has gone.
 *
 * @param crop - The curated record.
 * @param facts - The space, its cell, its exposure and the day being asked about.
 * @returns The row's sowing sentence, or null where the crop can be sown today.
 */
function sowingWindowFor(crop: CropRecord, facts: SpaceFacts): string | null {
  const outlook = outlookFor(crop, facts);
  if (outlook.kind !== 'available') return null;
  if (outlook.opens === null || outlook.closes === null) return null;
  return notSownUntilLine(
    dayAndMonth(windowDateOf(outlook.opens)),
    dayAndMonth(windowDateOf(outlook.closes)),
  );
}

/** Whether the crop's record names this kind of container at all. */
function kindSuits(crop: CropRecord, container: FactContainer): boolean {
  return crop.suitability.container_kinds.includes(container.kind);
}

/**
 * Whether this container could hold this crop, on both curated gates at once.
 *
 * Exported because the flow that adds a plant to a space that already exists
 * chooses which container to put it in, and it chooses from the containers this
 * rule allows. Asking a second function would be a second answer to a question
 * the shortlist has already given, and the two would come to disagree about a
 * bed the gardener can see.
 *
 * @param crop - The curated record.
 * @param container - One container of the space.
 * @returns True where the crop could stand in it.
 */
export function containerSuitsCrop(crop: CropRecord, container: FactContainer): boolean {
  return (
    kindSuits(crop, container) &&
    depthSuffices(crop.suitability.container_depth_min_cm, container.depthCm)
  );
}

/**
 * Whether anything in this space could hold this crop, and how it could not.
 *
 * Two answers rather than one, and the order is the order a gardener would
 * notice: a container of the wrong kind is the wrong thing altogether, and a
 * container of the right kind that is too shallow is the right thing too small.
 * The depth reported is the deepest of the right kind, because that is the one
 * the gardener would have reached for.
 *
 * **The comparison is `depthSuffices` and not a second reading of the two
 * numbers.** A bed of exactly the wanted depth has never been refused here, and
 * one short of it by less than the rounding both figures carry is not refused
 * either; that module says why. What is left is a real shortfall, and
 * `tooShallowLine` states it in whichever shape the gardener's own units allow.
 *
 * @param crop - The curated record.
 * @param facts - The space and its containers.
 * @param depthOf - Writes a length in centimetres in the gardener's own units.
 * @param containerName - What the space's containers are called, in the gardener's words.
 * @returns The struggle, or null where something in the space would hold it.
 */
function containerStruggleFor(
  crop: CropRecord,
  facts: SpaceFacts,
  depthOf: (centimetres: number) => string,
  containerName: string,
): Struggle | null {
  const rightKind = facts.containers.filter((container) => kindSuits(crop, container));
  if (rightKind.length === 0) {
    return { kind: 'wrong_container', reason: wrongContainerLine(containerName) };
  }
  const minimumDepth = crop.suitability.container_depth_min_cm;
  if (minimumDepth === undefined) return null;
  const deepest = Math.max(...rightKind.map((container) => container.depthCm));
  if (depthSuffices(minimumDepth, deepest)) return null;
  return {
    kind: 'not_deep_enough',
    reason: tooShallowLine(depthOf(minimumDepth), depthOf(deepest)),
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
 * @param has - The deepest suitable container, in the same units.
 * @returns The row's reason.
 */
function tooShallowLine(needs: string, has: string): string {
  return needs === has ? barelyTooShallowLine(needs) : tooShallowForItLine(needs, has);
}

/**
 * Whether the year has run out for this crop, and by how much.
 *
 * Last of the checks and deliberately so. Every one above it is a fact about the
 * place and stays true tomorrow; this one is a fact about today. A crop in the
 * wrong container is in the wrong container in March as well, and telling a
 * gardener it is too late would be answering a question they did not ask.
 *
 * The captain settled it on 13 August 2026: the shortlist offers only what can
 * still be sown today. Before that a gardener who set a garden up in August was
 * offered crops whose season opened in April, under a sentence that said so, and
 * planting three of them produced a week with nothing in it.
 *
 * Both figures come from the same two places every other reason here does: the
 * record's own span from sowing to picking, and the frost the cell publishes at
 * the percentile this crop's own frost tolerance selects.
 *
 * @param crop - The curated record.
 * @param outlook - What the product can still do about starting this crop here.
 * @param facts - The space, its cell and the day being asked about.
 * @returns The struggle, or null where there is still time.
 */
function outOfYearFor(
  crop: CropRecord,
  outlook: SowingOutlook,
  facts: SpaceFacts,
): Struggle | null {
  const shut = sowingIsShutFor(crop, outlook, facts);
  if (shut !== null) return shut;
  if (aSowingIsStillAhead(outlook)) return null;
  return tooLateFor(crop, facts);
}

/**
 * Whether the outlook still names a sowing this crop has ahead of it here.
 *
 * **The countback below may not contradict the outlook, and until 22 August 2026
 * one crop could make it.** `tooLateFor` asks whether the crop still reaches
 * picking before the frost, which is the right question for every late sowing
 * meant to be picked in the year it goes in and the wrong one for a sowing that
 * goes in around the frost on purpose and is picked the following year. Sweet
 * pea in Minneapolis runs that countback down on 16 June and is offered an
 * autumn sowing until 23 September, so it would have sat on the struggle list
 * saying "too late to start this year" while the sowing rule was releasing it a
 * job. That disagreement between the shortlist and the engine is the one this
 * module's own doc says has already cost three faults.
 *
 * So the outlook is asked first and it is the authority. Nothing else changes:
 * on every other crop the last dated way ahead closes on the same day the
 * countback runs out, so the two already agreed and this only makes the order
 * explicit.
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
 * countback below is what speaks for every other crop. `sowingOutlookFor` is
 * where the date comes from, so the shortlist and the rules that release a
 * sowing job cannot disagree about the same crop on the same day.
 *
 * Deriving that date here instead is what left this screen offering kale on
 * every day of the Minneapolis year. Kale is only ever raised under cover, this
 * check read the outdoor sowing window alone, and a crop with no outdoor window
 * fell straight through it to the countback below, which measures a different
 * thing and answers months too late. Four other crops fell through the same
 * hole: aubergine, celosia, cherry tomato and sweet pepper.
 *
 * **A space that can hold no final position gets a third sentence, and it is the
 * only one true there.** Under cover is the whole of what such a space can be
 * offered, so a record's own claim about a late sowing is a claim about a window
 * that space could never take, and the countback below measures a season that
 * was never the constraint. Saying either would be the list explaining the wrong
 * refusal. It is also the one branch here that may not fall through: a bed whose
 * windows have all shut has always run its countback down too, and a windowsill
 * in June has not, so a crop reaching this with nothing left to say would go
 * back on the list of what fits with no sowing behind it.
 *
 * **A greenhouse left this branch on 20 August 2026.** A bed under glass is a
 * final position now, so a greenhouse is judged on both ways of starting and
 * "that is the only way to start it here" would be a sentence about a route it
 * has. `canHoldAFinalPosition` is the same line `waysHere` in the engine draws,
 * read here rather than restated.
 *
 * @param crop - The curated record.
 * @param outlook - What the product can still do about starting this crop here.
 * @param facts - The space, its cell and the day being asked about.
 * @returns The struggle, or null where a sowing is still open to this crop.
 */
function sowingIsShutFor(
  crop: CropRecord,
  outlook: SowingOutlook,
  facts: SpaceFacts,
): Struggle | null {
  if (outlook.kind !== 'shut') return null;
  const shutDaysAgo = Math.max(0, differenceInDays(outlook.on, facts.today));
  if (!canHoldAFinalPosition(facts.exposure)) {
    return { kind: 'no_sowing_left', reason: underCoverWindowShutLine(shutDaysAgo) };
  }
  if (crop.sowing.late_sowing_habit !== 'none') return null;
  return { kind: 'no_sowing_left', reason: noSowingLeftLine(shutDaysAgo) };
}

/**
 * A crop the year has run down past, counted off its own span and the frost.
 *
 * Asked only once the outlook has agreed there is nothing ahead, because this
 * countback measures one thing and the outlook measures the year. `outOfYearFor`
 * is where that order is kept.
 *
 * @param crop - The curated record.
 * @param facts - The space, its cell and the day being asked about.
 * @returns The struggle, or null where there is still time.
 */
function tooLateFor(crop: CropRecord, facts: SpaceFacts): Struggle | null {
  const year = facts.today.getUTCFullYear();
  const last = lastSowingThatMatures(crop, facts.climate, year);
  const needs = daysFromSowingToHarvest(crop);
  // The last sowing that still matures is a whole day, so it is over only once
  // that day is. `lastDayHasPassed` is the one definition of when a day named as
  // a deadline has gone, and reading the midnight that starts it instead is what
  // put this whole module a day ahead of the plan.
  if (last === null || needs === null || !lastDayHasPassed(last, facts.today)) return null;
  const frost = dateOfFirstAutumnFrost(facts.climate, year, crop.suitability.frost_tolerance);
  return {
    kind: 'too_late_this_year',
    reason: tooLateThisYearLine(needs, Math.max(0, differenceInDays(facts.today, frost))),
  };
}

/**
 * How the eligible crops are ordered before the band cuts the list.
 *
 * `trying_it` is the one purpose the enumeration gives an ordering to: it "says
 * the shortlist should favour what succeeds quickly over what the space could
 * carry", so the easiest crop comes first and the quickest breaks the tie. The
 * other three take the same two keys in the other order, so a bed somebody
 * means to eat out of leads with the fastest thing in it rather than with the
 * simplest.
 *
 * Both keys are curated fields, and the slug settles the rest, so the same
 * catalogue always produces the same shortlist. Nothing here scores a crop.
 *
 * @param purpose - What the gardener said the bed is for.
 * @returns A comparator over curated records.
 */
function orderFor(purpose: SpacePurpose): (a: CropRecord, b: CropRecord) => number {
  const byEase = (a: CropRecord, b: CropRecord): number => a.difficulty - b.difficulty;
  const bySpeed = (a: CropRecord, b: CropRecord): number =>
    a.sowing.days_to_maturity.max - b.sowing.days_to_maturity.max;
  const bySlug = (a: CropRecord, b: CropRecord): number => a.slug.localeCompare(b.slug);
  const keys = purpose === 'trying_it' ? [byEase, bySpeed, bySlug] : [bySpeed, byEase, bySlug];
  return (a, b) => {
    for (const key of keys) {
      const order = key(a, b);
      if (order !== 0) return order;
    }
    return 0;
  };
}

/**
 * How the two long lists are ordered, which is by the name a gardener reads.
 *
 * The plant-list card settles this: "Forty rows is a scroll, not a search
 * problem", and it is only a scroll rather than a search while the gardener who
 * came here to grow one specific thing can run their eye down the list and find
 * it. Carrying the shortlist's own speed order into a list of thirty-one would
 * leave them reading every row.
 *
 * @param a - One row.
 * @param b - The other.
 * @returns The comparison, by the crop's common name.
 */
function byName(a: ShortlistRow, b: ShortlistRow): number {
  return a.crop.common_name.localeCompare(b.crop.common_name);
}

/**
 * The one other thing worth saying about a crop, and what makes it true.
 *
 * Four clauses, each of them the design system's own words for the crop it
 * wrote them about, and each keyed on the curated field that made it true. They
 * are tried in this order, and each is used at most once on a list: on a
 * catalogue of forty a shortlist of eight can easily hold four hardy crops, and
 * a list that says "it will take a cold night without minding" four times is
 * not distinguishing anything. A crop that reaches the end with every clause
 * spoken for carries its maturity clause alone, which is still a reason and
 * still curated.
 */
const CLAUSE_RULES: readonly {
  readonly clause: string;
  readonly holds: (crop: CropRecord, longest: number, sunniest: number) => boolean;
}[] = [
  {
    clause: DISTINGUISHING_CLAUSE.hardy,
    holds: (crop) => crop.suitability.frost_tolerance === 'hardy',
  },
  {
    clause: DISTINGUISHING_CLAUSE.longest,
    holds: (crop, longest) => crop.sowing.days_to_maturity.max === longest,
  },
  {
    clause: DISTINGUISHING_CLAUSE.succession,
    holds: (crop) => crop.sowing.succession_habit === 'interval',
  },
  {
    clause: DISTINGUISHING_CLAUSE.sunniest,
    holds: (crop, _longest, sunniest) =>
      crop.suitability.sun_requirement === 'full_sun' &&
      crop.suitability.sun_hours_min === sunniest,
  },
];

/**
 * The maturity clause a crop carries wherever it appears.
 *
 * Exported for `garden/already-growing.ts`, which opens its own rows with the
 * same clause: a list of what is already in the bed states nothing about why a
 * crop is on it, because the product did not put it there, so the crop's own
 * figure is the whole of the row's caption.
 *
 * @param crop - The curated record.
 * @returns The clause, with no full stop on it.
 */
export function maturityOf(crop: CropRecord): string {
  return maturityClause(
    crop.sowing.days_to_maturity.min,
    crop.sowing.days_to_maturity.max,
    crop.sowing.days_to_maturity_basis === 'transplant',
  );
}

/** An offered crop and the one sentence both lists draw about it. */
interface ShortlistReason {
  readonly crop: CropRecord;
  /** The whole reason, which the shortlist row draws and the long list repeats. */
  readonly reason: string;
}

/**
 * The reason on every shortlist row, assigned so that no two rows say the same
 * thing.
 *
 * Two of the four clauses are comparative, so the whole offered set decides
 * them rather than the crop alone, and both extremes are found once rather than
 * per row. `longest` is withheld from a list of one, where being the longest
 * crop on it says nothing.
 *
 * The day the sowing opens is not one of the four and never competes with them:
 * it is a fact about the calendar rather than about what tells this crop apart
 * from the one under it, so every row that has one carries it.
 *
 * One wording rather than two, which is what it was until 21 August 2026 and is
 * again from 24 August. The plant list repeats an offered crop's row word for
 * word, so while the fitting group said nothing about the calendar this had to
 * build the same reason twice with one clause; now the two lists say the same
 * thing about an offered crop and there is one string to keep true.
 *
 * @param offered - Every crop the shortlist offers, in the order it draws them.
 * @param facts - The space, its cell and the day being asked about.
 * @returns One reason per crop, beside the crop it is about.
 */
function reasonsFor(offered: readonly CropRecord[], facts: SpaceFacts): readonly ShortlistReason[] {
  const longest = Math.max(...offered.map((crop) => crop.sowing.days_to_maturity.max));
  const sunniest = Math.max(...offered.map((crop) => crop.suitability.sun_hours_min));
  const spokenFor = new Set<string>();
  return offered.map((crop) => {
    const rule = CLAUSE_RULES.find(
      (candidate) =>
        !spokenFor.has(candidate.clause) &&
        (candidate.clause !== DISTINGUISHING_CLAUSE.longest || offered.length > 1) &&
        candidate.holds(crop, longest, sunniest),
    );
    if (rule !== undefined) spokenFor.add(rule.clause);
    return {
      crop,
      reason: shortlistReason(maturityOf(crop), rule?.clause ?? null, sowingWindowFor(crop, facts)),
    };
  });
}

/** What the narrowing rule needs to know. */
export interface ShortlistInput {
  /**
   * Every curated crop, in whatever order the catalogue holds them.
   *
   * The whole catalogue, and the narrowing is this module's. A caller that
   * filtered it first would be making the same judgement in a second place,
   * which is the shape of defect `speakableIn` exists to close.
   */
  readonly catalogue: readonly CropRecord[];
  readonly facts: SpaceFacts;
  /** What the gardener said the space is for, which decides what is eligible. */
  readonly purpose: SpacePurpose;
  /** How much time they said they have, which decides how many are offered. */
  readonly timeBudget: WeeklyTimeBudget;
  /** Writes a length in centimetres in the gardener's own units. */
  readonly depthOf: (centimetres: number) => string;
  /** What the space's container is called, in the gardener's words. */
  readonly containerName: string;
}

/**
 * The crops the product can say anything at all about sowing here today.
 *
 * Not a narrowing of the list so much as a narrowing of the catalogue, and it
 * runs before every other check for that reason. `struggleFor` answers how a
 * crop does not fit a place; this answers whether the product has a sowing to
 * offer for it at all, and where it has none there is no honest row to draw.
 * A crop that is neither offered, nor on the list of what fits, nor on the list
 * of what struggles is simply not put in front of the gardener, and
 * `plantingsFor` in `garden/add-planting.ts` already skips a slug on none of the
 * three lists.
 *
 * That silence is the same one `sowing.field_confidence` asks for everywhere
 * else. `AGENTS.md` states it as an invariant: a field marked low confidence
 * blocks every task built from it, and marking a figure low is a decision to
 * stay silent about it rather than a note in the margin. So the crop gets no
 * refusal sentence either, because every sentence the plant list can write
 * would be about the place or the year and this is about neither: it would say
 * "past its sowing window" of a crop whose window is open, or "too late to
 * start this year" of a crop the season is long enough for.
 *
 * The judgement itself is the task engine's, through `sowingOutlookFor`, which
 * dates the same windows the sowing rules are offered from and reads confidence
 * off the same lists they cite. Asking the crop record here instead is what let
 * this list offer seven of thirty-five curated crops that the validator would
 * then build no job from.
 *
 * **It answers about a crop in a space on a day**, which is why a crop can leave
 * the catalogue in May and be back in it in June, and why a greenhouse and the
 * bed beside it do not draw the same list. Sunflower is the case:
 * the product raises it under cover on figures nothing objects to and can never
 * date it a direct sowing, so it is real until the window under cover closes on
 * 19 April, silent while the only windows ahead of the gardener are the two the
 * record asked for silence about, and back on the list of what struggles once
 * those have passed too and the calendar has something true to say.
 *
 * @param catalogue - Every curated crop.
 * @param facts - The space, its cell and the day being asked about.
 * @returns The crops there is still something true to say about.
 */
function speakableIn(catalogue: readonly CropRecord[], facts: SpaceFacts): readonly CropRecord[] {
  return catalogue.filter((crop) => outlookFor(crop, facts).kind !== 'silenced');
}

/**
 * The depth every container is measured at while the depth question is set aside.
 *
 * Not a depth anybody has, and never stated to anybody: it is the one value that
 * makes `depthSuffices` answer yes to every curated record, which is what "before
 * its depth is looked at" means written down. Naming a large number instead would
 * be a figure the catalogue could one day grow past, and this cannot be.
 */
const DEPTH_NOT_YET_LOOKED_AT = Number.POSITIVE_INFINITY;

/**
 * Every crop this space would really be offered, before its depth is looked at.
 *
 * The read-back's depth verdict is measured against this and never against the
 * whole catalogue. Captain's decision, 24 August 2026: telling a gardener their
 * bed is shallow on the strength of a melon this space could never grow is a
 * false statement about their garden, and the catalogue has a cliff in it rather
 * than a spread. Two curated records ask for 61 cm and every other record asks
 * for 30.5 cm or less, so the comparison set does not shade the answer, it picks
 * one of two numbers.
 *
 * **Depth cannot narrow the set the depth verdict is measured against**, or the
 * deepest crop left in it always fits and the verdict can only ever say yes. So
 * every container is measured at `DEPTH_NOT_YET_LOOKED_AT` and every other count
 * is asked exactly as the shortlist asks it: the season where the gardener
 * lives, whether the space is under cover, whether the kind of container suits
 * the crop, whether there is a way of starting the crop that ends in this space,
 * and whether the year still has a sowing in it. Every one of those is known at
 * step 3, which is where the read-back is drawn.
 *
 * **It is `struggleFor` itself rather than a second reading of it.** A copy of
 * the ladder here is how the read-back and the shortlist two steps later would
 * come to disagree about the same bed, which is the fault this module's own doc
 * says has already cost three faults. The only thing that moves is the depth on
 * the way in.
 *
 * **The set moves with the day as well as with the space**, because a crop whose
 * sowing has run out for the year is not one the product would offer. In
 * Minneapolis both 61 cm records are gone by the first of June, since their
 * outdoor sowing runs from 3 May to 5 May and nothing follows it, so the same bed
 * described in March and in June is measured against two different crops. That is
 * the honest answer both times.
 *
 * Purpose is deliberately not asked. It is step 5 and the read-back is step 3, so
 * there is no answer to ask for, and a bed is deep enough or it is not whatever
 * the gardener later says it is for.
 *
 * @param catalogue - Every curated crop.
 * @param facts - The space, its cell, its exposure and the day being asked about.
 * @param depthOf - Writes a length in centimetres in the gardener's own units.
 * @param containerName - What the space's container is called, in the gardener's words.
 * @returns The crops on offer here today, in catalogue order.
 */
export function offeredBeforeDepth(
  catalogue: readonly CropRecord[],
  facts: SpaceFacts,
  depthOf: (centimetres: number) => string,
  containerName: string,
): readonly CropRecord[] {
  const beforeDepth: SpaceFacts = {
    ...facts,
    containers: facts.containers.map((container) => ({
      ...container,
      depthCm: DEPTH_NOT_YET_LOOKED_AT,
    })),
  };
  return speakableIn(catalogue, beforeDepth).filter(
    (crop) => struggleFor(crop, beforeDepth, depthOf, containerName) === null,
  );
}

/**
 * The shortlist, and the two groups behind the escape route.
 *
 * @param input - The catalogue, the space, the two answers and the two writers.
 * @returns Every curated crop, sorted into the groups the design system draws.
 */
export function shortlistFor(input: ShortlistInput): Shortlist {
  const { catalogue, facts, purpose, timeBudget, depthOf, containerName } = input;
  const size = SHORTLIST_SIZE_BY_TIME_BUDGET[timeBudget];

  const struggles: ShortlistRow[] = [];
  const fitting: CropRecord[] = [];
  for (const crop of speakableIn(catalogue, facts)) {
    const struggle = struggleFor(crop, facts, depthOf, containerName);
    if (struggle === null) fitting.push(crop);
    else struggles.push({ crop, reason: struggle.reason, struggle });
  }

  const wanted = fitting.filter((crop) => eligibleFor(purpose, crop)).sort(orderFor(purpose));
  const offeredCrops = wanted.slice(0, size);
  const reasons = reasonsFor(offeredCrops, facts);
  const offered = reasons.map((row) => ({ crop: row.crop, reason: row.reason, struggle: null }));

  const onTheShortlist = new Map(reasons.map((row) => [row.crop.slug, row.reason]));
  const fits = fitting
    .map((crop) => ({
      crop,
      reason:
        onTheShortlist.get(crop.slug) ?? leftOffReason(crop, offeredCrops, size, purpose, facts),
      struggle: null,
    }))
    .sort(byName);

  return {
    offered,
    fits,
    struggles: struggles.sort(byName),
    size,
    offeredNothingBecause: emptyBecause(offered, struggles),
  };
}

/**
 * The two struggles the calendar causes rather than the place.
 *
 * A crop the year has run down past, and a crop whose one sowing window shut.
 * Both mean the same thing to the empty state below, which is that the list is
 * short because of the date rather than because the catalogue is thin, and
 * neither of them reads the same in March.
 */
const OUT_OF_YEAR_KINDS: readonly StruggleKind[] = ['too_late_this_year', 'no_sowing_left'];

/** Whether this struggle is one the calendar caused. */
function isOutOfYear(struggle: Struggle | null): boolean {
  return struggle !== null && OUT_OF_YEAR_KINDS.includes(struggle.kind);
}

/**
 * Which of the two silences this is, or null where the list is not silent.
 *
 * A crop that ran out of year is a crop this place suits in every other way,
 * because the date is the last check `struggleFor` makes. So one of those is
 * enough to say the year is what emptied the list rather than the place.
 *
 * @param offered - What the shortlist offered.
 * @param struggles - Every crop that could not be offered, with the way it could not.
 * @returns The reason, or null.
 */
function emptyBecause(
  offered: readonly ShortlistRow[],
  struggles: readonly ShortlistRow[],
): Shortlist['offeredNothingBecause'] {
  if (offered.length > 0) return null;
  const outOfYear = struggles.some((row) => isOutOfYear(row.struggle));
  return outOfYear ? 'nothing_left_to_sow' : 'nothing_curated';
}

/**
 * Why a crop that suits this place is not on the shortlist.
 *
 * Three answers and they are three different facts. A crop of a kind the bed
 * was never for was excluded by the gardener's own answer to step 5. A crop of
 * a category the shortlist already covers was crowded out by whichever crop
 * took that place, and the card writes exactly that sentence for the spring
 * onion. A crop of a category nothing on the list shares simply ran off the end
 * of a list the gardener's own week set the length of.
 *
 * **And it says when the crop can be sown, off the shortlist's own judgement.**
 * The sentence was here for one day on 21 August 2026 and was taken back off by
 * finding 2 of the ninth walkthrough, because this row carried no tick and the
 * shortlist did not offer the crop, so a date on it was a plan with no way for
 * either party to take it up. Half of that stopped being true later the same
 * day, when the captain gave the fitting group a control; see `PlantCard` in
 * `screens/onboarding/crops.tsx`. The captain settled the other half on
 * 24 August 2026: a row that can be taken is a row a choice is made on, and a
 * gardener choosing off this list is owed the same two dates as one choosing off
 * the short one.
 *
 * The crop it matters most on is still the melon. Cantaloupe and watermelon are
 * `very_tender`, so their one outdoor sowing opens on the ninth-in-ten frost and
 * shuts three days later, and a gardener who takes one gets two acquisition
 * cards and nothing else all season. The row now says where those three days
 * are, which is the whole of what a gardener needed to judge the press.
 * `plantListReason` carries the wording and item 2 of
 * `docs/design-requests/2026-08-21-a-fitting-crop-a-gardener-can-take.md` records
 * the answer. What a crop whose window will probably not open should be told is
 * item 3 of the same document and is a different question; nothing here answers
 * it, because no curated figure states the day the soil warms.
 *
 * @param crop - The crop that was left off.
 * @param offered - What the shortlist offered instead.
 * @param size - How long the band allowed the list to be.
 * @param purpose - What the gardener said the bed is for.
 * @param facts - The space, its cell and the day being asked about.
 * @returns The row's reason, which the plant list draws.
 */
function leftOffReason(
  crop: CropRecord,
  offered: readonly CropRecord[],
  size: number,
  purpose: SpacePurpose,
  facts: SpaceFacts,
): string {
  const leftOff = leftOffClause(crop, offered, size, purpose);
  return plantListReason(maturityOf(crop), leftOff, sowingWindowFor(crop, facts));
}

/**
 * Which of the three left-off clauses this crop takes.
 *
 * Split out from the row above so that choosing the clause and writing the row
 * are one job each, which is what keeps either of them inside the branch ceiling
 * the gate holds this repository to.
 *
 * @param crop - The crop that was left off.
 * @param offered - What the shortlist offered instead.
 * @param size - How long the band allowed the list to be.
 * @param purpose - What the gardener said the bed is for.
 * @returns The clause, without the maturity sentence in front of it.
 */
function leftOffClause(
  crop: CropRecord,
  offered: readonly CropRecord[],
  size: number,
  purpose: SpacePurpose,
): string {
  if (purpose === 'food' || purpose === 'flowers') {
    if (!eligibleFor(purpose, crop)) return notWhatThisBedIsForLine(purpose);
  }
  const sameKind = offered.find((row) => row.crop_category === crop.crop_category);
  return sameKind === undefined
    ? shortlistFullLine(size)
    : crowdedOutLine(sameKind.common_name.toLowerCase());
}
