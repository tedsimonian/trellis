import {
  ACQUISITION_LEAD_DAYS,
  DAYS_PER_WEEK,
  HEADLINE_MAX_CHARS,
  SOWING_LOOKAHEAD_DAYS,
  addDays,
  differenceInDays,
  keepsAnOutdoorSeason,
  lastDayHasPassed,
  containerBaseName,
  allOfGroup,
  containerInASentence,
  hasAPlainName,
  nameWithoutYour,
  isPlot,
  mediaForContainer,
  type Container,
  type GardenSpace,
  type GrowingMedium,
  type SupplyKind,
  type SupportRequired,
} from '@trellis/domain';
import type { CropRecord, CuratedRange } from '@trellis/crop-schema/pure';

import { containerInItsSpace, hasItsOwnName, nameRepeatsInTheGarden } from './container-places.js';
import { namePhrase } from './crop-copy.js';
import { startsFromPlantingStock } from '@trellis/crop-schema/pure';
import { sowingRouteFor } from './sowing/closed-sowing.js';
import { insistedIndoorSowWindow, insistedSowWindow } from './sowing/insisted-sow-window.js';
import {
  passDay,
  resolvePlantings,
  type GenerationContext,
  type ResolvedPlanting,
} from './context.js';
import {
  allYearIn,
  indoorSowWindow,
  lastSowWindowOfTheYear,
  nextSowWindow,
  plantOutDate,
  plantStockWindowFor,
  seasonYearIn,
  type SowWindow,
  plantingSeasonYearIn,
  readyToMoveIndoorsOn,
  seasonQueryIn,
  sowingQueryIn,
  theAutumnFrostHasPassed,
} from './dates.js';
import { endOfTheGrowingSeason, frostCalendarAt } from './frost/frost-anchor.js';
import { hardeningDaysOf, hardeningRunFor } from './hardening/bought-plant-hardening.js';
import { hardeningOffOpens } from './hardening/hardening-opens.js';
import { lastPlantingOutThatCrops } from './late-planting.js';
import { hardensOffIn } from './planting-out.js';
import type { SeedRoute } from './sowing/starting-routes.js';
import { supplyGroupKey, wantsSupply } from './supply.js';
import { windowFor, windowWithinFamilyLimits } from './family-window-limits.js';

export const CONTAINER_NAME_MAX_CHARS = 23;

const ORDINAL_WORDS = [
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
  'eighth',
  'ninth',
  'tenth',
] as const;

export const HARDENING_NAMES_MAX_CHARS = HEADLINE_MAX_CHARS - 'Start hardening off the '.length;

export const IN_HAND_LEAD_DAYS = SOWING_LOOKAHEAD_DAYS;

const ON_THE_DAY_LEAD_DAYS = 0;

const THE_DAY_BEFORE_LEAD_DAYS = 1;

const BOUGHT_PLANT_LIST_LEAD_DAYS = 3;

const PLANT_OUT_FIELD = 'sowing.transplant_weeks_relative_to_last_frost';

function isDatedByThePlantOut(need: SupplyNeed): boolean {
  if (need.citedField !== PLANT_OUT_FIELD) return false;
  return need.supply === 'support' || (need.supply === 'growing_medium' && need.movesInto);
}

function isAPlantThatHardens(need: SupplyNeed): boolean {
  return need.supply === 'plant' && need.hardeningDays !== null;
}

function isWantedOnTheDay(need: SupplyNeed): boolean {
  return need.supply === 'seed' || need.supply === 'plant' || isDatedByThePlantOut(need);
}

function inHandLeadDays(need: SupplyNeed): number {
  if (isAPlantThatHardens(need)) return THE_DAY_BEFORE_LEAD_DAYS;
  return isWantedOnTheDay(need) ? ON_THE_DAY_LEAD_DAYS : IN_HAND_LEAD_DAYS;
}

