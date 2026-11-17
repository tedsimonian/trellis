import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  type GardenSpace,
  type Planting,
  readinessMarkFor,
  type SlotValue,
  SUPPLY_KIND_VALUES,
  type SupplyKind,
  type Task,
  type TaskCandidate,
  type TaskFamily,
  countsTowardTheWeeklyBudget,
  formatIsoDate,
} from '@trellis/domain';

import { oneTimeJobIsDone } from './one-time-jobs.js';
import { hasAStageStillWanting, isUnderCover, stageBeforePlantingOut } from './stage.js';
import { TEMPLATES_BY_ID } from './templates.js';

const ACQUIRE_RULE_STEM = 'acquire';

export function acquireRuleId(supply: SupplyKind): string {
  return `${ACQUIRE_RULE_STEM}.${supply}`;
}

const SUPPLY_BY_RULE_ID: Readonly<Record<string, SupplyKind>> = Object.fromEntries(
  SUPPLY_KIND_VALUES.map((supply) => [acquireRuleId(supply), supply]),
);

export function supplyAcquiredBy(candidate: Pick<TaskCandidate, 'rule_id'>): SupplyKind | null {
  return SUPPLY_BY_RULE_ID[candidate.rule_id] ?? null;
}

export function supplyGroupKey(planting: Planting, supply: SupplyKind): string {
  return supply === 'growing_medium' ? planting.container_id : planting.crop_slug;
}

function beginningWants(planting: Planting, supply: SupplyKind): boolean {
  if (supply === 'seed') return planting.source === 'seed';
  if (supply === 'plant') return planting.source === 'seedling';
  return true;
}

function isGrowingOnUnderCover(crop: CropRecord | undefined, planting: Planting): boolean {
  return planting.status === 'active' && crop !== undefined && isUnderCover(crop, planting);
}

function stillWantsASupport(crop: CropRecord | undefined, planting: Planting): boolean {
  return (
    planting.status === 'active' &&
    !oneTimeJobIsDone(planting, 'support') &&
    crop !== undefined &&
    hasAStageStillWanting(crop, planting, 'support')
  );
}

function waitsForSupply(
  crop: CropRecord | undefined,
  planting: Planting,
  supply: SupplyKind,
): boolean {
  if (planting.status === 'planned') return true;
  if (supply === 'support') return stillWantsASupport(crop, planting);
  return supply === 'growing_medium' && isGrowingOnUnderCover(crop, planting);
}

export function wantsSupply(crop: CropRecord, planting: Planting, supply: SupplyKind): boolean {
  return (
    waitsForSupply(crop, planting, supply) &&
    beginningWants(planting, supply) &&
    readinessMarkFor(planting, supply) !== 'have_it'
  );
}

function standsInForASowing(planting: Planting, supply: SupplyKind): boolean {
  return supply === 'plant' && planting.status === 'planned' && planting.source === 'seed';
}

export function acquiringStarts(planting: Planting, supply: SupplyKind): boolean {
  return (
    supply === 'plant' &&
    planting.status === 'planned' &&
    (beginningWants(planting, supply) || standsInForASowing(planting, supply))
  );
}

export function plantingAfterAcquiring(
  crop: CropRecord,
  planting: Planting,
  supply: SupplyKind,
  on: CalendarDay,
): Planting {
  if (!acquiringStarts(planting, supply)) return planting;
  const started: Planting = {
    ...planting,
    status: 'active',
    current_stage_key: stageBeforePlantingOut(crop)?.stage_key ?? planting.current_stage_key,
    started_on: on,
    stage_entered_on: on,
  };
  return standsInForASowing(planting, supply)
    ? { ...started, source: 'seedling', raised_under_cover: true }
    : started;
}

const STANDS_IN_FOR_SLOT = 'stands_in_for';

const STANDS_IN_FOR_SEPARATOR = ',';

export function standsInForSlot(plantingIds: readonly string[]): Record<string, SlotValue> {
  return { [STANDS_IN_FOR_SLOT]: plantingIds.join(STANDS_IN_FOR_SEPARATOR) };
}

function standsInFor(slots: Readonly<Record<string, SlotValue>>): readonly string[] | null {
  const named = slots[STANDS_IN_FOR_SLOT];
  return typeof named === 'string' ? named.split(STANDS_IN_FOR_SEPARATOR) : null;
}

function answerReaches(
  planting: Planting,
  namedPlantingId: string | null,
  answeredOn: CalendarDay | null,
): boolean {
  return (
    answeredOn === null ||
    planting.id === namedPlantingId ||
    (planting.started_on ?? planting.stage_entered_on) <= answeredOn
  );
}

export function plantingsCoveredBy(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  card: Pick<TaskCandidate, 'planting_id' | 'slot_values'>,
  supply: SupplyKind,
  answeredOn: CalendarDay | null,
): readonly Planting[] {
  const named = space.plantings.find((one) => one.id === card.planting_id);
  if (named === undefined) return [];
  const standing = standsInFor(card.slot_values);
  const key = supplyGroupKey(named, supply);
  return space.plantings.filter(
    (one) =>
      waitsForSupply(crops.get(one.crop_slug), one, supply) &&
      answerReaches(one, card.planting_id, answeredOn) &&
      (standing === null
        ? supplyGroupKey(one, supply) === key && beginningWants(one, supply)
        : standing.includes(one.id)),
  );
}

