import {
  SOWING_LOOKAHEAD_DAYS,
  WINDOW_BOUNDS_BY_FAMILY,
  addDays,
  lastDayHasPassed,
  mediaForContainer,
  type Container,
  type GrowingMedium,
  type SupplyKind,
  type SupportRequired,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { silencingField } from './confidence.js';
import { insistedIndoorSowWindow, insistedSowWindow } from './insisted.js';
import { passDay, type GenerationContext, type ResolvedPlanting } from './context.js';
import { hardeningOffOpens, indoorSowWindow, nextSowWindow, plantOutDate } from './dates.js';
import { endOfTheGrowingSeason } from './frost-anchor.js';
import { supplyGroupKey, wantsSupply } from './supply.js';

/** Hours in one day, for reading a window bound stated in hours back as days. */
const HOURS_PER_DAY = 24;

/**
 * How long the gardener is given to get hold of something, in days.
 *
 * Not chosen here. It is the acquisition family's own window ceiling, read off
 * `WINDOW_BOUNDS_BY_FAMILY` rather than restated, so the two can never drift
 * apart. That ceiling is the fortnight every planned job no weather can
 * invalidate already gets.
 */
const ACQUISITION_WINDOW_DAYS = WINDOW_BOUNDS_BY_FAMILY.acquire.maxHours / HOURS_PER_DAY;

/**
 * How many days before it is needed the thing has to be in hand.
 *
 * `SOWING_LOOKAHEAD_DAYS`, and it is not a round number picked to look safe.
 * The engine offers a sowing task up to that many days before its window opens,
 * and from the moment it does the gardener may act on it. So that day, and not
 * the day the window opens, is the last day the seed can arrive without the
 * product having shown somebody a job they could not do. Move the sowing
 * lookahead and this moves with it.
 */
export const IN_HAND_LEAD_DAYS = SOWING_LOOKAHEAD_DAYS;

/**
 * The whole lead time, in days: how far before the job the task first appears.
 *
 * The two figures above, added. The task opens a fortnight before the item has
 * to be in hand, and the item has to be in hand a fortnight before the job that
 * consumes it opens. Twenty eight days, every day of which is derived from a
 * figure that already existed for another reason.
 */
export const ACQUISITION_LEAD_DAYS = IN_HAND_LEAD_DAYS + ACQUISITION_WINDOW_DAYS;

/**
 * One thing a coming job will need, and the day it has to be in hand.
 *
 * A discriminated union rather than a bag of optional fields, so the rule that
 * writes the task has to handle every kind it could be handed and the compiler
 * says so when a kind is added.
 */
export type SupplyNeed =
  | {
      readonly supply: 'seed';
      /** The planting the task is attached to: the one needing it soonest. */
      readonly item: ResolvedPlanting;
      /** The day the job that consumes it opens. */
      readonly neededOn: Date;
      /**
       * The last day that job can still be taken, which is when the seed stops
       * being any use this year. `lastUsefulDay` below is what reads it.
       */
      readonly usableUntil: Date;
      /** The crop field that decided `neededOn`, for the justification. */
      readonly citedField: string;
      /** How many plants the seed has to cover, across every planting of this crop. */
      readonly plantCount: number;
    }
  | {
      readonly supply: 'support';
      readonly item: ResolvedPlanting;
      /** The day the plant goes into its final position, which is the day the support does. */
      readonly neededOn: Date;
      readonly citedField: string;
      /** How many supports the crop needs, which is one per plant. */
      readonly plantCount: number;
      /** Stake, cane, trellis: the crop's own curated value, and never a word for it. */
      readonly supportKind: SupportRequired;
    }
  | {
      readonly supply: 'plant';
      readonly item: ResolvedPlanting;
      /**
       * The day hardening off starts, which is what a bought plant is dated
       * against rather than the day it goes in the ground. The two are a
       * fortnight apart, and a gardener handed the later date buys the plant
       * after the run should already have begun.
       */
      readonly neededOn: Date;
      /**
       * The last day the plants can arrive and still have the run outside
       * finish inside the season.
       *
       * The season's own end less the run's own length, so both figures are
       * ones the product already holds: `endOfTheGrowingSeason` is the one date
       * that means the season is over, and the run is the record's own
       * `sowing.hardening_off_days`. Nothing is chosen here.
       *
       * It is the far end `acquisitionDates` reaches for once the lead time has
       * been spent by the calendar, and until 25 August 2026 there was none: a
       * bought plant kept its lead-time day for the whole of its life, so a
       * gardener who chose the crop after that day was told the plants "had to
       * be here by" a date behind them, every morning, for ever. Nothing else
       * could speak either, because a bought plant becomes `active` by the
       * gardener answering this job and nothing else, so the whole planting
       * stood silent and the plan for it was empty.
       */
      readonly usableUntil: Date;
      readonly citedField: string;
      /** How many plants, across every planting of this crop in the space. */
      readonly plantCount: number;
      /** How many days of hardening off the plants face once they are here. */
      readonly hardeningDays: number;
    }
  | {
      readonly supply: 'growing_medium';
      readonly item: ResolvedPlanting;
      readonly neededOn: Date;
      /** The last day the sowing this fill is waiting on can still be taken. */
      readonly usableUntil: Date;
      readonly citedField: string;
      /** The volume the container holds, which is the volume of fill it takes. */
      readonly litres: number;
      /**
       * Which fill, as the enumeration's own value. The word a gardener reads
       * is derived from it at the moment the sentence is written, so the need
       * carries the value and never a second copy of the word.
       */
      readonly medium: GrowingMedium;
      readonly containerLabel: string;
    };

/** One chance to sow this crop: when it opens, when it runs out, and what dates it. */
interface SowingStart {
  /** The day the sowing job that consumes the seed opens. */
  readonly on: Date;
  readonly field: string;
  /**
   * The last day this chance can still be taken.
   *
   * A sowing window has two ends and the acquisition family had only ever read
   * the first. That is what left a gardener who joined mid-season being offered
   * a sowing and never being told to get the seed: the opening was behind them,
   * so every date worked back from it was behind them too, while the sowing
   * itself was on their list and stayed there for months.
   */
  readonly lastChance: Date;
}

/**
 * Every day this crop's record says a sowing of it could start, in date order.
 *
 * A record naming both propagation methods has two, and they can be weeks
 * apart: basil is started under cover in March and sown outdoors in May.
 *
 * The outdoor date is the opening of the window a sowing would now fall in
 * rather than of the spring band, so a crop with a late sowing left in the year
 * has its seed dated against the sowing that can still happen. Dating it against
 * a window that shut in June would tell a gardener in July that the seed had to
 * be here in March, about a job the same pass is about to offer them.
 */
function sowingStarts(context: GenerationContext, item: ResolvedPlanting): readonly SowingStart[] {
  const starts = [outdoorStart(context, item), indoorStart(context, item)].filter(
    (start): start is SowingStart => start !== null,
  );
  return starts.sort((left, right) => left.on.getTime() - right.on.getTime());
}

/**
 * The outdoor sowing this crop could next start, and the field that dates it.
 *
 * **The two answers are read in the order the sowing rule reads them**, which is
 * the stated window and then the one the gardener insisted on. That is not a
 * tidiness: `orderForRelease` states the invariant that no sowing goes out on a
 * day that refused the seed for it, so a seed dated by a different question from
 * the one that dated the sowing is that invariant broken. A crop chosen after
 * its own window shut would otherwise be handed the sowing card and never the
 * trip that pays for it.
 *
 * @param context - The generation context, which carries the pass's own day and the climate.
 * @param item - The planting and the curated record behind it.
 * @returns The chance, or null where this crop is never sown where it grows.
 */
function outdoorStart(context: GenerationContext, item: ResolvedPlanting): SowingStart | null {
  const { crop } = item;
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined || !crop.sowing.propagation_methods.includes('direct_sow')) return null;
  const window =
    nextSowWindow(crop, context.climate, passDay(context), weeks) ??
    insistedSowWindow(context, item, weeks);
  if (window === null) return null;
  return {
    on: window.opens,
    field: 'sowing.sow_outdoor_weeks_relative_to_last_frost',
    lastChance: window.closes,
  };
}