export type SupplyNeed =
  | {
      readonly supply: 'seed';
      readonly resolved: ResolvedPlanting;
      readonly neededOn: Date;
      readonly usableUntil: Date;
      readonly sowing: SowingFamily;
      readonly citedField: string;
      readonly plantCount: number;
    }
  | {
      readonly supply: 'support';
      readonly resolved: ResolvedPlanting;
      readonly neededOn: Date;
      readonly usableUntil: Date;
      readonly citedField: string;
      readonly plantCount: number;
      readonly supportKind: SupportRequired;
    }
  | {
      readonly supply: 'plant';
      readonly resolved: ResolvedPlanting;
      readonly neededOn: Date;
      readonly usableUntil: Date;
      readonly citedField: string;
      readonly plantCount: number;
      readonly hardeningDays: number | null;
      readonly standsInFor: readonly string[] | null;
    }
  | {
      readonly supply: 'growing_medium';
      readonly resolved: ResolvedPlanting;
      readonly neededOn: Date;
      readonly usableUntil: Date;
      readonly sowing: SowingFamily;
      readonly citedField: string;
      readonly litres: number;
      readonly medium: GrowingMedium;
      readonly containerLabel: string;
      readonly containerName: string;
      readonly containerPlainName: string;
      readonly placeName: string | null;
      readonly movesInto: boolean;
    };

type SowingFamily = 'sow.direct' | 'sow.indoor';

const SOWING_OF_ROUTE: Readonly<Record<SeedRoute, SowingFamily>> = {
  where_it_grows: 'sow.direct',
  under_cover: 'sow.indoor',
};

interface SowingStart {
  readonly family: SowingFamily;
  readonly on: Date;
  readonly field: string;
  readonly closes: Date;
  readonly lastChance: Date;
}

function sowingStarts(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): readonly SowingStart[] {
  const starts = [outdoorStart(context, resolved), indoorStart(context, resolved)].filter(
    (start): start is SowingStart => start !== null,
  );
  return starts.sort((left, right) => left.on.getTime() - right.on.getTime());
}

function directSowingWeeks(
  crop: CropRecord,
): CropRecord['sowing']['sow_outdoor_weeks_relative_to_last_frost'] {
  return crop.sowing.propagation_methods.includes('direct_sow')
    ? crop.sowing.sow_outdoor_weeks_relative_to_last_frost
    : undefined;
}

function outdoorStart(context: GenerationContext, resolved: ResolvedPlanting): SowingStart | null {
  const { crop } = resolved;
  const weeks = directSowingWeeks(crop);
  if (weeks === undefined) return null;
  const next = nextSowWindow(sowingQueryIn(context, crop, weeks), passDay(context));
  if (next !== null) return outdoorStartOf(next, lastOutdoorChance(context, crop, weeks));
  const insisted = insistedSowWindow(context, resolved, weeks);
  return insisted === null ? null : outdoorStartOf(insisted, insisted.closes);
}

function outdoorStartOf(window: SowWindow, lastChance: Date): SowingStart {
  return {
    family: 'sow.direct',
    on: window.opens,
    field: 'sowing.sow_outdoor_weeks_relative_to_last_frost',
    closes: window.closes,
    lastChance,
  };
}

function lastOutdoorChance(
  context: GenerationContext,
  crop: CropRecord,
  weeks: CuratedRange,
): Date {
  return lastSowWindowOfTheYear(sowingQueryIn(context, crop, weeks), passDay(context)).closes;
}

function indoorStart(context: GenerationContext, resolved: ResolvedPlanting): SowingStart | null {
  const { crop } = resolved;
  if (!crop.sowing.propagation_methods.includes('sow_indoor_transplant')) return null;
  const window =
    insistedIndoorSowWindow(context, resolved) ??
    indoorSowWindow(seasonQueryIn(context, crop), seasonYearIn(context, crop));
  if (window === null) return null;
  return {
    family: 'sow.indoor',
    on: window.opens,
    field: 'sowing.sow_indoor_weeks_before_transplant',
    closes: window.closes,
    lastChance: window.closes,
  };
}

function chosenSowingStart(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  starts: readonly SowingStart[],
): SowingStart | undefined {
  const route = sowingRouteFor(context, resolved);
  const routed =
    route === null ? undefined : starts.find((start) => start.family === SOWING_OF_ROUTE[route]);
  const open = starts.find((start) => !lastDayHasPassed(start.lastChance, passDay(context)));
  return routed ?? open ?? starts[starts.length - 1];
}

