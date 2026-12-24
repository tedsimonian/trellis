import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  canHoldAFinalPosition,
  differenceInDays,
  keepsAnOutdoorSeason,
  lastDayHasPassed,
} from '@trellis/domain';
import type {
  ClimateCell,
  Exposure,
  GreenhouseProfile,
  GrowingMedium,
  GrowingPlace,
} from '@trellis/domain';
import {
  boughtPlantsStillFit,
  daysFromSowingToHarvest,
  depthSuffices,
  frostCalendarAt,
  growingSeasonDays,
  lastSowingBeforeTheCropEnds,
  seasonYearFor,
  sowingOutlookFor,
  type ContainerFacts,
  type SowingOutlook,
} from '@trellis/task-engine';

import { dayAndMonth, windowDateOf } from '../../model/calendar';
import {
  barelyTooShallowLine,
  conditionLabel,
  needsAGrowLightLine,
  neverReachesTheGroundLine,
  noSowingLeftLine,
  noSowingToStandBehindLine,
  notEnoughSunLine,
  notIndoorsLine,
  runsPastSeasonLine,
  SOIL_NEVER_WARMS_LINE,
  soilWarmsTooLateLine,
  sownOutdoorsOnlyLine,
  tooLateThisYearLine,
  tooShallowForItLine,
  underCoverWindowShutLine,
  wrongContainerLine,
  wrongFillLine,
} from '../setup/onboarding-copy';
import type { IndoorLight } from './light';
import { GROWING_CONDITIONS, type CropStatus, type GrowingCondition } from './verdicts';

export type ConditionMark = 'met' | 'plants_instead' | 'unmet' | 'not_said' | 'not_asked_yet';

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
  | 'not_enough_sun'
  | 'needs_a_grow_light';

export interface Struggle {
  readonly kind: StruggleKind;
  readonly reason: string;
}

export interface ConditionVerdict {
  readonly condition: GrowingCondition;
  readonly mark: ConditionMark;
  readonly struggle: Struggle | null;
}

export interface ConditionReport {
  readonly verdicts: readonly ConditionVerdict[];
  readonly status: CropStatus;
}

export interface SpaceFacts {
  readonly exposure: Exposure;
  readonly greenhouse?: GreenhouseProfile | undefined;
  readonly containers: readonly ContainerFacts[];
  readonly sunHours: number | undefined;
  readonly light: IndoorLight | undefined;
  readonly climate: ClimateCell;
  readonly today: Date;
}

export interface ConditionInput {
  readonly crop: CropRecord;
  readonly facts: SpaceFacts;
  readonly depthOf: (centimetres: number) => string;
  readonly containerName: string;
}

interface Asked extends ConditionInput {
  readonly outlook: SowingOutlook;
}

type Answer = Struggle | { readonly plantsInstead: Struggle } | 'met' | 'not_said';

type LightAsked = Pick<ConditionInput, 'crop' | 'facts'>;

const CAN_BE_OVERRULED: Readonly<Record<StruggleKind, boolean>> = {
  runs_past_your_season: true,
  too_late_this_year: true,
  no_sowing_left: true,
  needs_to_be_outside: true,
  sown_outdoors_only: true,
  wrong_container: true,
  not_deep_enough: true,
  wrong_fill: true,
  not_enough_sun: true,
  needs_a_grow_light: true,
  never_reaches_the_ground: false,
  no_sowing_to_stand_behind: false,
};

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

export function conditionsFor(input: ConditionInput): ConditionReport {
  const { crop, facts } = input;
  const asked: Asked = {
    ...input,
    outlook: sowingOutlookFor(
      { crop, climate: facts.climate, place: facts },
      facts.today,
      facts.containers,
    ),
  };
  const verdicts = GROWING_CONDITIONS.map((condition) =>
    verdictOf(condition, CHECK_BY_CONDITION[condition](asked)),
  );
  return { verdicts, status: statusFrom(verdicts) };
}

function statusFrom(verdicts: readonly ConditionVerdict[]): CropStatus {
  if (refusingIn(verdicts) !== null) return 'cannot_grow_here';
  return verdicts.some(isUnmet) ? 'will_struggle' : 'fits_here';
}

function refusingIn(verdicts: readonly ConditionVerdict[]): Struggle | null {
  const refusing = verdicts
    .filter(isUnmet)
    .find((verdict) => !CAN_BE_OVERRULED[verdict.struggle.kind]);
  return refusing?.struggle ?? null;
}

export function refusingCondition(report: ConditionReport): Struggle | null {
  return refusingIn(report.verdicts);
}

export function refusesGrowAnyway(struggle: Struggle | null): boolean {
  return struggle !== null && !CAN_BE_OVERRULED[struggle.kind];
}

interface UnmetVerdict extends ConditionVerdict {
  readonly struggle: Struggle;
}

function isUnmet(verdict: ConditionVerdict): verdict is UnmetVerdict {
  return verdict.mark === 'unmet' && verdict.struggle !== null;
}

function isExplained(verdict: ConditionVerdict): verdict is UnmetVerdict {
  return isUnmet(verdict) || (verdict.mark === 'plants_instead' && verdict.struggle !== null);
}

