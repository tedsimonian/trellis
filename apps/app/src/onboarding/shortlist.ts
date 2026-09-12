import type { CropRecord } from '@trellis/crop-schema/pure';
import { alongTheCurve } from '@trellis/domain';
import type { CropCategory, Curve, SpacePurpose } from '@trellis/domain';
import { sowingOutlookFor, type SowingOutlook } from '@trellis/task-engine';

import { dayAndMonth, windowDateOf } from '../day/calendar';
import {
  conditionsFor,
  firstUnmet,
  type ConditionReport,
  type SpaceFacts,
  type Struggle,
  type StruggleKind,
} from './conditions';
import {
  DISTINGUISHING_CLAUSE,
  crowdedOutLine,
  maturityClause,
  notSownUntilLine,
  plantListReason,
  shortlistFullLine,
  shortlistReason,
} from './copy';

/**
 * Which crops onboarding puts in front of a gardener, and why each one is
 * where it is.
 *
 * **Purpose changes what, time changes how many.** The design system states
 * that in one line and it still holds: purpose decides which categories are
 * eligible, the time budget decides how long the list is, and neither ever
 * crosses into the other. Keeping them apart is what stops either from becoming
 * a difficulty setting: a gardener with ten minutes a week is not offered an
 * easier plant, they are offered fewer jobs about the same plant.
 *
 * **Setting up stopped asking what a bed is for on 5 September 2026 and passes
 * a literal `trying_it` instead.** That answer excludes no category and orders
 * the easiest crop first, so setting up's own shipped list does not move at all,
 * and the step in front of it is what makes the silence honest: the gardener
 * chooses off the whole catalogue before the product suggests anything, so a
 * bed somebody means to fill with flowers is one press from every flower there
 * is. The Garden tab's add-a-plant flow passes the same literal, through
 * `SHORTLIST_IS_NOT_NARROWED` in `garden/add-planting.ts`, because the captain
 * ruled on 11 September 2026 that what a bed is for may not narrow it after the
 * bed exists. So `eligibleFor` and `orderFor` are the design system's published
 * rule kept whole rather than a narrowing any surface still reaches for.
 *
 * `garden_spaces.purpose` is still the column and nothing in the product asks
 * it any more, because the purpose row went with the block the captain took off
 * the space view on 12 September 2026. Nothing in `packages/task-engine` reads
 * it or should, because every generator rule is gated on a crop record's own
 * curated fields and on the space's physical facts, none of which a stated
 * purpose can honestly change.
 *
 * **The sentence that told a gardener a crop was left off for not being what
 * the bed is for went on 13 September 2026**, because the last surface that
 * could draw it went on 12 September 2026 and the last caller that could
 * narrow on a purpose went the same day. `eligibleFor` is what is left of it.
 *
 * Nothing here writes a sentence about a plant. Every reason comes out of
 * `copy.ts`, and every figure inside one is read off a curated record or off
 * the climate cell.
 *
 * **Written for forty crops rather than for however many are curated today.**
 * `scenario-plant-list.html` is drawn against forty and says outright that a
 * shortlist of four out of forty is the pattern this whole flow rests on. Three
 * things followed and two of them still do, and each is marked where it
 * happens: no distinguishing clause is used twice on one list, and both long
 * lists are ordered so a gardener can find one specific crop by eye. The third
 * was a left-off reason of its own for a crop a purpose excludes, and it went
 * on 13 September 2026, so such a crop now falls through to the clause that
 * says the list ran off the end; `leftOffReason` below says what that leaves.
 *
 * **The offer is not narrowed for a crop whose sowing is still ahead.** The
 * captain settled that on 20 August 2026, against finding 5 of the fifth
 * walkthrough: in Seville on 1 March the shortlist offered basil first and said
 * nothing about the fact that nothing would be sown until 14 August, and a
 * hundred and ten days later it never had been. Narrowing the list instead would
 * hide a crop somebody may legitimately want to plan for and would make the
 * shortlist quieter the later in the year a gardener joins. The row said the two
 * days off the engine's own judgement, so it and the held reason on the Tasks
 * screen could never name two different days.
 *
 * **It said both ends of the window, and no row a crop is chosen from says
 * either of them any more.** Both ends as of 21 August 2026 and finding 3 of MVP
 * walkthrough 8: cantaloupe and watermelon have three days in a Minneapolis bed,
 * and the near end alone would have described a season they do not have. The
 * captain's playtest of 11 September 2026 took the written description off the
 * row and put the condition list in its place, so the sentence went with the
 * description and the `Already ticked` group that carried it word for word went
 * with its heading. `sowingWindowFor` is still the one source of the pair and
 * nothing draws the string it writes it into. The sowing-time condition on the
 * row still says whether the timing is met and never which days it is met
 * between, so the fact survives and the two days do not; putting them back is a
 * row on the condition list rather than a sentence returning, and
 * `docs/design-requests/2026-09-12-a-shortlist-row-that-reads.md` records it.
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
 * **This is the whole of the narrowing now, and a bed it narrows is told the
 * wrong thing about why.** The left-off sentence that said so went on
 * 13 September 2026 with the surface that drew it; see `leftOffReason` below.
 * The rule itself stays because the design system still publishes it, and
 * because what a stored bed purpose is for is an open question that sits with
 * the captain rather than this module's to answer by deleting the answer to it.
 *
 * **So a surface that starts passing `food` or `flowers` again gets two wrong
 * answers rather than two missing ones**, and neither of them reads as a nicety
 * that is merely absent. The first is the row: a crop excluded by category
 * falls through to the ran-off-the-end clause and is told the week had room for
 * so many and that this one came after them, when it would not be offered at
 * any length of list. The second is the whole list: a bed answered `flowers`
 * over a catalogue holding only edibles narrows `wanted` to nothing, so the
 * shortlist reports nothing curated while `fits` still holds every edible crop,
 * each row saying the week had room and that it came after the others, on a
 * list that offered nothing at all. That second one breaks the invariant
 * `shortlist.test.ts` states as being silent only where nothing fits at all,
 * which is that an empty `offered` implies an empty `fits`. One thing contains
 * both, which is that every caller passes `trying_it` and `trying_it` excludes
 * no category, so neither is reachable from any surface in the product today.
 * Both are owed an answer before either narrowing answer is passed again.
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
 * How many crops the shortlist offers, against the week the gardener asked for.
 *
 * **Every anchor here is placed beside the curve `weeklyReleaseCap` reads, and
 * that is the one basis a point added to it is derived from.** Both answer how
 * much, and both decelerate as the week gets longer, so the two runs are read
 * together: this one is 2 : 4 : 6 : 7 : 8 at the same five figures of minutes
 * that curve answers 2 : 5 : 7 : 9 : 10 at.
 *
 * **It was a table keyed on the five bands until 12 September 2026**, and every
 * figure it held is an anchor here, at the minutes a week that band comes to.
 * So the move to a free figure is a migration rather than a retune: a gardener
 * who answered a band reads the list they already read, and one who answers a
 * week between two bands reads a length between the two lengths, which is what
 * a table of five could never give them.
 *
 * **The basis changed on 5 September 2026 and this is the whole of the reason.**
 * It was the bands' own stated minutes until then, which reads well at three
 * bands and does not survive five: on the minutes alone an hour carries eight
 * crops, so two hours would have to carry sixteen and the shortlist would stop
 * being a shortlist. Read a length off this curve and never off the minutes a
 * band's own label states, or this ends up holding two bases with nothing
 * saying which one a given point was reasoned from.
 *
 * The three anchors the curve was always drawn through are unmoved by either
 * change and each has an argument of its own. Four at thirty minutes a week,
 * because that is the number `scenario-onboarding.html` draws and that is the
 * week the design system's own is written against;
 * `data/enums/weekly_time_budget.yaml` says so in as many words. Two at the
 * lowest, floored there because a shortlist of one is not a choice and the
 * whole pattern rests on the gardener having one. Eight at three hours, which
 * is as long as this list has ever been and where it goes flat.
 *
 * Six and seven between them are firstmate's own figures of 5 September 2026
 * rather than the captain's: the captain's decision of that day approves the
 * five bands and the weekly release caps behind them, and says nothing about
 * this list. They decelerate between the two anchors either side, and the only
 * reader is a slice, so no figure here can produce a wrong answer.
 *
 * A stated volume and not a measurement, exactly as that curve is. Nothing in
 * this repository carries how long a job takes.
 */
