import {
  bedGrowingAreaCm2,
  type Container,
  type ContainerKind,
  growingAreaCm2Each,
  type GrowingMedium,
  isPlot,
  mediaForContainer,
  positiveInt,
  type PositiveInt,
} from '@trellis/domain';

import type { CropRecord, CuratedRange } from '@trellis/crop-schema/pure';

export interface ContainerFacts {
  readonly kind: ContainerKind;
  readonly depthCm?: number | undefined;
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

export const CAPACITY_BASES = [
  'the_ground_at_its_spacing',
  'the_ground_at_a_borrowed_spacing',
  'one_for_each_container',
] as const;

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
  if (minimumCm === undefined || facts.depthCm === undefined) return 'not_known';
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

// Which spacing a plot's width puts it on: decisions/0023.
const BLOCK_SPACED_UNDER_CM = 122;

function maxCm(range: CuratedRange | undefined): number | undefined {
  return range?.max;
}

function areaCm2Of(alongCm: number | undefined, acrossCm: number | undefined): number | null {
  if (alongCm === undefined || acrossCm === undefined) return null;
  const area = alongCm * acrossCm;
  return area > 0 ? area : null;
}

function squareCm2Of(sideCm: number | undefined): number | null {
  return areaCm2Of(sideCm, sideCm);
}

function narrowLadderCm2(sowing: CropRecord['sowing']): readonly (number | null)[] {
  return [
    squareCm2Of(maxCm(sowing.block_spacing_cm)),
    squareCm2Of(maxCm(sowing.spacing_in_row_cm)),
  ];
}

function ladderCm2(sowing: CropRecord['sowing'], widthCm: number): readonly (number | null)[] {
  if (widthCm < BLOCK_SPACED_UNDER_CM) return narrowLadderCm2(sowing);
  const acrossTheRows = areaCm2Of(maxCm(sowing.row_spacing_cm), maxCm(sowing.spacing_in_row_cm));
  return [acrossTheRows, ...narrowLadderCm2(sowing)];
}

interface Footprint {
  readonly cm2: number;
  readonly basis: CapacityBasis;
}

function isFigure(cm2: number | null): cm2 is number {
  return cm2 !== null;
}

function borrowedRung(rungs: readonly (number | null)[]): Footprint | null {
  const cm2 = rungs.find(isFigure);
  if (cm2 === undefined) return null;
  return { cm2, basis: 'the_ground_at_a_borrowed_spacing' };
}

function rungTaken(rungs: readonly (number | null)[]): Footprint | null {
  const [own = null, ...borrowed] = rungs;
  if (own !== null) return { cm2: own, basis: 'the_ground_at_its_spacing' };
  return borrowedRung(borrowed);
}

function footprintFor(crop: CropRecord | undefined, widthCm: number | undefined): Footprint | null {
  if (crop === undefined) return null;
  if (widthCm === undefined) return borrowedRung(narrowLadderCm2(crop.sowing));
  return rungTaken(ladderCm2(crop.sowing, widthCm));
}

interface Room {
  readonly count: number;
  readonly basis: CapacityBasis;
}

const ONE_EACH = 1;

function roomInEachContainer(container: Container, crop: CropRecord | undefined): Room {
  const footprint = crop === undefined ? null : rungTaken(narrowLadderCm2(crop.sowing));
  const areaCm2 = growingAreaCm2Each(container);
  const count = footprint === null || areaCm2 === null ? 0 : Math.floor(areaCm2 / footprint.cm2);
  if (footprint === null || count <= ONE_EACH) {
    return { count: ONE_EACH, basis: 'one_for_each_container' };
  }
  return { count, basis: footprint.basis };
}

export function plantsPerContainerFor(input: CapacityInput): PositiveInt {
  const shares = Math.max(1, Math.trunc(input.sharing));
  const each = roomInEachContainer(input.container, input.crop).count;
  return positiveInt(Math.max(ONE_EACH, Math.floor(each / shares)));
}

function roomFor(container: Container, crop: CropRecord | undefined, shares: PositiveInt): Room {
  if (!isPlot(container.kind)) {
    const each = roomInEachContainer(container, crop);
    return { count: Math.floor((each.count * container.quantity) / shares), basis: each.basis };
  }
  const footprint = footprintFor(crop, container.width_cm);
  const areaCm2 = bedGrowingAreaCm2(container);
  if (footprint === null || areaCm2 === null) {
    return { count: Math.floor(container.quantity / shares), basis: 'one_for_each_container' };
  }
  return { count: Math.floor(areaCm2 / shares / footprint.cm2), basis: footprint.basis };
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