export function lacksOnlySowingDates(report: ConditionReport): boolean {
  const unmet = report.verdicts.filter(isUnmet);
  return (
    unmet.length > 0 &&
    unmet.every((verdict) => verdict.struggle.kind === 'no_sowing_to_stand_behind')
  );
}

export function plantsInsteadIn(report: ConditionReport): Struggle | null {
  return report.verdicts.find((verdict) => verdict.mark === 'plants_instead')?.struggle ?? null;
}

export function firstUnmet(report: ConditionReport): Struggle | null {
  return report.verdicts.find(isUnmet)?.struggle ?? null;
}

export function unmetCountOf(report: ConditionReport): number {
  return report.verdicts.filter(isUnmet).length;
}

export interface Problem {
  readonly label: string;
  readonly reason: string;
}

export interface ConditionGroups {
  readonly problems: readonly Problem[];
  readonly works: readonly string[];
  readonly unanswered: readonly string[];
  readonly notAskedYet: readonly string[];
}

function isAskedIn(condition: GrowingCondition, place: GrowingPlace): boolean {
  return condition !== 'season_length' || keepsAnOutdoorSeason(place);
}

export function conditionGroups(
  verdicts: readonly ConditionVerdict[],
  place: GrowingPlace,
): ConditionGroups {
  const asked = verdicts.filter((verdict) => isAskedIn(verdict.condition, place));
  const labelled = (mark: ConditionMark): readonly string[] =>
    asked
      .filter((verdict) => verdict.mark === mark)
      .map((verdict) => conditionLabel(verdict.condition, place.exposure));
  return {
    problems: asked.filter(isExplained).map((verdict) => ({
      label: conditionLabel(verdict.condition, place.exposure),
      reason: verdict.struggle.reason,
    })),
    works: labelled('met'),
    unanswered: labelled('not_said'),
    notAskedYet: labelled('not_asked_yet'),
  };
}

function verdictOf(condition: GrowingCondition, answer: Answer): ConditionVerdict {
  if (answer === 'met') return { condition, mark: 'met', struggle: null };
  if (answer === 'not_said') return { condition, mark: 'not_said', struggle: null };
  if ('plantsInstead' in answer) {
    return { condition, mark: 'plants_instead', struggle: answer.plantsInstead };
  }
  return { condition, mark: 'unmet', struggle: answer };
}

function seasonLengthMet(asked: Asked): Answer {
  if (!keepsAnOutdoorSeason(asked.facts)) return 'met';
  if (asked.crop.sowing.plant_weeks_relative_to_first_frost !== undefined) return 'met';
  const season = growingSeasonDays(frostCalendarAt(asked.facts.climate, asked.facts));
  const needs = asked.crop.sowing.days_to_maturity.max;
  if (needs <= season) return 'met';
  return { kind: 'runs_past_your_season', reason: runsPastSeasonLine(needs, season) };
}

function spaceTypeMet(asked: Asked): Answer {
  if (asked.facts.exposure !== 'indoor') return 'met';
  if (asked.crop.suitability.indoor_viable !== 'no') return 'met';
  return { kind: 'needs_to_be_outside', reason: notIndoorsLine() };
}

function startingRouteMet(asked: Asked): Answer {
  if (asked.outlook.kind === 'needs_outdoors') {
    return { kind: 'sown_outdoors_only', reason: sownOutdoorsOnlyLine() };
  }
  if (asked.outlook.kind === 'never_reaches_the_ground') {
    return { kind: 'never_reaches_the_ground', reason: neverReachesTheGroundLine() };
  }
  return 'met';
}

function containerKindMet(asked: Asked): Answer {
  if (asked.facts.containers.some((container) => kindSuits(asked.crop, container))) return 'met';
  return { kind: 'wrong_container', reason: wrongContainerLine(asked.containerName) };
}

function rootingDepthMet(asked: Asked): Answer {
  const wanted = asked.crop.suitability.container_depth_min_cm;
  if (wanted === undefined) return 'met';
  const deepest = deepestFallingShort(wanted, depthsFor(asked.crop, asked.facts.containers));
  if (typeof deepest !== 'number') return deepest;
  const needs = asked.depthOf(wanted);
  const has = asked.depthOf(deepest);
  return { kind: 'not_deep_enough', reason: tooShallowLine(needs, has) };
}

function deepestFallingShort(
  wanted: number,
  depths: readonly (number | undefined)[],
): number | 'met' | 'not_said' {
  const measured = depths.filter((depth): depth is number => depth !== undefined);
  const deepest = Math.max(...measured);
  if (depths.length === 0 || depthSuffices(wanted, deepest)) return 'met';
  return measured.length < depths.length ? 'not_said' : deepest;
}

function depthsFor(
  crop: CropRecord,
  containers: readonly ContainerFacts[],
): readonly (number | undefined)[] {
  const named = containers.filter((container) => kindSuits(crop, container));
  return (named.length > 0 ? named : containers).map((container) => container.depthCm);
}

