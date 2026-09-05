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
 * It takes the spaces rather than the season, as `isTheOnlyContainer` below
 * takes the space rather than the season, because three surfaces ask it and only
 * one of them is holding a wire: `withoutRemoved` asks it of the season it is
 * about to write, `removal/write.ts` asks it of the garden the act was handed
 * before it tells the account anything, and `removal/ask.ts` asks it to know
 * which sentence the failure card says. Counting the garden in each of them
 * would be three places for them to disagree about one bed, which is the
 * argument `garden/containers.ts` already makes for reading this rule rather
 * than restating it.
 *
 * @param spaces - The spaces the garden holds.
 * @returns True where the garden holds one space.
 */
export function isTheOnlySpace(spaces: readonly GardenSpace[]): boolean {
  return spaces.length <= 1;
}

/**
 * Whether this is the only thing left in a bed to plant in.
 *
 * The account refuses the last live container by name, in `archive_container`,
 * and the row on the container's own settings screen says so rather than
 * disappearing: *This is the only thing in this bed to plant in. Deleting the bed
 * is how it goes.* This is the third statement of the same rule, at the point the
 * season is written, in the shape `isTheOnlySpace` above takes: a space with
 * nothing to plant in is a space the flows that add a plant cannot use, and a
 * screen is not a guarantee.
 *
 * @param space - The space the container stands in, or undefined where the season
 *        no longer holds it.
 * @param containerId - The container being taken out.
 * @returns True where taking it out would leave the bed with nothing.
 */
export function isTheOnlyContainer(space: GardenSpace | undefined, containerId: string): boolean {
  if (space === undefined) return false;
  return space.containers.length <= 1 && space.containers.some((one) => one.id === containerId);
}

/**
 * Whether this removal would take the last of something a garden needs one of.
 *
 * The two refusals read as one question here rather than as two guards on the
 * way through `withoutRemoved`, so that function stays a statement of what a
 * removal does rather than a list of what it declines.
 *
 * @param wire - The season as it stands.
 * @param removal - What the gardener is taking out.
 * @returns True where the device refuses it.
 */
function isTheLastOfItsKind(wire: WireSeededSeason, removal: Removal): boolean {
  if (removal.kind === 'space') return isTheOnlySpace(wire.spaces);
  if (removal.kind !== 'container') return false;
  return isTheOnlyContainer(
    wire.spaces.find((space) => space.id === removal.spaceId),
    removal.containerId,
  );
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
function withoutOneThing(spaces: readonly GardenSpace[], removal: Removal): readonly GardenSpace[] {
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
  // Never the last space and never the last container in a bed. The row that
  // opens each screen already says so; the account refuses the last container by
  // name and refuses nothing at all for the last space, which is why
  // `removal/write.ts` stops that one act before it tells the account anything.
  // This is the guard on the same two rules at the point the season is written,
  // because a season with no space in it cannot be read back at all and a bed
  // with nothing to plant in is a bed no flow that adds a plant can use.
  if (isTheLastOfItsKind(wire, removal)) return wire;
  const spaces = withoutOneThing(wire.spaces, removal);
  if (sameSpaces(wire.spaces, spaces)) return wire;
  return { ...wire, spaces };
}