/**
 * The sowing under cover this crop could next start, and the field that dates it.
 *
 * The insisted window first, for the reason above and in the same order
 * `ruleSowIndoor` reads them: it answers only once the stated window has shut,
 * so a crop still inside its own window is untouched.
 *
 * @param context - The generation context, which carries the pass's own day and the climate.
 * @param item - The planting and the curated record behind it.
 * @returns The chance, or null where this crop is never raised under cover.
 */
function indoorStart(context: GenerationContext, item: ResolvedPlanting): SowingStart | null {
  const { crop } = item;
  if (!crop.sowing.propagation_methods.includes('sow_indoor_transplant')) return null;
  const window =
    insistedIndoorSowWindow(context, item) ??
    indoorSowWindow(crop, context.climate, passDay(context).getUTCFullYear());
  if (window === null) return null;
  return {
    on: window.opens,
    field: 'sowing.sow_indoor_weeks_before_transplant',
    lastChance: window.closes,
  };
}

/**
 * The next sowing of this crop the gardener could still start, and the field
 * that dates it.
 *
 * **The soonest chance that has not run out**, and not simply the soonest. A
 * crop raised both ways gets two chances at the season and missing the first
 * does not cost the seed: on 15 April a Minneapolis gardener is past sowing
 * basil under cover and three weeks short of sowing it outdoors, and it is the
 * May date they are still buying seed for. Taking the earlier one there would
 * have the product answer a question about a job that can no longer happen.
 *
 * **A chance runs out when its window shuts, not when its window opens**, and
 * that is the whole of the fix of 20 August 2026. This read `on >= at` until
 * then, which is the day the sowing starts rather than the day it stops, so
 * every chance already under way counted as gone. A gardener who set their
 * garden up mid-season had nothing ahead of them at all, so the fallback below
 * handed back an opening weeks past, every date worked back from it had passed,
 * and the seed task fell silent while `ruleSowDirect` offered the sowing every
 * morning for the rest of the window. On a Minneapolis radish that was 173 days
 * of being told to plant something the product never told anybody to buy.
 *
 * The same reading was costing thirteen days to every gardener who had been
 * here all along, because it skipped a window that had opened for one that had
 * not. Basil under cover opens on 22 March and shuts on 5 April; on 23 March
 * the seed was being dated against the outdoor sowing in May, while the indoor
 * sowing job stood on the list unfunded.
 *
 * **Failing that, the latest chance there was**, so the sentence that holds the
 * task names the chance most recently missed rather than the first.
 *
 * @param context - The generation context, which carries the pass's own day and the climate.
 * @param item - The planting and the curated record behind it.
 * @returns The chance and the field it came from, or null when the record
 *          publishes no offset to count from.
 */