const BUNDLED_TASKS_SLOT = 'bundled_task_ids';

const BUNDLED_PLANTINGS_SLOT = 'bundled_planting_ids';

const BUNDLE_SEPARATOR = ',';

export function boughtTogetherKey(card: Pick<Task, 'template_id' | 'slot_values'>): string | null {
  const supply = supplyOfCard(card);
  if (supply === 'seed') return supply;
  const medium = card.slot_values['medium_name'];
  return supply === 'growing_medium' && typeof medium === 'string' ? `${supply}.${medium}` : null;
}

export function bundleSlots(
  members: readonly Pick<Task, 'id' | 'planting_id'>[],
): Record<string, SlotValue> {
  return {
    [BUNDLED_TASKS_SLOT]: members.map((member) => member.id).join(BUNDLE_SEPARATOR),
    [BUNDLED_PLANTINGS_SLOT]: members
      .flatMap((member) => (member.planting_id === null ? [] : [member.planting_id]))
      .join(BUNDLE_SEPARATOR),
  };
}

function bundledIn(card: Pick<Task, 'slot_values'>, slot: string): readonly string[] | null {
  const named = card.slot_values[slot];
  return typeof named === 'string' ? named.split(BUNDLE_SEPARATOR) : null;
}

export function bundledTaskIds(card: Pick<Task, 'id' | 'slot_values'>): readonly string[] {
  return bundledIn(card, BUNDLED_TASKS_SLOT) ?? [card.id];
}

export function bundledPlantingIds(
  card: Pick<Task, 'planting_id' | 'slot_values'>,
): readonly string[] {
  return (
    bundledIn(card, BUNDLED_PLANTINGS_SLOT) ?? (card.planting_id === null ? [] : [card.planting_id])
  );
}

const FAMILIES_FUNDED_BY_SUPPLY: Readonly<Record<SupplyKind, readonly TaskFamily[]>> = {
  seed: ['sow.direct', 'sow.indoor', 'sow.succession'],
  plant: ['harden_off', 'transplant'],
  growing_medium: ['sow.direct', 'sow.indoor', 'sow.succession', 'pot_on', 'transplant'],
  container: ['sow.direct', 'sow.indoor', 'sow.succession', 'pot_on', 'transplant'],
  support: ['support'],
};

type WeekCard = Pick<TaskCandidate, 'template_id' | 'planting_id'>;

function supplyOfCard(card: Pick<WeekCard, 'template_id'>): SupplyKind | undefined {
  const group = TEMPLATES_BY_ID.get(card.template_id)?.work_group;
  return group === undefined ? undefined : SUPPLY_BY_RULE_ID[group];
}

function paysForAnExemptJob(card: WeekCard, releasedWith: readonly WeekCard[]): boolean {
  const supply = supplyOfCard(card);
  if (supply === undefined || card.planting_id === null) return false;
  return releasedWith.some((job) => {
    const family = TEMPLATES_BY_ID.get(job.template_id)?.family;
    return (
      job.planting_id === card.planting_id &&
      family !== undefined &&
      FAMILIES_FUNDED_BY_SUPPLY[supply].includes(family) &&
      !countsTowardTheWeeklyBudget(family)
    );
  });
}

// decisions/0092: which buy cards the weekly cap may not hold.
const PLANT_LISTS_DUE_ON_THE_FIRST_DAY_OUT: ReadonlySet<string> = new Set([
  'acquire.plant',
  'acquire.plant.today',
  'acquire.plant.sowing_closed',
  'acquire.plant.sowing_closed.today',
  'acquire.plant.greenhouse',
]);

/**
 * Reports whether a card is a list of plants to buy, which the weekly cap may not hold. A held card
 * waits longer than its window, so a full week would push back hardening off and the plant-out.
 */
export function isOutsideTheWeeklyCap(card: Pick<TaskCandidate, 'template_id'>): boolean {
  return PLANT_LISTS_DUE_ON_THE_FIRST_DAY_OUT.has(card.template_id);
}

function isExemptFromTheWeek(card: WeekCard, releasedWith: readonly WeekCard[]): boolean {
  return isOutsideTheWeeklyCap(card) || paysForAnExemptJob(card, releasedWith);
}

export function countsTowardTheWeek(card: WeekCard, releasedWith: readonly WeekCard[]): boolean {
  const family = TEMPLATES_BY_ID.get(card.template_id)?.family;
  if (family === undefined) return true;
  return countsTowardTheWeeklyBudget(family) && !isExemptFromTheWeek(card, releasedWith);
}

export function releasedAgainstTheWeek(
  cards: readonly (WeekCard & { readonly created_at: Date })[],
): number {
  return cards.filter((card) =>
    countsTowardTheWeek(
      card,
      cards.filter((other) => formatIsoDate(other.created_at) === formatIsoDate(card.created_at)),
    ),
  ).length;
}

export function fundsJob(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  funder: Pick<TaskCandidate, 'rule_id' | 'planting_id' | 'slot_values'>,
  job: Pick<TaskCandidate, 'planting_id' | 'family'>,
): boolean {
  const supply = supplyAcquiredBy(funder);
  if (supply === null || funder.planting_id === null) return false;
  if (!FAMILIES_FUNDED_BY_SUPPLY[supply].includes(job.family)) return false;
  return plantingsCoveredBy(space, crops, funder, supply, null).some(
    (one) => one.id === job.planting_id,
  );
}