function sowingOpensFor(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): SowingStart | null {
  const starts = sowingStarts(context, resolved);
  const chosen = chosenSowingStart(context, resolved, starts);
  if (chosen === undefined) return null;
  const lastChance = new Date(Math.max(...starts.map((start) => start.lastChance.getTime())));
  return { ...chosen, lastChance };
}

interface CropWideNeed {
  readonly resolved: ResolvedPlanting;
  readonly start: SowingStart;
  readonly plantCount: number;
}

function cropWideNeed(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
  startFor: (context: GenerationContext, resolved: ResolvedPlanting) => SowingStart | null,
): CropWideNeed | null {
  let earliest: { resolved: ResolvedPlanting; start: SowingStart } | null = null;
  let plantCount = 0;
  for (const resolved of group) {
    const start = startFor(context, resolved);
    if (start === null) continue;
    plantCount += resolved.planting.quantity;
    if (earliest !== null && start.on.getTime() >= earliest.start.on.getTime()) continue;
    earliest = { resolved, start };
  }
  return earliest === null ? null : { ...earliest, plantCount };
}

export function seedNeeds(
  context: GenerationContext,
  resolvedPlantings: readonly ResolvedPlanting[],
): readonly SupplyNeed[] {
  return needsPerCrop(resolvedPlantings, 'seed', (group) => seedNeedFor(context, group));
}

function seedNeedFor(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): SupplyNeed | null {
  const need = cropWideNeed(context, group, sowingOpensFor);
  if (need === null) return null;
  return {
    supply: 'seed',
    resolved: need.resolved,
    neededOn: need.start.on,
    usableUntil: need.start.closes,
    sowing: need.start.family,
    citedField: need.start.field,
    plantCount: need.plantCount,
  };
}

function hardeningDaysLeft(context: GenerationContext, resolved: ResolvedPlanting): number | null {
  const run = hardeningRunFor(context, resolved);
  const done = resolved.planting.hardening_off_days_done;
  if (run === null || done === 0 || !hardensOffIn(context.space.exposure)) return null;
  return Math.max(0, run.length - done);
}

function plantOutAfterHardening(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): Date | null {
  const plantOut = plantOutDate(context, resolved);
  const daysLeft = hardeningDaysLeft(context, resolved);
  if (plantOut === null || daysLeft === null) return plantOut;
  const hardened = addDays(passDay(context), daysLeft);
  return hardened.getTime() > plantOut.getTime() ? hardened : plantOut;
}

function finalPositionFor(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): SowingStart | null {
  const { crop } = resolved;
  const plantOut = plantOutAfterHardening(context, resolved);
  if (plantOut !== null) {
    return {
      family: 'sow.direct',
      on: plantOut,
      field: PLANT_OUT_FIELD,
      closes: lastPlantingOutOfTheSeason(context, resolved),
      lastChance: lastPlantingOutOfTheSeason(context, resolved),
    };
  }
  const outdoor = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (outdoor === undefined) return null;
  const window = nextSowWindow(sowingQueryIn(context, crop, outdoor), passDay(context));
  if (window === null) return null;
  return {
    family: 'sow.direct',
    on: window.opens,
    field: 'sowing.sow_outdoor_weeks_relative_to_last_frost',
    closes: window.closes,
    lastChance: window.closes,
  };
}

function needsPerCrop(
  resolvedPlantings: readonly ResolvedPlanting[],
  supply: SupplyKind,
  build: (group: readonly ResolvedPlanting[]) => SupplyNeed | null,
  alsoWanted: (resolved: ResolvedPlanting) => boolean = () => true,
): readonly SupplyNeed[] {
  const byCrop = new Map<string, ResolvedPlanting[]>();
  for (const resolved of resolvedPlantings) {
    if (!wantsSupply(resolved, supply) || !alsoWanted(resolved)) continue;
    const key = supplyGroupKey(resolved.planting, supply);
    const group = byCrop.get(key) ?? [];
    group.push(resolved);
    byCrop.set(key, group);
  }

  const needs: SupplyNeed[] = [];
  for (const group of byCrop.values()) {
    const need = build(group);
    if (need !== null) needs.push(need);
  }
  return needs;
}