function growingMediumMet(asked: Asked): Answer {
  const stated = asked.facts.containers
    .map((container) => container.growingMedium)
    .filter((medium): medium is GrowingMedium => medium !== undefined);
  if (stated.length === 0) return 'not_said';
  const grown = asked.crop.medium.media;
  if (stated.some((medium) => grown.includes(medium))) return 'met';
  return { kind: 'wrong_fill', reason: wrongFillLine(asked.containerName) };
}

function sunlightMet(asked: LightAsked): Answer {
  if (asked.facts.exposure === 'indoor') return indoorLightMet(asked);
  const counted = asked.facts.sunHours;
  if (counted === undefined) return 'not_said';
  const needs = asked.crop.suitability.sun_hours_min;
  if (needs <= counted) return 'met';
  return { kind: 'not_enough_sun', reason: notEnoughSunLine(needs, counted) };
}

/**
 * Judges light indoors by the grow light alone. A grow light meets every crop, and without one only
 * a crop marked `yes_with_grow_light` struggles; the window narrows nothing.
 */
function indoorLightMet(asked: LightAsked): Answer {
  const { light } = asked.facts;
  if (light === undefined) return 'not_said';
  if (
    light.growLight !== 'none' ||
    asked.crop.suitability.indoor_viable !== 'yes_with_grow_light'
  ) {
    return 'met';
  }
  return { kind: 'needs_a_grow_light', reason: needsAGrowLightLine() };
}

export function lightStruggleFor(crop: CropRecord, facts: SpaceFacts): Struggle | null {
  const answer = sunlightMet({ crop, facts });
  return typeof answer === 'string' || 'plantsInstead' in answer ? null : answer;
}

function sowingWindowMet(asked: Asked): Answer {
  if (asked.outlook.kind === 'silenced') {
    return { kind: 'no_sowing_to_stand_behind', reason: noSowingToStandBehindLine() };
  }
  const shut = closedFor(asked);
  if (shut !== null) return orPlantsInstead(asked, shut);
  const late = tooLateUnlessOverwintering(asked);
  return late === null ? 'met' : orPlantsInstead(asked, late);
}

function tooLateUnlessOverwintering(asked: Asked): Struggle | null {
  return anOverwinteringSowingIsStillAhead(asked) ? null : tooLateFor(asked);
}

function orPlantsInstead(asked: Asked, struggle: Struggle): Answer {
  const { crop, facts } = asked;
  const fits = boughtPlantsStillFit({
    crop,
    climate: facts.climate,
    place: facts,
    today: facts.today,
  });
  return fits ? { plantsInstead: struggle } : struggle;
}

function anOverwinteringSowingIsStillAhead(asked: Asked): boolean {
  const { outlook, crop } = asked;
  return (
    crop.sowing.late_sowing_habit === 'overwinters_from_autumn_sowing' &&
    outlook.kind === 'available' &&
    outlook.closes !== null
  );
}

function sowingIsShutFor(asked: Asked): Struggle | null {
  if (asked.outlook.kind !== 'shut') return null;
  const shutDaysAgo = Math.max(0, differenceInDays(asked.outlook.on, asked.facts.today));
  if (!canHoldAFinalPosition(asked.facts.containers)) {
    return { kind: 'no_sowing_left', reason: underCoverWindowShutLine(shutDaysAgo) };
  }
  if (asked.crop.sowing.late_sowing_habit !== 'none') return null;
  return { kind: 'no_sowing_left', reason: noSowingLeftLine(shutDaysAgo) };
}

function closedFor(asked: Asked): Struggle | null {
  return sowingIsShutFor(asked) ?? soilIsTooColdFor(asked);
}

function soilIsTooColdFor(asked: Asked): Struggle | null {
  if (asked.outlook.kind !== 'soil_warms_too_late') return null;
  const warmsOn = asked.outlook.warms_on;
  return {
    kind: 'no_sowing_left',
    reason:
      warmsOn === null
        ? SOIL_NEVER_WARMS_LINE
        : soilWarmsTooLateLine(dayAndMonth(windowDateOf(warmsOn))),
  };
}

function tooLateFor(asked: Asked): Struggle | null {
  const { crop, facts } = asked;
  const query = { crop, climate: facts.climate, place: facts };
  const year = seasonYearFor(query, facts.today);
  const last = lastSowingBeforeTheCropEnds(query, year);
  const needs = daysFromSowingToHarvest(crop);
  if (last === null || needs === null || !lastDayHasPassed(last, facts.today)) return null;
  const end = addDays(last, needs);
  return {
    kind: 'too_late_this_year',
    reason: tooLateThisYearLine(needs, Math.max(0, differenceInDays(facts.today, end))),
  };
}

export function tooShallowLine(needs: string, has: string): string {
  return needs === has ? barelyTooShallowLine(needs) : tooShallowForItLine(needs, has);
}

function kindsThatSuit(crop: CropRecord): readonly ContainerFacts['kind'][] {
  return crop.suitability.container_kinds.length === 0
    ? ['plot']
    : crop.suitability.container_kinds;
}

function kindSuits(crop: CropRecord, container: ContainerFacts): boolean {
  return kindsThatSuit(crop).includes(container.kind);
}
