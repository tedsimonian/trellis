import {
  capState,
  gardenScale,
  type CapState,
  type GardenCap,
  type GardenSpace,
  type PlanAllowances,
} from '@trellis/domain';

/**
 * Where the gardener's own garden stands against the plan's three ceilings, and
 * what each surface may therefore offer.
 *
 * Pure, like every other decision in this app, so the counts that change what a
 * screen offers are testable without a device. The screens read a verdict and
 * draw it; nothing here draws and nothing here reads a clock or a store.
 *
 * **A cap stops a garden growing and never takes anything away.** Every rule
 * below is about what may be added next, so a gardener whose plan changed under
 * them keeps every space, container and planting they already have. That is why
 * `capState` floors its remainder at nought rather than reporting a debt.
 */

/** Where the garden stands against each of the three ceilings. */
export interface GardenCaps {
  readonly spaces: CapState;
  readonly containers: CapState;
  readonly plantings: CapState;
}

/**
 * Where a garden stands against every ceiling its plan sets.
 *
 * @param spaces - Every space the gardener has.
 * @param allowances - What their plan allows.
 * @returns The three verdicts.
 */
export function gardenCaps(spaces: readonly GardenSpace[], allowances: PlanAllowances): GardenCaps {
  const scale = gardenScale(spaces);
  return {
    spaces: capState(scale, allowances, 'spaces'),
    containers: capState(scale, allowances, 'containers'),
    plantings: capState(scale, allowances, 'plantings'),
  };
}

/**
 * How much room a flow that describes one more space has to work with.
 *
 * Null on a count means the plan sets no ceiling for it, which is what every
 * screen reading this treats as "offer everything".
 */
export interface FlowRoom {
  /** How many more individual containers the plan holds. */
  readonly containers: number | null;
  /** How many more plantings it holds. */
  readonly plantings: number | null;
}

/** The room a first garden has, which is the whole of what the plan allows. */
export function roomForAFirstGarden(allowances: PlanAllowances): FlowRoom {
  return { containers: allowances.garden.containers, plantings: allowances.garden.plantings };
}

/**
 * The room one more space has, which is what the garden has not already spent.
 *
 * @param caps - Where the garden stands.
 * @returns What the flow may still describe.
 */
export function roomForAnotherSpace(caps: GardenCaps): FlowRoom {
  return { containers: caps.containers.left, plantings: caps.plantings.left };
}

/** A ceiling that has been reached, and what it holds. */
export interface HeldBy {
  readonly cap: GardenCap;
  readonly ceiling: number;
}

/** That ceiling where it has been reached, and nothing where it has not. */
function heldAt(cap: GardenCap, state: CapState): HeldBy | null {
  return state.reached && state.ceiling !== null ? { cap, ceiling: state.ceiling } : null;
}

/**
 * Which ceiling stops the gardener adding a space, or null where none does.
 *
 * All three and not the space count alone, because a flow that started and then
 * refused the second question would be the six-questions-then-no the caps exist
 * to prevent. The order is the order a gardener would meet them: the space
 * itself, then what would go in it, then what would grow in that.
 *
 * @param caps - Where the garden stands against the plan.
 * @returns The ceiling that stops it, or null.
 */
export function heldFromAddingASpace(caps: GardenCaps): HeldBy | null {
  return (
    heldAt('spaces', caps.spaces) ??
    heldAt('containers', caps.containers) ??
    heldAt('plantings', caps.plantings)
  );
}

/**
 * Whether the plan has room for one more planting.
 *
 * @param picks - What is ticked.
 * @param left - How many more plantings the plan holds, or null for no ceiling.
 * @returns True where it has none.
 */
export function plantingRoomIsSpent(picks: readonly string[], left: number | null): boolean {
  return left !== null && picks.length >= left;
}

/**
 * Whether ticking one more crop is more than the plan holds.
 *
 * Unticking is never refused, and neither is pressing something already ticked,
 * so this asks only about the crops that are not on the list yet.
 *
 * @param picks - What is ticked.
 * @param slug - The crop being pressed.
 * @param left - How many more plantings the plan holds, or null for no ceiling.
 * @returns True where the press does nothing.
 */
export function refusesPick(picks: readonly string[], slug: string, left: number | null): boolean {
  return !picks.includes(slug) && plantingRoomIsSpent(picks, left);
}
