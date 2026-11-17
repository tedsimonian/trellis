import type { GardenSpace } from './garden.js';

export type Ceiling = number | null;

export interface GardenCeilings {
  readonly spaces: Ceiling;
  readonly containers: Ceiling;
  readonly plantings: Ceiling;
}

export interface PlanAllowances {
  readonly garden: GardenCeilings;
}

export const MVP_ALLOWANCES: PlanAllowances = {
  garden: { spaces: null, containers: null, plantings: null },
};

export interface GardenScale {
  readonly spaces: number;
  readonly containers: number;
  readonly plantings: number;
}

export function containerCount(space: GardenSpace): number {
  return space.containers.reduce((total, container) => total + container.quantity, 0);
}

export function gardenScale(spaces: readonly GardenSpace[]): GardenScale {
  let containers = 0;
  let plantings = 0;
  for (const space of spaces) {
    containers += containerCount(space);
    plantings += space.plantings.length;
  }
  return { spaces: spaces.length, containers, plantings };
}

export type GardenCap = keyof GardenCeilings;

export interface CapState {
  readonly held: number;
  readonly ceiling: Ceiling;
  readonly left: number | null;
  readonly reached: boolean;
}

export function capState(scale: GardenScale, allowances: PlanAllowances, cap: GardenCap): CapState {
  const held = scale[cap];
  const ceiling = allowances.garden[cap];
  if (ceiling === null) return { held, ceiling, left: null, reached: false };
  const left = Math.max(0, ceiling - held);
  return { held, ceiling, left, reached: left === 0 };
}
