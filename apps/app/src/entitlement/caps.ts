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
 *
 * **No cap is set today.** The allowances the app passes in meter nothing while
 * the MVP is being tested, so every function here answers null or nothing at
 * all, which is the answer each of them already had for a plan that sets no
 * figure. Nothing here changed for it: see `MVP_ALLOWANCES` in
 * `@trellis/domain` and `plan.ts` beside this file.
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
 * Which ceiling stops the gardener adding a plant, or null where none does.
 *
 * The plantings ceiling alone, and that is the whole difference from the space
 * above it. This flow describes no place and buys no container: it stands in a
 * space that already exists and puts one more thing in a container that already
 * exists, so the other two counts cannot move and asking about them would refuse
 * a gardener for room they were not spending.
 *
 * Asked before the flow starts, for the reason the space one is: a refusal at
 * the door is honest and a refusal after the question has been answered is not.
 *
 * @param caps - Where the garden stands against the plan.
 * @returns The ceiling that stops it, or null.
 */
export function heldFromAddingAPlant(caps: GardenCaps): HeldBy | null {
  return heldAt('plantings', caps.plantings);
}

/**
 * Which ceiling stops the gardener adding a container, or null where none does.
 *
 * The containers ceiling alone, and never the spaces one: this flow stands in a
 * bed that already exists and puts one more thing to plant in inside it, so the
 * count of places cannot move. The plantings ceiling is left out for the same
 * reason `heldFromAddingAPlant` leaves the other two out: a container is
 * described empty, and what grows in it is added afterwards from the bed's own
 * control. That holds only while the run asks the three questions
 * `garden-containers.html` draws as built; the day the second half of its third
 * question lands, saying something is already growing in a container writes a
 * planting, and this becomes the pair.
 *
 * Asked before the flow starts, for the reason the other two are: a refusal at
 * the door is honest and a refusal after three questions have been answered is
 * not.
 *
 * @param caps - Where the garden stands against the plan.
 * @returns The ceiling that stops it, or null.
 */
export function heldFromAddingAContainer(caps: GardenCaps): HeldBy | null {
  return heldAt('containers', caps.containers);
}

/**
 * The room one more container has, which is what the garden has not already spent.
 *
 * No plantings at all, and nought rather than null, which is the same reading
 * `roomForAPlant` makes the other way round: null on this shape means the plan
 * sets no ceiling, and this flow adds no planting at all, so there is none to
 * offer.
 *
 * @param caps - Where the garden stands.
 * @returns What the flow may still describe.
 */
export function roomForAContainer(caps: GardenCaps): FlowRoom {
  return { containers: caps.containers.left, plantings: 0 };
}

/**
 * The room one more plant has, which is what the garden has not already spent.
 *
 * No containers at all, and nought rather than null: null on this shape means
 * the plan sets no ceiling, which is the opposite of what is true here. This
 * flow adds none, so there is none to offer.
 *
 * @param caps - Where the garden stands.
 * @returns What the flow may still add.
 */
export function roomForAPlant(caps: GardenCaps): FlowRoom {
  return { containers: 0, plantings: caps.plantings.left };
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