function sowingOpensFor(context: GenerationContext, item: ResolvedPlanting): SowingStart | null {
  const starts = sowingStarts(context, item);
  // A chance lasts the whole of the day it runs out on, which is the same
  // reading `nextSowWindow` takes of the window that dated it. Comparing the
  // instant against that day's opening midnight instead dropped the chance a day
  // early, and the seed job would then be dated against the chance behind it.
  const open = starts.find((start) => !lastDayHasPassed(start.lastChance, passDay(context)));
  return open ?? starts[starts.length - 1] ?? null;
}

/** What one crop's planned plantings amount to: one date, one planting to hang it on, one count. */
interface CropWideNeed {
  /** The planting whose own start date is the earliest, which is the one the task names. */
  readonly item: ResolvedPlanting;
  readonly start: SowingStart;
  /** Every plant of this crop the space has planned, across all of them. */
  readonly plantCount: number;
}

/**
 * One job per crop: dated against the earliest start, counted across the lot.
 *
 * Seed and support are grouped the same way and for the same reason, so the
 * shape is written once here and each of them supplies only the question that
 * differs, which is what day its own job is needed on.
 *
 * @param context - The generation context, which carries the pass's own day and the climate.
 * @param group - Every planting of one crop that wants this supply.
 * @param startFor - The day this kind of supply is needed, for one crop.
 * @returns The one need, or null when no planting in the group has a date.
 */
function cropWideNeed(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
  startFor: (context: GenerationContext, item: ResolvedPlanting) => SowingStart | null,
): CropWideNeed | null {
  let earliest: { item: ResolvedPlanting; start: SowingStart } | null = null;
  let plantCount = 0;
  for (const item of group) {
    const start = startFor(context, item);
    if (start === null) continue;
    // The count is still being totalled, so it is written once at the end
    // rather than carried and overwritten on every planting that wins the date.
    plantCount += item.planting.quantity;
    if (earliest !== null && start.on.getTime() >= earliest.start.on.getTime()) continue;
    earliest = { item, start };
  }
  return earliest === null ? null : { ...earliest, plantCount };
}

