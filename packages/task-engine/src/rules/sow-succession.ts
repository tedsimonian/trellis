import { type CropRecord, type CuratedRange } from '@trellis/crop-schema/pure';
import {
  addDays,
  frostRegimeOf,
  differenceInDays,
  formatIsoDate,
  lastDayHasPassed,
  parseIsoDate,
  takesRoom,
  type Planting,
} from '@trellis/domain';
import { capacityFor } from '../capacity.js';
import { type GenerationContext, type ResolvedPlanting, passDay } from '../context.js';
import {
  daysFromSowingToHarvest,
  frostAnchoredWindow,
  lastOutdoorSowingWindow,
  lastSowingThatMatures,
  seasonQueryIn,
  seasonYearIn,
  sowingQueryIn,
} from '../dates.js';
import { frostThatEndsTheCrop } from '../frost-anchor.js';
import { windowWithinFamilyLimits } from '../family-window-limits.js';
import {
  type Builder,
  type HoldDecision,
  containerLabel,
  containerOf,
  hold,
  push,
} from './builder.js';
import { sowingHeatHold } from './sowing-heat.js';

interface SuccessionChain {
  readonly speaker: string | null;
  readonly lastSownOn: Date | null;
  readonly awaitingSowing: boolean;
}

function actualSowingDate(planting: Planting): Date | null {
  if (planting.status === 'planned' || planting.started_on === undefined) return null;
  return parseIsoDate(planting.started_on);
}

interface SownBatch {
  readonly planting: Planting;
  readonly sownOn: Date;
}

function sownBatchesOf(batches: readonly Planting[]): SownBatch[] {
  return batches.flatMap((planting) => {
    const sownOn = actualSowingDate(planting);
    return sownOn === null ? [] : [{ planting, sownOn }];
  });
}

function latestSown(batches: readonly Planting[]): SownBatch | null {
  return sownBatchesOf(batches).reduce<SownBatch | null>(
    (latest, batch) =>
      latest !== null && latest.sownOn.getTime() >= batch.sownOn.getTime() ? latest : batch,
    null,
  );
}

function speakerOf(latest: SownBatch | null, batches: readonly Planting[]): string | null {
  if (latest !== null) return latest.planting.id;
  return batches[0]?.id ?? null;
}

function successionChain(context: GenerationContext, cropSlug: string): SuccessionChain {
  const batches = context.space.plantings.filter((planting) => planting.crop_slug === cropSlug);
  const latest = latestSown(batches);
  return {
    speaker: speakerOf(latest, batches),
    lastSownOn: latest?.sownOn ?? null,
    awaitingSowing: batches.some((planting) => planting.status === 'planned'),
  };
}

interface SuccessionFacts {
  readonly sownOn: Date;
  readonly due: Date;
  readonly frost: Date | null;
  readonly maturesInTime: Date | null;
  readonly opens: Date;
  readonly lastSeasonClosed: Date;
  readonly closes: Date;
  readonly intervalDays: number;
}

function earlierOf(maturesInTime: Date | null, windowCloses: Date): Date {
  if (maturesInTime === null) return new Date(windowCloses);
  return maturesInTime.getTime() < windowCloses.getTime() ? maturesInTime : new Date(windowCloses);
}

function successionFacts(
  context: GenerationContext,
  crop: CropRecord,
  sownOn: Date,
): SuccessionFacts | null {
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  const interval = crop.sowing.succession_interval_days;
  if (weeks === undefined || interval === undefined) return null;
  if (daysFromSowingToHarvest(crop) === null) return null;
  const year = successionYear(context, crop, weeks);
  const maturesInTime = lastSowingThatMatures(seasonQueryIn(context, crop), year);

  const windowCloses = lastOutdoorSowingWindow(sowingQueryIn(context, crop, weeks), year).closes;
  const frost = frostThatEndsTheCrop(
    context.climate,
    frostRegimeOf(context.space),
    year,
    crop.suitability.frost_tolerance,
  );
  return {
    sownOn,
    due: addDays(sownOn, interval.max),
    frost,
    maturesInTime,
    opens: frostAnchoredWindow(sowingQueryIn(context, crop, weeks), year).opens,
    lastSeasonClosed: lastOutdoorSowingWindow(sowingQueryIn(context, crop, weeks), year - 1).closes,
    closes: earlierOf(maturesInTime, windowCloses),
    intervalDays: interval.max,
  };
}

function successionYear(context: GenerationContext, crop: CropRecord, weeks: CuratedRange): number {
  const season = seasonYearIn(context, crop);
  const today = passDay(context);
  const calendarYear = today.getUTCFullYear();
  if (season <= calendarYear) return season;
  const opens = frostAnchoredWindow(sowingQueryIn(context, crop, weeks), season).opens;
  return opens.getTime() <= today.getTime() ? season : calendarYear;
}

function chainEnd(facts: SuccessionFacts): string {
  return facts.frost !== null &&
    facts.maturesInTime !== null &&
    facts.closes.getTime() === facts.maturesInTime.getTime()
    ? `${formatIsoDate(facts.closes)}, the last day a sowing could still be picked before the frost on ${formatIsoDate(facts.frost)}`
    : `${formatIsoDate(facts.closes)}, when the outdoor sowing window for this crop closes`;
}

