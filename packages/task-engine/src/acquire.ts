import {
  SOWING_LOOKAHEAD_DAYS,
  WINDOW_BOUNDS_BY_FAMILY,
  addDays,
  mediaForContainer,
  readinessMarkFor,
  type Container,
  type GrowingMedium,
  type SupportRequired,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import type { GenerationContext, ResolvedPlanting } from './context.js';
import { hardeningOffOpens, indoorSowingOpens, nextSowWindow, plantOutDate } from './dates.js';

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

/** The day a sowing could first happen, and the crop field that says so. */
interface SowingStart {
  readonly on: Date;
  readonly field: string;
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
function sowingStarts(context: GenerationContext, crop: CropRecord): readonly SowingStart[] {
  const starts: SowingStart[] = [];
  const outdoor = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  const outdoorWindow =
    outdoor === undefined ? null : nextSowWindow(crop, context.climate, context.at, outdoor);
  if (crop.sowing.propagation_methods.includes('direct_sow') && outdoorWindow !== null) {
    starts.push({
      on: outdoorWindow.opens,
      field: 'sowing.sow_outdoor_weeks_relative_to_last_frost',
    });
  }
  const indoorOpens = crop.sowing.propagation_methods.includes('sow_indoor_transplant')
    ? indoorSowingOpens(context, crop)
    : null;
  if (indoorOpens !== null) {
    starts.push({ on: indoorOpens, field: 'sowing.sow_indoor_weeks_before_transplant' });
  }
  return starts.sort((left, right) => left.on.getTime() - right.on.getTime());
}

/**
 * The next sowing of this crop the gardener could still start, and the field
 * that dates it.
 *
 * The soonest one still ahead, and not simply the soonest. A crop raised both
 * ways gets two chances at the season and missing the first does not cost the
 * seed: on 15 April a Minneapolis gardener is a fortnight past sowing basil
 * under cover and three weeks short of sowing it outdoors, and it is the May
 * date they are still buying seed for. Taking the earlier one would have the
 * product answer a question about a job that can no longer happen.
 *
 * When every start is behind, the latest one is returned, so the sentence that
 * holds the task names the chance most recently missed rather than the first.
 *
 * @param context - The generation context, which carries the clock and the climate.
 * @param crop - The curated record.
 * @returns The date and the field it came from, or null when the record
 *          publishes no offset to count from.
 */
function sowingOpensFor(context: GenerationContext, crop: CropRecord): SowingStart | null {
  const starts = sowingStarts(context, crop);
  const ahead = starts.find((start) => start.on.getTime() >= context.at.getTime());
  return ahead ?? starts[starts.length - 1] ?? null;
}

/** A planting that still has to be started, and whose gardener has not said they are stocked. */
function wantsSupply(item: ResolvedPlanting, supply: SupplyNeed['supply']): boolean {
  return (
    item.planting.status === 'planned' && readinessMarkFor(item.planting, supply) !== 'have_it'
  );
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
 * @param context - The generation context, which carries the clock and the climate.
 * @param group - Every planting of one crop that wants this supply.
 * @param startFor - The day this kind of supply is needed, for one crop.
 * @returns The one need, or null when no planting in the group has a date.
 */
function cropWideNeed(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
  startFor: (context: GenerationContext, crop: CropRecord) => SowingStart | null,
): CropWideNeed | null {
  let earliest: { item: ResolvedPlanting; start: SowingStart } | null = null;
  let plantCount = 0;
  for (const item of group) {
    const start = startFor(context, item.crop);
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
  return needsPerCrop(
    items,
    (item) => item.planting.source === 'seed' && wantsSupply(item, 'seed'),
    (group) => seedNeedFor(context, group),
  );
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
 * @param context - The generation context, which carries the clock and the climate.
 * @param crop - The curated record.
 * @returns The date and the field it came from, or null when the record
 *          publishes no offset to count from.
 */
function finalPositionFor(context: GenerationContext, crop: CropRecord): SowingStart | null {
  const plantOut = plantOutDate(context, crop);
  if (plantOut !== null) {
    return { on: plantOut, field: 'sowing.transplant_weeks_relative_to_last_frost' };
  }
  const outdoor = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (outdoor === undefined) return null;
  const window = nextSowWindow(crop, context.climate, context.at, outdoor);
  if (window === null) return null;
  return { on: window.opens, field: 'sowing.sow_outdoor_weeks_relative_to_last_frost' };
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
 * @param wanted - Which plantings this supply is outstanding for.
 * @param build - How one crop's group becomes a need, or null when it cannot.
 * @returns One need per crop that produced one.
 */
function needsPerCrop(
  items: readonly ResolvedPlanting[],
  wanted: (item: ResolvedPlanting) => boolean,
  build: (group: readonly ResolvedPlanting[]) => SupplyNeed | null,
): readonly SupplyNeed[] {
  const byCrop = new Map<string, ResolvedPlanting[]>();
  for (const item of items) {
    if (!wanted(item)) continue;
    const group = byCrop.get(item.crop.slug) ?? [];
    group.push(item);
    byCrop.set(item.crop.slug, group);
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
    (item) => item.crop.suitability.support_required !== 'none' && wantsSupply(item, 'support'),
    (group) => supportNeedFor(context, group),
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
  return needsPerCrop(
    items,
    (item) => item.planting.source === 'seedling' && wantsSupply(item, 'plant'),
    (group) => plantNeedFor(context, group),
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
  return {
    supply: 'plant',
    item: first,
    neededOn: opens,
    citedField: 'sowing.hardening_off_days',
    plantCount: group.reduce((total, item) => total + item.planting.quantity, 0),
    hardeningDays: Math.round(days.max),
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
 * A container that already records what is in it is a container that is
 * filled. That is a fact the space states about itself rather than an answer to
 * a question, so it is read before the mark is. A container with no volume
 * recorded has no quantity the engine could state, and stating one it does not
 * have is the thing this product never does.
 */
function fillVolume(container: Container): number | null {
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
    const start = sowingOpensFor(context, item.crop);
    const medium = mediumFor(container, item.crop);
    if (start === null || medium === null) continue;
    if (need !== null && start.on.getTime() >= need.neededOn.getTime()) continue;
    need = {
      supply: 'growing_medium',
      item,
      neededOn: start.on,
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
    if (!wantsSupply(item, 'growing_medium')) continue;
    const group = byContainer.get(item.planting.container_id) ?? [];
    group.push(item);
    byContainer.set(item.planting.container_id, group);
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

/** The two dates one need implies: when the task opens, and when it closes. */
export interface AcquisitionDates {
  /** The first day the task is offered: the whole lead time before the need. */
  readonly opens: Date;
  /** The last day the item can arrive and still be there when the job is offered. */
  readonly inHandBy: Date;
}

/**
 * When to say it, worked back from when it is needed.
 *
 * @param neededOn - The day the job that consumes the item opens.
 * @returns The day the task opens and the day the item has to be in hand.
 */
export function acquisitionDates(neededOn: Date): AcquisitionDates {
  return {
    opens: addDays(neededOn, -ACQUISITION_LEAD_DAYS),
    inHandBy: addDays(neededOn, -IN_HAND_LEAD_DAYS),
  };
}