/**
 * Seed, one need per crop rather than one per planting.
 *
 * The container readiness task the design system draws is the model: three
 * plants needing pots is one job about three pots. Three successive sowings of
 * one crop are one job about that crop's seed, dated against the first of them
 * and counted across all of them, because seed bought once covers the season.
 *
 * A planting the gardener started from a bought plant needs no seed, which is
 * what `source` says.
 */
function seedNeeds(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
): readonly SupplyNeed[] {
  return needsPerCrop(items, 'seed', (group) => seedNeedFor(context, group));
}

/** Everything one crop's planned sowings imply about seed, as one need. */
function seedNeedFor(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): SupplyNeed | null {
  const need = cropWideNeed(context, group, sowingOpensFor);
  if (need === null) return null;
  return {
    supply: 'seed',
    item: need.item,
    neededOn: need.start.on,
    usableUntil: need.start.lastChance,
    citedField: need.start.field,
    plantCount: need.plantCount,
  };
}

/**
 * The day this crop reaches its final position, and the field that dates it.
 *
 * The support goes in on that day and not later. A stake driven in weeks after
 * planting goes through roots that are already there, and by then the plant is
 * usually already leaning, which is the whole reason this is an acquisition
 * rather than a job that waits for the plant to need it.
 *
 * Deliberately not `sowingOpensFor`. That answers when the seed is sown, and on
 * a crop raised under cover the seed is sown two months before anything needs
 * holding up: dating a stake against it would put the task on the list in
 * February for a job in May.
 *
 * @param context - The generation context, which carries the pass's own day and the climate.
 * @param item - The planting and the curated record behind it.
 * @returns The date and the field it came from, or null when the record
 *          publishes no offset to count from.
 */
function finalPositionFor(context: GenerationContext, item: ResolvedPlanting): SowingStart | null {
  const { crop } = item;
  const plantOut = plantOutDate(context, crop);
  if (plantOut !== null) {
    return {
      on: plantOut,
      field: 'sowing.transplant_weeks_relative_to_last_frost',
      // Planting out is one date rather than a window: `plantOutDate` reads one
      // figure at its minimum and answers the first day the plants may go out.
      // So the day it opens is the whole of the chance, and `lastUsefulDay`
      // answers null for a support need whichever branch built it.
      lastChance: plantOut,
    };
  }
  const outdoor = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (outdoor === undefined) return null;
  const window = nextSowWindow(crop, context.climate, passDay(context), outdoor);
  if (window === null) return null;
  return {
    on: window.opens,
    field: 'sowing.sow_outdoor_weeks_relative_to_last_frost',
    lastChance: window.closes,
  };
}

/**
 * One need per crop, from the plantings of it that want the thing.
 *
 * The grouping rule the design system's container readiness card draws, in the
 * one place both beginnings can read it: a gardener buys a crop's seed once and
 * a crop's plants once, however many sowings or trays of it the space holds.
 * Written once because seed and bought plants differ in which plantings qualify
 * and in how the need is built, and in nothing else.
 *
 * @param items - Every planting paired with its crop record.
 * @param supply - The kind of thing being got hold of, which is what keys the group.
 * @param build - How one crop's group becomes a need, or null when it cannot.
 * @param alsoWanted - A gate the planting alone cannot answer, such as whether
 *        the crop is ever staked. Everything a planting can answer for itself is
 *        `wantsSupply`, in `supply.ts`, so the rule that raises a job and the
 *        reader that works out what a job covered cannot disagree.
 * @returns One need per crop that produced one.
 */
function needsPerCrop(
  items: readonly ResolvedPlanting[],
  supply: SupplyKind,
  build: (group: readonly ResolvedPlanting[]) => SupplyNeed | null,
  alsoWanted: (item: ResolvedPlanting) => boolean = () => true,
): readonly SupplyNeed[] {
  const byCrop = new Map<string, ResolvedPlanting[]>();
  for (const item of items) {
    if (!wantsSupply(item.planting, supply) || !alsoWanted(item)) continue;
    const key = supplyGroupKey(item.planting, supply);
    const group = byCrop.get(key) ?? [];
    group.push(item);
    byCrop.set(key, group);
  }

  const needs: SupplyNeed[] = [];
  for (const group of byCrop.values()) {
    const need = build(group);
    if (need !== null) needs.push(need);
  }
  return needs;
}