function supportNeeds(
  context: GenerationContext,
  resolvedPlantings: readonly ResolvedPlanting[],
  cropsThisYear: (resolved: ResolvedPlanting) => boolean,
): readonly SupplyNeed[] {
  return needsPerCrop(
    resolvedPlantings,
    'support',
    (group) => supportNeedFor(context, group),
    (resolved) =>
      resolved.crop.suitability.support_required !== 'none' &&
      cropsThisYear(resolved) &&
      !hasSeenItsLastFrost(context, resolved),
  );
}

function hasSeenItsLastFrost(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  return resolved.planting.status === 'active' && theAutumnFrostHasPassed(context, resolved.crop);
}

function supportNeedFor(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): SupplyNeed | null {
  const need = cropWideNeed(context, group, finalPositionFor);
  if (need === null) return null;
  return {
    supply: 'support',
    resolved: need.resolved,
    neededOn: need.start.on,
    usableUntil: need.start.lastChance,
    citedField: need.start.field,
    plantCount: need.plantCount,
    supportKind: need.resolved.crop.suitability.support_required,
  };
}

function plantNeeds(
  context: GenerationContext,
  resolvedPlantings: readonly ResolvedPlanting[],
): readonly SupplyNeed[] {
  return needsPerCrop(resolvedPlantings, 'plant', (group) => plantNeedFor(context, group));
}

function lastPlantingOutOfTheSeason(context: GenerationContext, resolved: ResolvedPlanting): Date {
  const year = plantingSeasonYearIn(context, resolved);
  return (
    lastPlantingOutThatCrops(seasonQueryIn(context, resolved.crop), year) ??
    endOfTheGrowingSeason(frostCalendarAt(context.climate, context.space), year)
  );
}

export function plantNeedFor(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): SupplyNeed | null {
  const first = group[0];
  if (first === undefined) return null;
  const plantCount = group.reduce((total, resolved) => total + resolved.planting.quantity, 0);
  if (startsFromPlantingStock(first.crop)) return plantNeedForStock(context, first, plantCount);
  return keepsAnOutdoorSeason(context.space)
    ? plantNeedOutdoors(context, first, plantCount)
    : plantNeedIndoors(context, first, plantCount);
}

function plantNeedForStock(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  plantCount: number,
): SupplyNeed | null {
  const window = plantStockWindowFor(seasonQueryIn(context, resolved.crop), passDay(context));
  if (window === null) return null;
  const citedField =
    resolved.crop.sowing.plant_weeks_relative_to_first_frost === undefined
      ? 'sowing.plant_weeks_relative_to_last_frost'
      : 'sowing.plant_weeks_relative_to_first_frost';
  return {
    supply: 'plant',
    resolved,
    neededOn: window.opens,
    usableUntil: window.closes,
    citedField,
    plantCount,
    hardeningDays: null,
    standsInFor: null,
  };
}

function plantNeededOn(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  firstDayOutside: Date,
  hardeningDays: number | null,
): Date {
  return hardeningDays === null
    ? (plantOutDate(context, resolved) ?? firstDayOutside)
    : firstDayOutside;
}

function plantUsableUntil(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  hardeningDays: number | null,
): Date {
  return addDays(lastPlantingOutOfTheSeason(context, resolved), -(hardeningDays ?? 0));
}

function plantNeedOutdoors(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  plantCount: number,
): SupplyNeed | null {
  const opens = hardeningOffOpens(context, resolved);
  const days = hardeningDaysOf(context, resolved);
  if (opens === null || days === null) return null;
  const run = hardensOffIn(context.space.exposure) ? days : null;
  return {
    supply: 'plant',
    resolved,
    neededOn: plantNeededOn(context, resolved, opens, run),
    usableUntil: plantUsableUntil(context, resolved, run),
    citedField: 'sowing.hardening_off_days',
    plantCount,
    hardeningDays: run,
    standsInFor: null,
  };
}

