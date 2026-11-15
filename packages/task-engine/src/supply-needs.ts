import {
  ACQUISITION_LEAD_DAYS,
  DAYS_PER_WEEK,
  SOWING_LOOKAHEAD_DAYS,
  addDays,
  calendarOf,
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

import { containerInItsSpace, nameRepeatsInTheGarden } from './container-places.js';
import { namePhrase } from './crop-copy.js';
import { sowingRouteFor } from './closed-sowing.js';
import { insistedIndoorSowWindow, insistedSowWindow } from './insisted-sow-window.js';
import {
  passDay,
  resolvePlantings,
  type GenerationContext,
  type ResolvedPlanting,
} from './context.js';
import {
  allYearIn,
  hardeningOffOpens,
  indoorSowWindow,
  lastSowWindowOfTheYear,
  nextSowWindow,
  plantOutDate,
  seasonYearIn,
  type SowWindow,
  plantingSeasonYearIn,
  readyToMoveIndoorsOn,
  seasonQueryIn,
  sowingQueryIn,
  theAutumnFrostHasPassed,
} from './dates.js';
import { endOfTheGrowingSeason } from './frost-anchor.js';
import { hardeningDaysOf, hardeningRunFor } from './bought-plant-hardening.js';
import { lastPlantingOutThatCrops } from './late-planting.js';
import { hardensOffIn } from './planting-out.js';
import type { SeedRoute } from './starting-routes.js';
import { supplyGroupKey, wantsSupply } from './supply.js';
import { windowFor, windowWithinBand } from './window-band.js';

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

export const HARDENING_NAMES_MAX_CHARS = 24;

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
      readonly item: ResolvedPlanting;
      readonly neededOn: Date;
      readonly usableUntil: Date;
      readonly sowing: SowingFamily;
      readonly citedField: string;
      readonly plantCount: number;
    }
  | {
      readonly supply: 'support';
      readonly item: ResolvedPlanting;
      readonly neededOn: Date;
      readonly usableUntil: Date;
      readonly citedField: string;
      readonly plantCount: number;
      readonly supportKind: SupportRequired;
    }
  | {
      readonly supply: 'plant';
      readonly item: ResolvedPlanting;
      readonly neededOn: Date;
      readonly usableUntil: Date;
      readonly citedField: string;
      readonly plantCount: number;
      readonly hardeningDays: number | null;
      readonly standsInFor: readonly string[] | null;
    }
  | {
      readonly supply: 'growing_medium';
      readonly item: ResolvedPlanting;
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

function sowingStarts(context: GenerationContext, item: ResolvedPlanting): readonly SowingStart[] {
  const starts = [outdoorStart(context, item), indoorStart(context, item)].filter(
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

function outdoorStart(context: GenerationContext, item: ResolvedPlanting): SowingStart | null {
  const { crop } = item;
  const weeks = directSowingWeeks(crop);
  if (weeks === undefined) return null;
  const next = nextSowWindow(sowingQueryIn(context, crop, weeks), passDay(context));
  if (next !== null) return outdoorStartOf(next, lastOutdoorChance(context, crop, weeks));
  const insisted = insistedSowWindow(context, item, weeks);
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

function indoorStart(context: GenerationContext, item: ResolvedPlanting): SowingStart | null {
  const { crop } = item;
  if (!crop.sowing.propagation_methods.includes('sow_indoor_transplant')) return null;
  const window =
    insistedIndoorSowWindow(context, item) ??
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

function sowingOpensFor(context: GenerationContext, item: ResolvedPlanting): SowingStart | null {
  const starts = sowingStarts(context, item);
  const route = sowingRouteFor(context, item);
  const routed =
    route === null ? undefined : starts.find((start) => start.family === SOWING_OF_ROUTE[route]);
  const open = starts.find((start) => !lastDayHasPassed(start.lastChance, passDay(context)));
  const chosen = routed ?? open ?? starts[starts.length - 1];
  if (chosen === undefined) return null;
  const lastChance = new Date(Math.max(...starts.map((start) => start.lastChance.getTime())));
  return { ...chosen, lastChance };
}

interface CropWideNeed {
  readonly item: ResolvedPlanting;
  readonly start: SowingStart;
  readonly plantCount: number;
}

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
    plantCount += item.planting.quantity;
    if (earliest !== null && start.on.getTime() >= earliest.start.on.getTime()) continue;
    earliest = { item, start };
  }
  return earliest === null ? null : { ...earliest, plantCount };
}

export function seedNeeds(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
): readonly SupplyNeed[] {
  return needsPerCrop(items, 'seed', (group) => seedNeedFor(context, group));
}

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
    usableUntil: need.start.closes,
    sowing: need.start.family,
    citedField: need.start.field,
    plantCount: need.plantCount,
  };
}

function hardeningDaysLeft(context: GenerationContext, item: ResolvedPlanting): number | null {
  const run = hardeningRunFor(context, item);
  const done = item.planting.hardening_off_days_done;
  if (run === null || done === 0 || !hardensOffIn(context.space.exposure)) return null;
  return Math.max(0, run.length - done);
}

function plantOutAfterHardening(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const plantOut = plantOutDate(context, item);
  const daysLeft = hardeningDaysLeft(context, item);
  if (plantOut === null || daysLeft === null) return plantOut;
  const hardened = addDays(passDay(context), daysLeft);
  return hardened.getTime() > plantOut.getTime() ? hardened : plantOut;
}

function finalPositionFor(context: GenerationContext, item: ResolvedPlanting): SowingStart | null {
  const { crop } = item;
  const plantOut = plantOutAfterHardening(context, item);
  if (plantOut !== null) {
    return {
      family: 'sow.direct',
      on: plantOut,
      field: PLANT_OUT_FIELD,
      closes: lastPlantingOutOfTheSeason(context, item),
      lastChance: lastPlantingOutOfTheSeason(context, item),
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
  items: readonly ResolvedPlanting[],
  supply: SupplyKind,
  build: (group: readonly ResolvedPlanting[]) => SupplyNeed | null,
  alsoWanted: (item: ResolvedPlanting) => boolean = () => true,
): readonly SupplyNeed[] {
  const byCrop = new Map<string, ResolvedPlanting[]>();
  for (const item of items) {
    if (!wantsSupply(item.crop, item.planting, supply) || !alsoWanted(item)) continue;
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

function supportNeeds(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
  cropsThisYear: (item: ResolvedPlanting) => boolean,
): readonly SupplyNeed[] {
  return needsPerCrop(
    items,
    'support',
    (group) => supportNeedFor(context, group),
    (item) =>
      item.crop.suitability.support_required !== 'none' &&
      cropsThisYear(item) &&
      !hasSeenItsLastFrost(context, item),
  );
}

function hasSeenItsLastFrost(context: GenerationContext, item: ResolvedPlanting): boolean {
  return item.planting.status === 'active' && theAutumnFrostHasPassed(context, item.crop);
}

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
    usableUntil: need.start.lastChance,
    citedField: need.start.field,
    plantCount: need.plantCount,
    supportKind: need.item.crop.suitability.support_required,
  };
}

function plantNeeds(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
): readonly SupplyNeed[] {
  return needsPerCrop(items, 'plant', (group) => plantNeedFor(context, group));
}

function lastPlantingOutOfTheSeason(context: GenerationContext, item: ResolvedPlanting): Date {
  const year = plantingSeasonYearIn(context, item);
  return (
    lastPlantingOutThatCrops(context, item.crop, year) ??
    endOfTheGrowingSeason(context.climate, calendarOf(context.space), year)
  );
}

export function plantNeedFor(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): SupplyNeed | null {
  const first = group[0];
  if (first === undefined) return null;
  const plantCount = group.reduce((total, item) => total + item.planting.quantity, 0);
  return keepsAnOutdoorSeason(context.space)
    ? plantNeedOutdoors(context, first, plantCount)
    : plantNeedIndoors(context, first, plantCount);
}

function plantNeededOn(
  context: GenerationContext,
  item: ResolvedPlanting,
  firstDayOutside: Date,
  hardeningDays: number | null,
): Date {
  return hardeningDays === null
    ? (plantOutDate(context, item) ?? firstDayOutside)
    : firstDayOutside;
}

function plantUsableUntil(
  context: GenerationContext,
  item: ResolvedPlanting,
  hardeningDays: number | null,
): Date {
  return addDays(lastPlantingOutOfTheSeason(context, item), -(hardeningDays ?? 0));
}

function plantNeedOutdoors(
  context: GenerationContext,
  item: ResolvedPlanting,
  plantCount: number,
): SupplyNeed | null {
  const opens = hardeningOffOpens(context, item);
  const days = hardeningDaysOf(context, item);
  if (opens === null || days === null) return null;
  const run = hardensOffIn(context.space.exposure) ? days : null;
  return {
    supply: 'plant',
    item,
    neededOn: plantNeededOn(context, item, opens, run),
    usableUntil: plantUsableUntil(context, item, run),
    citedField: 'sowing.hardening_off_days',
    plantCount,
    hardeningDays: run,
    standsInFor: null,
  };
}

function plantNeedIndoors(
  context: GenerationContext,
  item: ResolvedPlanting,
  plantCount: number,
): SupplyNeed {
  const year = allYearIn(passDay(context).getUTCFullYear());
  return {
    supply: 'plant',
    item,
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

// Open ground and a raised bed are one kind, so a plot nobody has answered may be ground, and
// ground needs nothing bought. A container nobody has answered is empty, which decisions/0036 states.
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
  return (
    container.quantity > 1 &&
    hasAPlainName(container) &&
    containerInASentence(container) !== `your ${containerBaseName(container)}`
  );
}

function allOf(container: Container): string {
  const label = containerInASentence(container);
  const base = containerBaseName(container);
  if (isNumberedGroup(container)) {
    return `${allOfGroup(container.quantity, base)} in ${nameWithoutYour(container)}`;
  }
  return label === `your ${base}` ? `${label}${plural(container)}` : label;
}

function nameInAHeadline(container: Container, group: readonly ResolvedPlanting[]): string {
  const label = containerInASentence(container);
  const base = containerBaseName(container);
  const named = label !== `your ${base}` && !isNumberedGroup(container);
  if (named && label.length <= CONTAINER_NAME_MAX_CHARS) return label;
  return nameByCrops(container, group);
}

function nameByCrops(container: Container, group: readonly ResolvedPlanting[]): string {
  const base = containerBaseName(container);
  const crops = namePhrase([...new Set(group.map((item) => item.crop.common_name))]);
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
  items: readonly ResolvedPlanting[],
): ReadonlyMap<string, readonly ResolvedPlanting[]> {
  const byContainer = new Map<string, ResolvedPlanting[]>();
  for (const item of items) {
    if (!wantsSupply(item.crop, item.planting, 'growing_medium')) continue;
    const key = supplyGroupKey(item.planting, 'growing_medium');
    byContainer.set(key, [...(byContainer.get(key) ?? []), item]);
  }
  return byContainer;
}

function headlineNamesInOtherSpaces(context: GenerationContext): ReadonlySet<string> {
  const names = new Set<string>();
  for (const other of context.otherSpaces ?? []) {
    const items = resolvePlantings({ ...context, space: other.space, crops: other.crops });
    for (const filled of filledContainers(other.space, waitingForMedium(items))) {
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
  const isPlain = containerInASentence(container) === `your ${containerBaseName(container)}`;
  const label =
    alike.length > 1 && isPlain ? ordinalLabel(filled, alike.indexOf(filled)) : allOf(container);
  const placed = place !== null && label === containerInASentence(container);
  return {
    containerLabel: placed ? containerInItsSpace(place, label) : label,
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

function grownMoveFor(context: GenerationContext, item: ResolvedPlanting): SowingStart {
  const today = passDay(context);
  const ready = readyToMoveIndoorsOn(item.crop, item.planting);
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

function allYearMoveFor(context: GenerationContext, item: ResolvedPlanting): SowingStart | null {
  return item.planting.status === 'active' ? grownMoveFor(context, item) : null;
}

function outdoorMoveFor(
  context: GenerationContext,
  item: ResolvedPlanting,
  sowing: SowingStart | null,
): SowingStart | null {
  const startsUnderCover = item.planting.status === 'active' || sowing?.family === 'sow.indoor';
  return startsUnderCover ? finalPositionFor(context, item) : null;
}

function movesIntoTheContainer(
  context: GenerationContext,
  item: ResolvedPlanting,
  sowing: SowingStart | null,
): SowingStart | null {
  return keepsAnOutdoorSeason(context.space)
    ? outdoorMoveFor(context, item, sowing)
    : allYearMoveFor(context, item);
}

function mediumOpeningFor(
  context: GenerationContext,
  item: ResolvedPlanting,
): MediumOpening | null {
  const sowing = sowingOpensFor(context, item);
  const move = movesIntoTheContainer(context, item, sowing);
  if (move !== null) return { start: move, movesInto: true };
  return sowing === null ? null : { start: sowing, movesInto: false };
}

function mediumNeedOf(
  context: GenerationContext,
  container: Container,
  item: ResolvedPlanting,
  figures: Pick<SupplyNeed & { supply: 'growing_medium' }, 'litres'> & ContainerWords,
): SupplyNeed | null {
  const opening = mediumOpeningFor(context, item);
  const medium = mediumFor(container, item.crop);
  if (opening === null || medium === null) return null;
  const { start, movesInto } = opening;
  return {
    supply: 'growing_medium',
    item,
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
    .map((item) => mediumNeedOf(context, container, item, { litres, ...words }))
    .reduce(earlierNeed, null);
}

function growingMediumNeeds(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
): readonly SupplyNeed[] {
  const filled = filledContainers(context.space, waitingForMedium(items));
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
  items: readonly ResolvedPlanting[],
  cropsThisYear: (item: ResolvedPlanting) => boolean,
): readonly SupplyNeed[] {
  return [
    ...seedNeeds(context, items),
    ...plantNeeds(context, items),
    ...growingMediumNeeds(context, items),
    ...supportNeeds(context, items, cropsThisYear),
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
  const job = windowWithinBand(need.sowing, start, requestedDays, need.usableUntil);
  return addDays(job.end, -1);
}
