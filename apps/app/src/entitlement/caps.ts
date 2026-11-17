import {
  ceilingState,
  gardenScale,
  type CeilingState,
  type GardenCeiling,
  type GardenSpace,
  type PlanAllowances,
} from '@trellis/domain';

export interface GardenCaps {
  readonly spaces: CeilingState;
  readonly containers: CeilingState;
  readonly plantings: CeilingState;
}

export function gardenCaps(spaces: readonly GardenSpace[], allowances: PlanAllowances): GardenCaps {
  const scale = gardenScale(spaces);
  return {
    spaces: ceilingState(scale, allowances, 'spaces'),
    containers: ceilingState(scale, allowances, 'containers'),
    plantings: ceilingState(scale, allowances, 'plantings'),
  };
}

export interface FlowRoom {
  readonly containers: number | null;
  readonly plantings: number | null;
}

export function roomForAFirstGarden(allowances: PlanAllowances): FlowRoom {
  return { containers: allowances.garden.containers, plantings: allowances.garden.plantings };
}

export function roomForAnotherSpace(caps: GardenCaps): FlowRoom {
  return { containers: caps.containers.left, plantings: caps.plantings.left };
}

export interface CapReached {
  readonly cap: GardenCeiling;
  readonly ceiling: number;
}

function capReachedAt(cap: GardenCeiling, state: CeilingState): CapReached | null {
  return state.reached && state.ceiling !== null ? { cap, ceiling: state.ceiling } : null;
}

export function capStopsAddingASpace(caps: GardenCaps): CapReached | null {
  return (
    capReachedAt('spaces', caps.spaces) ??
    capReachedAt('containers', caps.containers) ??
    capReachedAt('plantings', caps.plantings)
  );
}

export function capStopsAddingAPlant(caps: GardenCaps): CapReached | null {
  return capReachedAt('plantings', caps.plantings);
}

export function capStopsAddingAContainer(caps: GardenCaps): CapReached | null {
  return capReachedAt('containers', caps.containers);
}

export function roomForAContainer(caps: GardenCaps): FlowRoom {
  return { containers: caps.containers.left, plantings: 0 };
}

export function plantingRoomIsSpent(picks: readonly string[], left: number | null): boolean {
  return left !== null && picks.length >= left;
}

export function refusesPick(picks: readonly string[], slug: string, left: number | null): boolean {
  return !picks.includes(slug) && plantingRoomIsSpent(picks, left);
}
