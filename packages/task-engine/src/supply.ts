import {
  type CalendarDay,
  type GardenSpace,
  type Planting,
  readinessMarkFor,
  SUPPLY_KIND_VALUES,
  type SupplyKind,
  type TaskCandidate,
  type TaskFamily,
} from '@trellis/domain';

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

export function wantsSupply(planting: Planting, supply: SupplyKind): boolean {
  return (
    planting.status === 'planned' &&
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
  planting: Planting,
  supply: SupplyKind,
  on: CalendarDay,
): Planting {
  if (!acquiringStarts(planting, supply)) return planting;
  const started: Planting = { ...planting, status: 'active', started_on: on, stage_entered_on: on };
  return standsInForASowing(planting, supply)
    ? { ...started, source: 'seedling', raised_under_cover: true }
    : started;
}

function isCovered(one: Planting, named: Planting, supply: SupplyKind): boolean {
  return beginningWants(one, supply) || (one === named && standsInForASowing(one, supply));
}

export function plantingsCoveredBy(
  space: GardenSpace,
  plantingId: string,
  supply: SupplyKind,
): readonly Planting[] {
  const named = space.plantings.find((one) => one.id === plantingId);
  if (named === undefined) return [];
  const key = supplyGroupKey(named, supply);
  return space.plantings.filter(
    (one) =>
      one.status === 'planned' &&
      supplyGroupKey(one, supply) === key &&
      isCovered(one, named, supply),
  );
}

const FAMILIES_FUNDED_BY_SUPPLY: Readonly<Record<SupplyKind, readonly TaskFamily[]>> = {
  seed: ['sow.direct', 'sow.indoor', 'sow.succession'],
  plant: ['harden_off', 'transplant'],
  growing_medium: ['sow.direct', 'sow.indoor', 'sow.succession', 'pot_on', 'transplant'],
  container: ['sow.direct', 'sow.indoor', 'sow.succession', 'pot_on', 'transplant'],
  support: ['support'],
};

interface Acquisition {
  readonly supply: SupplyKind;
  readonly plantingId: string;
}

function acquisitionIn(
  candidate: Pick<TaskCandidate, 'rule_id' | 'planting_id'>,
): Acquisition | null {
  const supply = supplyAcquiredBy(candidate);
  if (supply === null) return null;
  if (candidate.planting_id === null) return null;
  return { supply, plantingId: candidate.planting_id };
}

export function fundsJob(
  space: GardenSpace,
  funder: Pick<TaskCandidate, 'rule_id' | 'planting_id'>,
  job: Pick<TaskCandidate, 'planting_id' | 'family'>,
): boolean {
  const acquisition = acquisitionIn(funder);
  if (acquisition === null) return false;
  if (!FAMILIES_FUNDED_BY_SUPPLY[acquisition.supply].includes(job.family)) return false;
  return plantingsCoveredBy(space, acquisition.plantingId, acquisition.supply).some(
    (one) => one.id === job.planting_id,
  );
}