function plantNeedIndoors(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  plantCount: number,
): SupplyNeed {
  const year = allYearIn(passDay(context).getUTCFullYear());
  return {
    supply: 'plant',
    resolved,
    neededOn: year.opens,
    usableUntil: year.closes,
    citedField: 'sowing.propagation_methods',
    plantCount,
    hardeningDays: null,
    standsInFor: null,
  };
}

function mediumFor(container: Container, crop: CropRecord): GrowingMedium | null {
  const obtainable = mediaForContainer(container.kind, crop.medium.media).filter(
    (medium) => medium !== 'garden_soil',
  );
  return obtainable[0] ?? null;
}

/**
 * Reports whether a container needs mix bought to fill it. Open ground and a raised bed are one
 * kind, so a plot nobody has answered may be ground, which needs nothing bought. A planter nobody
 * has answered is read as empty.
 */
function needsFilling(container: Container): boolean {
  return isPlot(container.kind)
    ? container.already_filled === false
    : container.already_filled !== true;
}

function fillVolume(container: Container): number | null {
  if (!needsFilling(container)) return null;
  if (container.growing_medium !== undefined) return null;
  if (container.volume_l === undefined) return null;
  return container.volume_l * container.quantity;
}

function plural(container: Container): string {
  return container.quantity === 1 ? '' : 's';
}

function isNumberedGroup(container: Container): boolean {
  return container.quantity > 1 && hasAPlainName(container) && hasItsOwnName(container);
}

function allOf(container: Container): string {
  const label = containerInASentence(container);
  const base = containerBaseName(container);
  if (isNumberedGroup(container)) {
    return `${allOfGroup(container.quantity, base)} in ${nameWithoutYour(container)}`;
  }
  return hasItsOwnName(container) ? label : `${label}${plural(container)}`;
}

function nameInAHeadline(container: Container, group: readonly ResolvedPlanting[]): string {
  const label = containerInASentence(container);
  const named = hasItsOwnName(container) && !isNumberedGroup(container);
  if (named && label.length <= CONTAINER_NAME_MAX_CHARS) return label;
  return nameByCrops(container, group);
}

function nameByCrops(container: Container, group: readonly ResolvedPlanting[]): string {
  const base = containerBaseName(container);
  const crops = namePhrase([...new Set(group.map((resolved) => resolved.crop.common_name))]);
  const byCrops = `the ${crops} ${base}${plural(container)}`;
  return byCrops.length <= CONTAINER_NAME_MAX_CHARS ? byCrops : `your ${base}${plural(container)}`;
}

interface FilledContainer {
  readonly container: Container;
  readonly group: readonly ResolvedPlanting[];
  readonly headlineName: string;
}

interface ContainerWords {
  readonly containerLabel: string;
  readonly containerName: string;
  readonly containerPlainName: string;
  readonly placeName: string | null;
}

function filledContainers(
  space: GardenSpace,
  groups: ReadonlyMap<string, readonly ResolvedPlanting[]>,
): readonly FilledContainer[] {
  const filled: FilledContainer[] = [];
  for (const container of space.containers) {
    const group = groups.get(container.id);
    if (group === undefined || fillVolume(container) === null) continue;
    filled.push({ container, group, headlineName: nameInAHeadline(container, group) });
  }
  return filled.map((one) => withDistinctHeadline(one, filled));
}

function withDistinctHeadline(
  one: FilledContainer,
  filled: readonly FilledContainer[],
): FilledContainer {
  const label = containerInASentence(one.container);
  const collides = filled.some((other) => other !== one && other.headlineName === one.headlineName);
  return collides && isNumberedGroup(one.container) && label.length <= CONTAINER_NAME_MAX_CHARS
    ? { ...one, headlineName: label }
    : one;
}

function waitingForMedium(
  resolvedPlantings: readonly ResolvedPlanting[],
): ReadonlyMap<string, readonly ResolvedPlanting[]> {
  const byContainer = new Map<string, ResolvedPlanting[]>();
  for (const resolved of resolvedPlantings) {
    if (!wantsSupply(resolved, 'growing_medium')) continue;
    const key = supplyGroupKey(resolved.planting, 'growing_medium');
    byContainer.set(key, [...(byContainer.get(key) ?? []), resolved]);
  }
  return byContainer;
}