const SHORTLIST_SIZE_CURVE: Curve = {
  anchors: [
    { minutesAWeek: 10, figure: 2 },
    { minutesAWeek: 30, figure: 4 },
    { minutesAWeek: 60, figure: 6 },
    { minutesAWeek: 120, figure: 7 },
    { minutesAWeek: 180, figure: 8 },
  ],
  floor: 2,
};

/**
 * The three shapes a comparison is made of, re-exported from where it is made.
 *
 * `conditions.ts` owns them, because the condition matrix is what produces a
 * struggle now and the space is what it is produced from. They are re-exported
 * here because roughly two dozen modules and tests name them off this one, and a
 * module boundary moved under them would be churn with nothing behind it: this
 * module is still the narrowing every caller means when it asks for a shortlist.
 *
 * What a container is, and whether one could hold a crop, are deliberately not
 * among them and never travelled through here: the task engine owns both, in
 * `capacityFor`'s own module, because what a container can hold of a crop is one
 * judgement and a surface reading a second one would be a second opinion about a
 * bed the gardener can see. A caller needing the shape has `containerFactsOf`
 * beside `containerSuitsCrop` there.
 */
export type { SpaceFacts, Struggle, StruggleKind } from './conditions';

/** One crop, in the place the narrowing rule put it. */
export interface ShortlistRow {
  readonly crop: CropRecord;
  /** Why it is where it is. Never a description of the plant. */
  readonly reason: string;
  /**
   * Every condition, answered, and what they add up to.
   *
   * The same report the catalogue row for this crop carries, carried rather
   * than derived a second time: `shortlistFor` already answers each crop once
   * and every one of these lists is a view of that answer, so a row drawing its
   * conditions and a card drawing them cannot come to disagree about one plant.
   *
   * It is here because the row draws them. The captain's playtest of 11
   * September 2026 asked for the description to go and the list of conditions to
   * take its place, and a surface that read the catalogue back by slug to find
   * them would be the screen making the join instead of the narrowing that
   * already made it.
   */
  readonly report: ConditionReport;
  /** How it does not fit, on a row that does not. */
  readonly struggle: Struggle | null;
}

