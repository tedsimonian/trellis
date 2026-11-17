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

export interface HeldBy {
  readonly cap: GardenCeiling;
  readonly ceiling: number;
}

function heldAt(cap: GardenCeiling, state: CeilingState): HeldBy | null {
  return state.reached && state.ceiling !== null ? { cap, ceiling: state.ceiling } : null;
}

export function heldFromAddingASpace(caps: GardenCaps): HeldBy | null {
  return (
    heldAt('spaces', caps.spaces) ??
    heldAt('containers', caps.containers) ??
    heldAt('plantings', caps.plantings)
  );
}

export function heldFromAddingAPlant(caps: GardenCaps): HeldBy | null {
  return heldAt('plantings', caps.plantings);
}

export function heldFromAddingAContainer(caps: GardenCaps): HeldBy | null {
  return heldAt('containers', caps.containers);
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
