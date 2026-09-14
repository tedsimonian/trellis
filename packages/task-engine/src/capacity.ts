import {
  bedGrowingAreaCm2,
  type Container,
  type ContainerKind,
  type GrowingMedium,
  mediaForContainer,
  positiveInt,
  type PositiveInt,
} from '@trellis/domain';

import type { CropRecord } from '@trellis/crop-schema/pure';

export interface ContainerFacts {
  readonly kind: ContainerKind;
  readonly depthCm: number;
  readonly growingMedium?: GrowingMedium | undefined;
}

export function containerFactsOf(container: Container): ContainerFacts {
  return {
    kind: container.kind,
    depthCm: container.depth_cm,
    growingMedium: container.growing_medium,
  };
}

// Curated depth minimums are whole inches from extension sources converted to centimetres, so the same twenty-four inches is written 60.96 in one table and 60 in another.
export const DEPTH_ROUNDING_CM = 1;

export function depthSuffices(minimumCm: number | undefined, depthCm: number): boolean {
  return minimumCm === undefined || depthCm >= minimumCm - DEPTH_ROUNDING_CM;
}

export const CAPACITY_CONDITIONS = ['material', 'depth', 'room', 'fill'] as const;

export type CapacityCondition = (typeof CAPACITY_CONDITIONS)[number];

export const CAPACITY_BASES = ['the_ground_at_its_spacing', 'one_for_each_container'] as const;

export type CapacityBasis = (typeof CAPACITY_BASES)[number];

export type ConditionVerdict = 'met' | 'unmet' | 'not_known';

export interface CapacityInput {
  readonly container: Container;
  readonly crop: CropRecord | undefined;
  readonly sharing: number;
}

export interface Capacity {
  readonly count: number;
  readonly basis: CapacityBasis;
  readonly holdsTheCrop: boolean;
  readonly conditions: Readonly<Record<CapacityCondition, ConditionVerdict>>;
}

const NO_PLANTS = 0;

function refuses(verdict: ConditionVerdict): boolean {
  return verdict === 'unmet';
}

function materialVerdict(crop: CropRecord | undefined, facts: ContainerFacts): ConditionVerdict {
  if (crop === undefined) return 'not_known';
  return crop.suitability.container_kinds.includes(facts.kind) ? 'met' : 'unmet';
}

function depthVerdict(crop: CropRecord | undefined, facts: ContainerFacts): ConditionVerdict {
  const minimumCm = crop?.suitability.container_depth_min_cm;
  if (minimumCm === undefined) return 'not_known';
  return depthSuffices(minimumCm, facts.depthCm) ? 'met' : 'unmet';
}

function fillVerdict(crop: CropRecord | undefined, facts: ContainerFacts): ConditionVerdict {
  const held = facts.growingMedium;
  if (crop === undefined || held === undefined) return 'not_known';
  return mediaForContainer(facts.kind, crop.medium.media).includes(held) ? 'met' : 'unmet';
}

function roomVerdict(count: number): ConditionVerdict {
  return count > NO_PLANTS ? 'met' : 'unmet';
}

function spacingCmOf(crop: CropRecord | undefined): number {
  return crop?.sowing.spacing_in_row_cm?.max ?? 0;
}

function footprintCm2(crop: CropRecord | undefined): number | null {
  const spacingCm = spacingCmOf(crop);
  return spacingCm > 0 ? spacingCm * spacingCm : null;
}

interface Room {
  readonly count: number;
  readonly basis: CapacityBasis;
}

function roomFor(container: Container, crop: CropRecord | undefined, shares: PositiveInt): Room {
  const footprint = footprintCm2(crop);
  const areaCm2 = bedGrowingAreaCm2(container);
  if (footprint === null || areaCm2 === null) {
    return { count: Math.floor(container.quantity / shares), basis: 'one_for_each_container' };
  }
  return { count: Math.floor(areaCm2 / shares / footprint), basis: 'the_ground_at_its_spacing' };
}

interface Gates {
  readonly material: ConditionVerdict;
  readonly depth: ConditionVerdict;
}

function gatesFor(crop: CropRecord | undefined, facts: ContainerFacts): Gates {
  return { material: materialVerdict(crop, facts), depth: depthVerdict(crop, facts) };
}

function gatesPass(gates: Gates): boolean {
  return !refuses(gates.material) && !refuses(gates.depth);
}

export function containerSuitsCrop(crop: CropRecord, container: ContainerFacts): boolean {
  return gatesPass(gatesFor(crop, container));
}

export function capacityFor(input: CapacityInput): Capacity {
  const { container, crop, sharing } = input;
  const facts = containerFactsOf(container);
  const gates = gatesFor(crop, facts);
  const shares = positiveInt(Math.max(1, Math.trunc(sharing)));
  const room = roomFor(container, crop, shares);
  return {
    count: room.count,
    basis: room.basis,
    holdsTheCrop: gatesPass(gates),
    conditions: {
      material: gates.material,
      depth: gates.depth,
      room: roomVerdict(room.count),
      fill: fillVerdict(crop, facts),
    },
  };
}