function sowingTodayStill(facts: SuccessionFacts): string {
  return facts.frost === null
    ? `a sowing today still falls before ${chainEnd(facts)}`
    : `a sowing today still reaches picking before ${formatIsoDate(facts.frost)}`;
}

function successionWindowHold(context: GenerationContext, facts: SuccessionFacts): string | null {
  if (lastDayHasPassed(facts.closes, passDay(context))) {
    return `sowing this crop again stopped for the season on ${chainEnd(facts)}`;
  }
  if (passDay(context).getTime() < facts.opens.getTime()) {
    return `this year's outdoor sowing window for this crop opens on ${formatIsoDate(facts.opens)}`;
  }
  return sownBeforeLastSeasonClosed(facts);
}

function sownBeforeLastSeasonClosed(facts: SuccessionFacts): string | null {
  if (facts.lastSeasonClosed.getTime() >= facts.opens.getTime()) return null;
  if (facts.sownOn.getTime() > facts.lastSeasonClosed.getTime()) return null;
  return `the last sowing went in before last year's outdoor sowing window closed on ${formatIsoDate(facts.lastSeasonClosed)}`;
}

function successionHold(context: GenerationContext, facts: SuccessionFacts): string | null {
  const windowHold = successionWindowHold(context, facts);
  if (windowHold !== null) return windowHold;
  if (facts.due.getTime() > facts.closes.getTime()) {
    return `the next sowing would fall on ${formatIsoDate(facts.due)}, after ${chainEnd(facts)}`;
  }
  if (passDay(context).getTime() < facts.due.getTime()) {
    return `the next sowing falls due on ${formatIsoDate(facts.due)}, ${String(facts.intervalDays)} days after the last one went in`;
  }
  return null;
}

function isSownInIntervals(context: GenerationContext, crop: CropRecord): boolean {
  return context.space.exposure === 'outdoor' && crop.sowing.succession_habit === 'interval';
}

function chainSpokenFor(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): SuccessionChain | null {
  if (!isSownInIntervals(context, resolved.crop)) return null;
  const chain = successionChain(context, resolved.crop.slug);
  return chain.speaker === resolved.planting.id ? chain : null;
}

export function ruleSowSuccession(builder: Builder, resolved: ResolvedPlanting): void {
  const chain = chainSpokenFor(builder.context, resolved);
  if (chain === null) return;

  if (chain.awaitingSowing) {
    hold(
      builder,
      'sow.succession',
      resolved,
      'a sowing of this crop is already on the list, and the next one is counted from the day it goes in',
    );
    return;
  }
  if (chain.lastSownOn === null) {
    hold(
      builder,
      'sow.succession',
      resolved,
      'no sowing of this crop has been confirmed yet, so there is no date to count the next one from',
    );
    return;
  }
  offerSuccession(builder, resolved, chain.lastSownOn);
}

function successionHeld(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  facts: SuccessionFacts,
): HoldDecision | null {
  const reason = successionHold(context, facts);
  if (reason !== null) return { reason, note: null, said: null };
  return sowingHeatHold(context, resolved.crop) ?? successionRoomHold(context, resolved);
}

function successionRoomHold(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): HoldDecision | null {
  const { crop, planting } = resolved;
  const container = containerOf(context, planting);
  if (container === undefined) return null;
  const sharing = context.space.plantings.filter(
    (one) => one.container_id === container.id && takesRoom(one),
  );
  const room = capacityFor({ container, crop, sharing: sharing.length + 1 }).count;
  const batches = sharing.filter((one) => one.crop_slug === planting.crop_slug);
  const biggest = Math.max(planting.quantity, ...batches.map((one) => one.quantity));
  if (biggest <= room) return null;
  return {
    reason: `another batch would leave room for ${String(room)} plants each in ${containerLabel(context, container.id)}, and a batch has ${String(biggest)}`,
    note: null,
    said: null,
  };
}

function offerSuccession(builder: Builder, resolved: ResolvedPlanting, sownOn: Date): void {
  const { context } = builder;
  const facts = successionFacts(context, resolved.crop, sownOn);
  if (facts === null) return;

  const held = successionHeld(context, resolved, facts);
  if (held !== null) {
    hold(builder, 'sow.succession', resolved, held.reason, { said: held.said });
    return;
  }
  pushSowSuccession(builder, resolved, facts);
}

function pushSowSuccession(
  builder: Builder,
  resolved: ResolvedPlanting,
  facts: SuccessionFacts,
): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  const { intervalDays, closes } = facts;

  const bounds = windowWithinFamilyLimits('sow.succession', passDay(context), intervalDays, closes);

  push(builder, {
    planting_id: planting.id,
    family: 'sow.succession',
    rule_id: 'sow.succession.next_batch',
    template_id: 'sow.succession.next_batch',
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      sow_depth: crop.sowing.sow_depth_mm.min,
      days_since_last_sowing: differenceInDays(facts.sownOn, passDay(context)),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    window_clamped_to_band: bounds.clamped,
    justification: {
      crop_fields: [
        'sowing.succession_habit',
        'sowing.succession_interval_days',
        'sowing.sow_outdoor_weeks_relative_to_last_frost',
        'sowing.days_to_maturity',
        'sowing.sow_depth_mm',
      ],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: `the last sowing of this crop went in on ${formatIsoDate(facts.sownOn)} and ${sowingTodayStill(facts)}`,
    },
  });
}