/**
 * Support, one need per crop, on the crops whose record says they need any.
 *
 * Grouped the way seed is, and for the same reason: a gardener putting canes in
 * gets them once for the row rather than once per plant. `support_required` is
 * the gate, so a crop that stands up on its own never reaches here and no rule
 * has to know which crops those are.
 */
function supportNeeds(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
): readonly SupplyNeed[] {
  return needsPerCrop(
    items,
    'support',
    (group) => supportNeedFor(context, group),
    (item) => item.crop.suitability.support_required !== 'none',
  );
}

/** Everything one crop's plantings imply about holding them up, as one need. */
function supportNeedFor(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): SupplyNeed | null {
  const need = cropWideNeed(context, group, finalPositionFor);
  if (need === null) return null;
  return {
    supply: 'support',
    item: need.item,
    neededOn: need.start.on,
    citedField: need.start.field,
    plantCount: need.plantCount,
    supportKind: need.item.crop.suitability.support_required,
  };
}

/**
 * Bought plants, one need per crop rather than one per planting.
 *
 * Grouped exactly as seed is, and for the same reason: a gardener buying tomato
 * plants makes one trip whatever the plants are destined for, so the design
 * system's grouping rule gives them one job about the crop and never one card
 * per plant.
 *
 * The date is the whole point of the family here. Everything a bought plant
 * needs before it goes in the ground is the hardening-off run, so the plant has
 * to be in the garden by the day that run opens. Dating it against the day it
 * goes in the ground would put the task a fortnight late, and the gardener would
 * do exactly what the product exists to stop: buy the plant and set it straight
 * out.
 */
function plantNeeds(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
): readonly SupplyNeed[] {
  return needsPerCrop(items, 'plant', (group) => plantNeedFor(context, group));
}

/**
 * What a bought plant's own job rests on, which is what decides whether one can
 * be had at all.
 *
 * `sowing.hardening_off_days` dates the whole family here, and
 * `sowing.propagation_methods` is the other path the candidate cites, so a
 * record marking either one low is a record that has asked the product to stay
 * silent about buying this crop as plants.
 */
const BOUGHT_PLANT_FIELDS: readonly string[] = [
  'sowing.propagation_methods',
  'sowing.hardening_off_days',
];

/**
 * Whether this crop is one a gardener could bring home as plants somebody else
 * raised.
 *
 * **The record answers it, never the calendar.** A crop the record raises under
 * cover states the day the plants go out and the run they do first, and those
 * two figures are the whole of what dates the job that buys them. A crop the
 * record only ever sows where it will grow states neither, so there is no tray
 * to buy and nothing here could date one.
 *
 * It sits beside `plantNeedFor` because the two have to answer alike. The app
 * turns a pick the calendar has run past into a bought plant, and a pick turned
 * into a bought plant of a crop this answers no about is a planting no rule can
 * ever speak for: `ruleSowDirect` and `ruleSowIndoor` both take a seed only, and
 * the job that would make a bought plant `active` is the one that cannot be
 * dated. Fourteen of the thirty-five curated records are in that state, and
 * before 25 August 2026 `sourceForPick` read the calendar alone and turned every
 * one of them into a plan with nothing in it.
 *
 * @param crop - The curated record.
 * @returns True where an acquisition for the plants could be built.
 */
export function canBeBoughtAsPlants(crop: CropRecord): boolean {
  return (
    crop.sowing.transplant_weeks_relative_to_last_frost !== undefined &&
    crop.sowing.hardening_off_days !== undefined &&
    silencingField(crop, BOUGHT_PLANT_FIELDS) === null
  );
}

/** Everything one crop's bought plantings imply, as one need. */
function plantNeedFor(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): SupplyNeed | null {
  const first = group[0];
  if (first === undefined) return null;
  const opens = hardeningOffOpens(context, first.crop);
  const days = first.crop.sowing.hardening_off_days;
  if (opens === null || days === undefined) return null;
  const run = Math.round(days.max);
  return {
    supply: 'plant',
    item: first,
    neededOn: opens,
    usableUntil: addDays(
      endOfTheGrowingSeason(context.climate, passDay(context).getUTCFullYear()),
      -run,
    ),
    citedField: 'sowing.hardening_off_days',
    plantCount: group.reduce((total, item) => total + item.planting.quantity, 0),
    hardeningDays: run,
  };
}