function headlineNamesInOtherSpaces(context: GenerationContext): ReadonlySet<string> {
  const names = new Set<string>();
  for (const other of context.otherSpaces ?? []) {
    const resolvedPlantings = resolvePlantings({
      ...context,
      space: other.space,
      crops: other.crops,
    });
    for (const filled of filledContainers(other.space, waitingForMedium(resolvedPlantings))) {
      names.add(filled.headlineName);
    }
  }
  return names;
}

function ordinalLabel(filled: FilledContainer, position: number): string {
  const { container } = filled;
  const ordinal = ORDINAL_WORDS[position];
  const base = containerBaseName(container);
  return ordinal === undefined ? allOf(container) : `your ${ordinal} ${base}${plural(container)}`;
}

function wordsFor(
  filled: FilledContainer,
  alike: readonly FilledContainer[],
  place: string | null,
): ContainerWords {
  const { container, headlineName } = filled;
  const label =
    alike.length > 1 && !hasItsOwnName(container)
      ? ordinalLabel(filled, alike.indexOf(filled))
      : allOf(container);
  return {
    containerLabel: place === null ? label : containerInItsSpace(place, label),
    containerName: headlineName,
    containerPlainName: `your ${containerBaseName(container)}${plural(container)}`,
    placeName: place,
  };
}

function containerWordsIn(context: GenerationContext, filled: readonly FilledContainer[]) {
  const elsewhere = headlineNamesInOtherSpaces(context);
  return new Map(
    filled.map((one) => {
      const alike = filled.filter((other) => other.headlineName === one.headlineName);
      const repeats =
        elsewhere.has(one.headlineName) || nameRepeatsInTheGarden(context, one.container);
      const place = repeats ? context.space.name : null;
      return [one.container.id, wordsFor(one, alike, place)] as const;
    }),
  );
}

interface MediumOpening {
  readonly start: SowingStart;
  readonly movesInto: boolean;
}

function grownMoveFor(context: GenerationContext, resolved: ResolvedPlanting): SowingStart {
  const today = passDay(context);
  const ready = readyToMoveIndoorsOn(resolved);
  const on = ready ?? today;
  const { closes } = allYearIn(Math.max(on.getUTCFullYear(), today.getUTCFullYear()));
  return {
    family: 'sow.direct',
    on,
    field:
      ready === null ? 'sowing.propagation_methods' : 'sowing.sow_indoor_weeks_before_transplant',
    closes,
    lastChance: closes,
  };
}

function allYearMoveFor(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): SowingStart | null {
  return resolved.planting.status === 'active' ? grownMoveFor(context, resolved) : null;
}

function outdoorMoveFor(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  sowing: SowingStart | null,
): SowingStart | null {
  const startsUnderCover = resolved.planting.status === 'active' || sowing?.family === 'sow.indoor';
  return startsUnderCover ? finalPositionFor(context, resolved) : null;
}

function movesIntoTheContainer(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  sowing: SowingStart | null,
): SowingStart | null {
  return keepsAnOutdoorSeason(context.space)
    ? outdoorMoveFor(context, resolved, sowing)
    : allYearMoveFor(context, resolved);
}

function mediumOpeningFor(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): MediumOpening | null {
  const sowing = sowingOpensFor(context, resolved);
  const move = movesIntoTheContainer(context, resolved, sowing);
  if (move !== null) return { start: move, movesInto: true };
  return sowing === null ? null : { start: sowing, movesInto: false };
}

function mediumNeedOf(
  context: GenerationContext,
  container: Container,
  resolved: ResolvedPlanting,
  figures: Pick<SupplyNeed & { supply: 'growing_medium' }, 'litres'> & ContainerWords,
): SupplyNeed | null {
  const opening = mediumOpeningFor(context, resolved);
  const medium = mediumFor(container, resolved.crop);
  if (opening === null || medium === null) return null;
  const { start, movesInto } = opening;
  return {
    supply: 'growing_medium',
    resolved,
    neededOn: start.on,
    usableUntil: start.closes,
    sowing: start.family,
    citedField: start.field,
    medium,
    ...figures,
    movesInto,
  };
}