/**
 * What the shortlist and the whole catalogue in front of it are both drawn
 * from.
 *
 * The card's own arithmetic groups by what the gardener ticked rather than by
 * what was offered: two ticked, thirty-one fitting and seven struggling comes to
 * forty, so the two offered crops that were not ticked are in the middle group.
 * That grouping is the screen's to do, because only the screen knows what is
 * ticked, so `fits` carries every crop that grows here and `offered` is the
 * subset the shortlist put in front of them.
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
   * the reason each carries where it is drawn.
   *
   * Every crop the product can speak about, rather than every curated crop:
   * `speakableIn` drops a crop it could build no sowing job for today, and such
   * a crop is on none of these three lists. See that function for why it gets
   * no refusal sentence instead.
   */
  readonly fits: readonly ShortlistRow[];
  /** Every one of those that does not fit, with the way it does not. */
  readonly struggles: readonly ShortlistRow[];
  /**
   * Every plant there is, each answered condition by condition against this
   * garden.
   *
   * The captain's playtest of 11 September 2026 asked for exactly that: "We want
   * to list every plant there is, and allow the user to make the decision." So
   * this is the whole curated catalogue and never a narrowing of it, which is
   * where it parts from the three lists above: `speakableIn` drops a crop the
   * product could build no sowing job for, and a screen promising every plant
   * cannot keep that silence. Such a crop is here with its sowing row crossed
   * and a status saying the product has no plan it could build, which is the
   * whole of what the gardener was owed and never told.
   *
   * Sorted by the crop's own name, because a catalogue is read by looking for
   * one plant rather than by being led through it in an order somebody chose.
   */
  readonly catalogue: readonly CatalogueRow[];
  /** How long the band allows the list to be, which the left-off reason states. */
  readonly size: number;
}