/**
 * The fill this crop takes in this container, when it is one a gardener obtains.
 *
 * `garden_soil` is excluded, and that exclusion is the whole point of this
 * function rather than a detail of it. Garden soil is the ground: it is worked
 * in place and never bought, so a task telling somebody to get some would be
 * the product asking for something that is already there. Open ground offers
 * nothing else, so it falls out here and needs no separate test.
 *
 * @param container - The container the planting sits in.
 * @param crop - The curated record, whose `medium.media` is the allow-list.
 * @returns The fill, or null when the pairing has none to obtain.
 */
function mediumFor(container: Container, crop: CropRecord): GrowingMedium | null {
  const obtainable = mediaForContainer(container.kind, crop.medium.media).filter(
    (medium) => medium !== 'garden_soil',
  );
  return obtainable[0] ?? null;
}

/**
 * The volume of fill this container takes, or null when it takes none.
 *
 * Two facts the space states about itself say it takes none, and both are read
 * before the mark is, because each is something the container knows rather than
 * an answer to a job.
 *
 * A container that says it is **already filled** is filled. That is the
 * gardener's own answer, given when the container was added and correctable on
 * the space afterwards, and it is the whole of the captain's decision of
 * 24 August 2026 on this field: until it existed nothing on a container could
 * say so, so the product asked every gardener to fill a bed that was already
 * full. Absent means nobody has said, which is what every container written
 * before the field existed carries and which raises the job exactly as before.
 *
 * A container that already records **what is in it** is filled too, which is the
 * older of the two readings and is unchanged.
 *
 * A container with no volume recorded has no quantity the engine could state,
 * and stating one it does not have is the thing this product never does.
 */
function fillVolume(container: Container): number | null {
  if (container.already_filled === true) return null;
  if (container.growing_medium !== undefined) return null;
  if (container.volume_l === undefined) return null;
  return container.volume_l * container.quantity;
}

/** Everything one container's planned plantings imply about fill, as one need. */
function mediumNeedFor(
  context: GenerationContext,
  container: Container,
  group: readonly ResolvedPlanting[],
): SupplyNeed | null {
  const litres = fillVolume(container);
  if (litres === null) return null;

  let need: SupplyNeed | null = null;
  for (const item of group) {
    const start = sowingOpensFor(context, item);
    const medium = mediumFor(container, item.crop);
    if (start === null || medium === null) continue;
    if (need !== null && start.on.getTime() >= need.neededOn.getTime()) continue;
    need = {
      supply: 'growing_medium',
      item,
      neededOn: start.on,
      usableUntil: start.lastChance,
      citedField: start.field,
      litres,
      medium,
      containerLabel: container.label,
    };
  }
  return need;
}

/**
 * Fill, one need per container rather than one per planting.
 *
 * Grouped by the container and never by the crop, because the fill is bought by
 * the container: two crops sharing one bed need that bed filled once, and a
 * need per planting would tell the gardener to buy it twice.
 */
function growingMediumNeeds(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
): readonly SupplyNeed[] {
  const byContainer = new Map<string, ResolvedPlanting[]>();
  for (const item of items) {
    if (!wantsSupply(item.planting, 'growing_medium')) continue;
    const key = supplyGroupKey(item.planting, 'growing_medium');
    const group = byContainer.get(key) ?? [];
    group.push(item);
    byContainer.set(key, group);
  }

  const needs: SupplyNeed[] = [];
  for (const [containerId, group] of byContainer) {
    const container = context.space.containers.find((row) => row.id === containerId);
    if (container === undefined) continue;
    const need = mediumNeedFor(context, container, group);
    if (need !== null) needs.push(need);
  }
  return needs;
}

/**
 * Everything this space has to get hold of, grouped as jobs rather than as items.
 *
 * Pure, and derived entirely from what the space and the crop records already
 * state. Nothing here knows a price, a shop or a delivery time, and nothing here
 * may learn one: design system amendment A10 puts where a thing comes from
 * outside the product.
 *
 * @param context - The assembled generation context.
 * @param items - Every planting paired with its crop record.
 * @returns One need per job, already grouped and counted.
 */