function earlierNeed(left: SupplyNeed | null, right: SupplyNeed | null): SupplyNeed | null {
  if (left === null) return right;
  if (right === null) return left;
  return right.neededOn.getTime() < left.neededOn.getTime() ? right : left;
}

function mediumNeedFor(
  context: GenerationContext,
  container: Container,
  group: readonly ResolvedPlanting[],
  words: ContainerWords,
): SupplyNeed | null {
  const litres = fillVolume(container);
  if (litres === null) return null;
  return group
    .map((resolved) => mediumNeedOf(context, container, resolved, { litres, ...words }))
    .reduce(earlierNeed, null);
}

function growingMediumNeeds(
  context: GenerationContext,
  resolvedPlantings: readonly ResolvedPlanting[],
): readonly SupplyNeed[] {
  const filled = filledContainers(context.space, waitingForMedium(resolvedPlantings));
  const words = containerWordsIn(context, filled);
  const needs: SupplyNeed[] = [];
  for (const { container, group } of filled) {
    const containerWords = words.get(container.id);
    const need =
      containerWords === undefined
        ? null
        : mediumNeedFor(context, container, group, containerWords);
    if (need !== null) needs.push(need);
  }
  return needs;
}

export function collectSupplyNeeds(
  context: GenerationContext,
  resolvedPlantings: readonly ResolvedPlanting[],
  cropsThisYear: (resolved: ResolvedPlanting) => boolean,
): readonly SupplyNeed[] {
  return [
    ...seedNeeds(context, resolvedPlantings),
    ...plantNeeds(context, resolvedPlantings),
    ...growingMediumNeeds(context, resolvedPlantings),
    ...supportNeeds(context, resolvedPlantings, cropsThisYear),
  ];
}

export interface AcquisitionDates {
  readonly opens: Date;
  readonly inHandBy: Date;
  readonly whileTheJobStands: boolean;
}

export function acquisitionLeadDays(need: SupplyNeed): number {
  if (need.supply === 'plant') return BOUGHT_PLANT_LIST_LEAD_DAYS;
  return need.supply === 'support' && isDatedByThePlantOut(need)
    ? IN_HAND_LEAD_DAYS
    : ACQUISITION_LEAD_DAYS;
}

function listIsBeforeTheJob(need: SupplyNeed, at: Date, beforeTheJobAppears: Date): boolean {
  return need.supply === 'plant'
    ? at.getTime() < need.neededOn.getTime()
    : at.getTime() <= beforeTheJobAppears.getTime();
}

export function acquisitionDates(need: SupplyNeed, at: Date): AcquisitionDates {
  const opens = addDays(need.neededOn, -acquisitionLeadDays(need));
  const beforeTheJobAppears = addDays(need.neededOn, -inHandLeadDays(need));
  if (listIsBeforeTheJob(need, at, beforeTheJobAppears)) {
    return { opens, inHandBy: beforeTheJobAppears, whileTheJobStands: false };
  }
  return { opens, inHandBy: openJobLastDay(need, at), whileTheJobStands: true };
}

export function isDatedByTheMove(need: SupplyNeed): boolean {
  return (need.supply === 'growing_medium' && need.movesInto) || isDatedByThePlantOut(need);
}

function moveLastDay(need: SupplyNeed, at: Date): Date {
  const lastDay =
    at.getTime() < need.neededOn.getTime()
      ? need.neededOn
      : addDays(windowFor('transplant', at, DAYS_PER_WEEK).end, -1);
  return new Date(Math.min(lastDay.getTime(), need.usableUntil.getTime()));
}

function openJobLastDay(need: SupplyNeed, at: Date): Date {
  if (isDatedByTheMove(need)) return moveLastDay(need, at);
  if (need.supply !== 'seed' && need.supply !== 'growing_medium') return need.usableUntil;
  const start = new Date(Math.max(at.getTime(), need.neededOn.getTime()));
  const requestedDays = Math.max(1, differenceInDays(start, need.usableUntil));
  const job = windowWithinFamilyLimits(need.sowing, start, requestedDays, need.usableUntil);
  return addDays(job.end, -1);
}