/**
 * One plant of the catalogue, answered against this garden.
 *
 * It carries no sentence, which is the change the playtest asked for: the prose
 * a card used to state is replaced by the conditions themselves, each ticked or
 * crossed, and the status, the grouping and the colour are read off the same
 * report. A row that has to say why it cannot be grown says it in the reason on
 * the condition that crossed.
 */
export interface CatalogueRow {
  readonly crop: CropRecord;
  /** Every condition, answered, and what they add up to. */
  readonly report: ConditionReport;
}

/**
 * Whether this crop can be grown in this space at all, and how it cannot.
 *
 * **One reading of the condition matrix rather than a ladder of its own**, since
 * 11 September 2026. It answered the same questions in the same order by hand
 * until then, and what it could never do is say how many of them a crop failed:
 * the first refusal won and every check below it was never made, so a bed too
 * shallow for a carrot and eight hours short of the sun it wants said only that
 * it was too shallow, and a gardener who went and got a deeper bed met the sun
 * refusal for the first time. The captain's playtest of that day is what settled
 * it, in their own words: the descriptions "are incorrect most of the time and
 * do not make sense", and what a card should carry instead is the whole list of
 * conditions with a tick or a cross against each.
 *
 * So the ladder is now a view of the matrix rather than a second judgement, and
 * the two can never disagree: `GROWING_CONDITIONS` is declared in the order this
 * function used to walk, and the first unmet condition is the struggle it used
 * to report. Every caller that takes one struggle reads exactly the struggle it
 * always read.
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
  return firstUnmet(conditionsFor({ crop, facts, depthOf, containerName }));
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
 * **One source, and nothing draws the string it writes any more.** The shortlist
 * row drew it and the `Already ticked` group beside it drew it word for word,
 * and the captain's playtest of 11 September 2026 took the written description
 * off the row and put the condition list in its place, so the sentence went with
 * the description and the group went with its heading. `PlantCard` in
 * `screens/onboarding/crops.tsx` is the one drawing of a row's own reason left,
 * the one list that reaches it is `GrowingBody`'s, and `growingList` in
 * `garden/already-growing.ts` writes that list's reasons from `maturityOf`
 * rather than from a window. This stays the one source of the pair for the day a
 * surface asks for it again, and
 * `docs/design-requests/2026-09-12-a-shortlist-row-that-reads.md` records the
 * loss.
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
function orderFor(purpose: SpacePurpose): (a: CatalogueRow, b: CatalogueRow) => number {
  const byEase = (a: CropRecord, b: CropRecord): number => a.difficulty - b.difficulty;
  const bySpeed = (a: CropRecord, b: CropRecord): number =>
    a.sowing.days_to_maturity.max - b.sowing.days_to_maturity.max;
  const bySlug = (a: CropRecord, b: CropRecord): number => a.slug.localeCompare(b.slug);
  const keys = purpose === 'trying_it' ? [byEase, bySpeed, bySlug] : [bySpeed, byEase, bySlug];
  return (a, b) => {
    for (const key of keys) {
      const order = key(a.crop, b.crop);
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
function byName(a: { readonly crop: CropRecord }, b: { readonly crop: CropRecord }): number {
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

/** An offered crop and the one sentence every list of it draws. */
interface ShortlistReason {
  readonly crop: CropRecord;
  /** The whole reason, which the shortlist row draws and a carried tick repeats. */
  readonly reason: string;
  /** The crop's own answered conditions, carried through so the row can draw them. */
  readonly report: ConditionReport;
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
 * again from 24 August. A carried tick repeats an offered crop's row word for
 * word, so while the fitting group said nothing about the calendar this had to
 * build the same reason twice with one clause; now the two lists say the same
 * thing about an offered crop and there is one string to keep true.
 *
 * @param offered - Every crop the shortlist offers, in the order it draws them.
 * @param facts - The space, its cell and the day being asked about.
 * @returns One reason per crop, beside the crop it is about.
 */
function reasonsFor(
  offered: readonly CatalogueRow[],
  facts: SpaceFacts,
): readonly ShortlistReason[] {
  const longest = Math.max(...offered.map((row) => row.crop.sowing.days_to_maturity.max));
  const sunniest = Math.max(...offered.map((row) => row.crop.suitability.sun_hours_min));
  const spokenFor = new Set<string>();
  return offered.map(({ crop, report }) => {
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
      report,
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
  /**
   * What their answer about time comes to, which decides how many are offered.
   *
   * Minutes a week, because that is the figure the planner reasons in and the
   * one every consumer of the gardener's answer reads. A caller crosses to it
   * once with `minutesAWeekOf`; reading the three parts here would be this
   * module making that crossing a second time.
   */
  readonly minutesAWeek: number;
  /** Writes a length in centimetres in the gardener's own units. */
  readonly depthOf: (centimetres: number) => string;
  /** What the space's container is called, in the gardener's words. */
  readonly containerName: string;
}

/**
 * The crops the product can say anything at all about sowing here today.
 *
 * Not a narrowing of the list so much as a narrowing of the catalogue, which is
 * why it is one filter over the whole set rather than a ninth condition.
 * `struggleFor` answers how a crop does not fit a place; this answers whether
 * the product has a sowing to offer for it at all, and where it has none there
 * is no honest row for a narrowed list to draw. So such a crop is neither
 * offered, nor on the list of what fits, nor on the list of what struggles, and
 * `plantingsFor` in `garden/add-planting.ts` already skips a slug on none of the
 * three. It stands on the catalogue all the same, with its sowing row crossed;
 * see `Shortlist.catalogue` above.
 *
 * That silence is the same one `sowing.field_confidence` asks for everywhere
 * else. `AGENTS.md` states it as an invariant: a field marked low confidence
 * blocks every task built from it, and marking a figure low is a decision to
 * stay silent about it rather than a note in the margin. So the crop gets no
 * refusal sentence on those three lists either, because every sentence one of
 * their rows can write would be about the place or the year and this is about
 * neither: it would say "past its sowing window" of a crop whose window is open,
 * or "too late to start this year" of a crop the season is long enough for.
 *
 * The judgement itself is the task engine's, through `sowingOutlookFor`, which
 * dates the same windows the sowing rules are offered from and reads confidence
 * off the same lists they cite. Asking the crop record here instead is what let
 * this list offer seven of thirty-five curated crops that the validator would
 * then build no job from.
 *
 * **It answers about a crop in a space on a day**, which is why a crop can leave
 * the three narrowed lists in May and be back on them in June, and why a
 * greenhouse and the bed beside it do not draw the same list. Sunflower is the
 * case: the product raises it under cover on figures nothing objects to and can
 * never date it a direct sowing, so it is real until the window under cover
 * closes on 19 April, silent while the only windows ahead of the gardener are
 * the two the record asked for silence about, and back on the list of what
 * struggles once those have passed too and the calendar has something true to
 * say.
 *
 * **It reads the matrix rather than asking the engine a second time**, since 11
 * September 2026. The condition matrix already puts the same question to
 * `sowingOutlookFor` and records the answer as a crossed sowing row carrying
 * `no_sowing_to_stand_behind`, so reading that is the same judgement one step
 * later rather than a second opinion that could come to disagree with the row
 * the catalogue draws for the same crop.
 *
 * @param rows - Every curated crop, answered condition by condition.
 * @returns The crops there is still something true to say about.
 */
function speakableIn(rows: readonly CatalogueRow[]): readonly CatalogueRow[] {
  return rows.filter(
    (row) =>
      !row.report.verdicts.some(
        (verdict) => verdict.struggle?.kind === 'no_sowing_to_stand_behind',
      ),
  );
}

/**
 * The shortlist, the two narrowed lists behind it, and the whole catalogue.
 *
 * @param input - The catalogue, the space, the two answers and the two writers.
 * @returns Every curated crop once on the catalogue, and the three narrowed
 *          lists drawn over it.
 */
export function shortlistFor(input: ShortlistInput): Shortlist {
  const { catalogue, facts, purpose, minutesAWeek, depthOf, containerName } = input;
  const size = alongTheCurve(SHORTLIST_SIZE_CURVE, minutesAWeek);

  // One comparison per crop, read by all four lists. The three narrowed lists
  // take the first crossed condition, which is what `struggleFor` answers, and
  // the catalogue takes the whole report.
  const everyCrop = catalogue
    .map((crop) => ({ crop, report: conditionsFor({ crop, facts, depthOf, containerName }) }))
    .sort(byName);

  const struggles: ShortlistRow[] = [];
  const fitting: CatalogueRow[] = [];
  for (const row of speakableIn(everyCrop)) {
    const struggle = firstUnmet(row.report);
    if (struggle === null) fitting.push(row);
    else struggles.push({ crop: row.crop, reason: struggle.reason, report: row.report, struggle });
  }

  const wanted = fitting.filter((row) => eligibleFor(purpose, row.crop)).sort(orderFor(purpose));
  const offeredRows = wanted.slice(0, size);
  const offeredCrops = offeredRows.map((row) => row.crop);
  const reasons = reasonsFor(offeredRows, facts);
  const offered = reasons.map((row) => ({
    crop: row.crop,
    reason: row.reason,
    report: row.report,
    struggle: null,
  }));

  const onTheShortlist = new Map(reasons.map((row) => [row.crop.slug, row.reason]));
  const fits = fitting
    .map(({ crop, report }) => ({
      crop,
      reason: onTheShortlist.get(crop.slug) ?? leftOffReason(crop, offeredCrops, size, facts),
      report,
      struggle: null,
    }))
    .sort(byName);

  return {
    offered,
    fits,
    struggles: struggles.sort(byName),
    catalogue: everyCrop,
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
 * Two answers and they are two different facts. A crop of a category the
 * shortlist already covers was crowded out by whichever crop took that place,
 * and the card writes exactly that sentence for the spring onion. A crop of a
 * category nothing on the list shares simply ran off the end of a list the
 * gardener's own week set the length of.
 *
 * **And it said when the crop can be sown, off the shortlist's own judgement.**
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
 * The crop it mattered most on is the melon. Cantaloupe and watermelon are
 * `very_tender`, so their one outdoor sowing opens on the ninth-in-ten frost and
 * shuts three days later, and a gardener who takes one gets two acquisition
 * cards and nothing else all season. `plantListReason` carries the wording, and
 * item 2 of `docs/design-requests/2026-08-21-a-fitting-crop-a-gardener-can-take.md`
 * records the answer. What a crop whose window will probably not open should be told is
 * item 3 of the same document and is a different question; nothing here answers
 * it, because no curated figure states the day the soil warms.
 *
 * **Nothing draws these words today**, since the captain's playtest of
 * 11 September 2026 replaced the row's written description with the condition
 * list and merged the crops the gardener carried in into the one list.
 * `sowingWindowFor` above says where that leaves the pair of days.
 *
 * **There were three clauses and there are two**, because the third read the
 * bed's stored purpose to say a crop was left off for not being what the bed is
 * for, and nothing asks what a bed is for any more: both `shortlistFor` callers
 * pass `trying_it`, which excludes no category, so no gardener could reach that
 * sentence by any path. It went on 13 September 2026 along with
 * `notWhatThisBedIsForLine` in `copy.ts`, which was the only thing that wrote
 * it. `eligibleFor` below is what is left of the narrowing and it stays, for
 * the reason stated there.
 *
 * @param crop - The crop that was left off.
 * @param offered - What the shortlist offered instead.
 * @param size - How long the band allowed the list to be.
 * @param facts - The space, its cell and the day being asked about.
 * @returns The row's reason, which no surface has drawn since 11 September 2026.
 */
function leftOffReason(
  crop: CropRecord,
  offered: readonly CropRecord[],
  size: number,
  facts: SpaceFacts,
): string {
  const leftOff = leftOffClause(crop, offered, size);
  return plantListReason(maturityOf(crop), leftOff, sowingWindowFor(crop, facts));
}

/**
 * Which of the two left-off clauses this crop takes.
 *
 * Split out from the row above so that choosing the clause and writing the row
 * are one job each.
 *
 * @param crop - The crop that was left off.
 * @param offered - What the shortlist offered instead.
 * @param size - How long the band allowed the list to be.
 * @returns The clause, without the maturity sentence in front of it.
 */
function leftOffClause(crop: CropRecord, offered: readonly CropRecord[], size: number): string {
  const sameKind = offered.find((row) => row.crop_category === crop.crop_category);
  return sameKind === undefined
    ? shortlistFullLine(size)
    : crowdedOutLine(sameKind.common_name.toLowerCase());
}