export function collectSupplyNeeds(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
): readonly SupplyNeed[] {
  return [
    ...seedNeeds(context, items),
    ...plantNeeds(context, items),
    ...growingMediumNeeds(context, items),
    ...supportNeeds(context, items),
  ];
}

/** The dates one need implies: when the task opens, when it closes, and which deadline that is. */
export interface AcquisitionDates {
  /** The first day the task is offered: the whole lead time before the need. */
  readonly opens: Date;
  /** The last day the item can arrive and still be of use. */
  readonly inHandBy: Date;
  /**
   * True when `inHandBy` is the last day the job can still be taken, rather
   * than the day before that job first appears.
   *
   * Which of the two it is changes what the task says, so it is answered here
   * beside the date rather than worked out a second time by the caller. See
   * `lastUsefulDay` for the two answers and why they are different sentences.
   */
  readonly whileTheJobStands: boolean;
}

/**
 * The last day the item can arrive, which is two different questions before and
 * after the job it feeds appears.
 *
 * **Before the job appears** the answer is the one this family was built on and
 * it is unchanged: `IN_HAND_LEAD_DAYS` before the job's window opens, which is
 * the day `ruleSowDirect` first offers the sowing. The promise is that the seed
 * is in the house before the product ever shows a job that spends it.
 *
 * **Once the job is on the list** that promise is spent, and it was spent by the
 * calendar rather than by anything the gardener did: somebody who set their
 * garden up in June has a sowing on their list on day one. It cannot be
 * un-shown, so the honest deadline is the other end of the same window, which
 * is the last day the sowing can still go in. After that the seed buys nothing
 * this year, which is exactly when the task should stop.
 *
 * The captain's three candidates were today, the sowing's own close, or
 * something between. Today is a deadline that moves every morning and so is not
 * a deadline. Something between would be a number this file chose, and no
 * source publishes one. The close is the record's own claim, already derived
 * for the sowing rule, and the two therefore cannot disagree about the day the
 * chance runs out.
 *
 * **A bought plant has a far end too, and reading it as one day was the whole of
 * the empty plan.** It was left out here on the argument that it is dated
 * against the day its hardening-off run opens, and that day is one day rather
 * than a stretch. The day is, and the chance is not: planting out has no closing
 * date at all, so plants bought after the run was due to start are still plants
 * that go in the ground. `usableUntil` on that need is the last day they can
 * arrive and still have the run finish inside the season. Without it a gardener
 * who chose a crop after its sowing window shut was handed nothing whatsoever:
 * the only job that can make a bought plant `active` is this one, it held every
 * morning on a delivery date behind them, and no other rule speaks for a
 * planting that is still only planned.
 *
 * Support is the one supply that keeps the first deadline for the whole of its
 * life, and it is a stated gap rather than a settled answer. It is dated against
 * planting out, which `plantOutDate` answers as one day, and what would close it
 * is the day the plant it holds up stops needing holding. That is a second
 * question about a crop the record does not answer, so nothing here invents one.
 *
 * @param need - The need being dated.
 * @returns The last day the job it feeds can be taken, or null where that job
 *          has no far end this module can read.
 */
function lastUsefulDay(need: SupplyNeed): Date | null {
  return need.supply === 'support' ? null : need.usableUntil;
}

/**
 * When to say it, worked back from when it is needed.
 *
 * @param need - The need being dated.
 * @param at - The instant the pass is running at.
 * @returns The day the task opens, the day the item has to be in hand, and
 *          which of the two deadlines that is.
 */
export function acquisitionDates(need: SupplyNeed, at: Date): AcquisitionDates {
  const opens = addDays(need.neededOn, -ACQUISITION_LEAD_DAYS);
  const beforeTheJobAppears = addDays(need.neededOn, -IN_HAND_LEAD_DAYS);
  if (at.getTime() <= beforeTheJobAppears.getTime()) {
    return { opens, inHandBy: beforeTheJobAppears, whileTheJobStands: false };
  }
  const lastChance = lastUsefulDay(need);
  if (lastChance === null) {
    return { opens, inHandBy: beforeTheJobAppears, whileTheJobStands: false };
  }
  return { opens, inHandBy: lastChance, whileTheJobStands: true };
}
