import type { GardenSpace } from '@trellis/domain';

import type { WireSeededSeason } from '../generated/seeded-season';

import type { Removal } from './ask';

/**
 * The season with the thing the gardener took out no longer in it.
 *
 * **The device drops it and the account keeps a mark.** Nothing but the account
 * is really deleted: a space and a container are archived and a plant is written
 * `removed`, which is what `0037_before_something_is_gone.sql` is built around
 * and what makes the diary sentence on the confirmation screen true. Those marks
 * are the account's memory of what went, so a reinstall does not bring the bed
 * back: `garden/read-garden.ts` asks for live spaces and live containers, and
 * `garden/restore.ts` drops a planting the account holds as `removed`.
 *
 * On the handset the thing simply goes. `component-confirm-destructive.html`
 * says what that is for: "The screen closes onto the surface the thing used to
 * be on, and the thing is not there. That is the receipt." A planting left
 * standing as `removed` would draw a chip on the bed the gardener has just
 * cleared, which is the opposite of a receipt.
 *
 * Pure, and it changes the garden alone. Rebuilding the plan around the garden
 * it hands back is `removedSeason` in `season/replan.ts`, for the reason every
 * other change to a garden rebuilds: the hour a week is the gardener's rather
 * than the bed's, so work a bed stops asking for lets work in another bed
 * through.
 */

/**
 * Whether this is the only space the gardener has left.
 *
 * A season names at least one garden space, which `spacesOf` in
 * `day/season.ts` states as a type rather than as a check, so the last one
 * cannot be taken out on the device at all. It is refused rather than half
 * built, in the shape `garden-containers.html` publishes for the last container
 * in a bed: the row keeps its place and says the reason and the way out.
 *
 * @param wire - The season as it stands.
 * @returns True where the garden holds one space.
 */
export function isTheOnlySpace(wire: WireSeededSeason): boolean {
  return wire.spaces.length <= 1;
}

/** The same space, less one container and everything standing in it. */
function withoutContainer(space: GardenSpace, containerId: string): GardenSpace {
  return {
    ...space,
    containers: space.containers.filter((container) => container.id !== containerId),
    plantings: space.plantings.filter((planting) => planting.container_id !== containerId),
  };
}

/** The same space, less one planting. */
function withoutPlanting(space: GardenSpace, plantingId: string): GardenSpace {
  return {
    ...space,
    plantings: space.plantings.filter((planting) => planting.id !== plantingId),
  };
}

/**
 * The same garden with one thing out of it, or the same garden untouched.
 *
 * The same array back where nothing matched, which is what lets the caller tell
 * a removal that changed the garden from one that named something the season no
 * longer holds. That second case is a race rather than a fault: the confirmation
 * screen is pushed over a tab that goes on rebuilding behind it.
 */
function withoutOneThing(
  spaces: readonly GardenSpace[],
  removal: Removal,
): readonly GardenSpace[] {
  if (removal.kind === 'account') return spaces;
  if (removal.kind === 'space') return spaces.filter((space) => space.id !== removal.spaceId);
  return spaces.map((space) => {
    if (space.id !== removal.spaceId) return space;
    return removal.kind === 'container'
      ? withoutContainer(space, removal.containerId)
      : withoutPlanting(space, removal.plantingId);
  });
}

/** Whether two gardens are the very same spaces. */
function sameSpaces(was: readonly GardenSpace[], is: readonly GardenSpace[]): boolean {
  return was.length === is.length && was.every((space, at) => space === is[at]);
}

/**
 * The season without the thing that has gone.
 *
 * The same season back where nothing changed, which is what stops a write and a
 * rebuild firing on a removal the garden had already lost.
 *
 * @param wire - The season as it stands.
 * @param removal - What the gardener took out.
 * @returns The season to store, before the plan is rebuilt around it.
 */
export function withoutRemoved(wire: WireSeededSeason, removal: Removal): WireSeededSeason {
  // The account is not a change to one garden: everything on this handset goes
  // with the session, through the third act of `performSignOut`. See
  // `removal/write.ts`.
  if (removal.kind === 'account') return wire;
  // Never the last one, for the reason `isTheOnlySpace` gives. The row that
  // opens the screen already says so, and this is the second guard on the same
  // rule at the point the season is written, because a season with no space in
  // it cannot be read back at all.
  if (removal.kind === 'space' && isTheOnlySpace(wire)) return wire;
  const spaces = withoutOneThing(wire.spaces, removal);
  if (sameSpaces(wire.spaces, spaces)) return wire;
  return { ...wire, spaces };
}
