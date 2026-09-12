import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, GardenSpace } from '@trellis/domain';

import type { Season } from '../day/season';

/**
 * The gardener's own garden, and the one place a stored garden becomes a drawn one.
 *
 * The same seam `seasonFromWire` is for the day. A season names every space the
 * gardener has, whether that is the one onboarding wrote or the one the add-a-space
 * flow added to it, so the garden is those spaces and the curated records behind
 * their plantings. When the spaces arrive from Supabase instead, only this
 * function changes; everything above it already reads a domain type.
 *
 * The list is what the whole Garden tab is built on, because the surface changes
 * shape with how many spaces are in it. One space is the garden, so the tab
 * opens on it rather than on a list of one; the ladder in `scale.ts` is the rest
 * of that story.
 */

/** Everything the Garden tab draws from. */
export interface Garden {
  /** The gardener's spaces, in the order they were added. */
  readonly spaces: readonly GardenSpace[];
  /** The curated record behind every crop planted in any of them, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
  /**
   * The cell the whole garden is planned against, terrain guard already applied.
   *
   * One cell for every space, because a garden is a place: the spaces a gardener
   * adds are the beds and pots at one address, and the season carries a single
   * derived cell for it. It is here because a plant's own row and its own screen
   * state one fact the bed cannot answer on its own, which is whether the
   * calendar has run past a plant that is still waiting to go in. See
   * `sowing-closed.ts`.
   */
  readonly climate: ClimateCell;
}

/**
 * The garden a season describes.
 *
 * @param season - The gardener's season.
 * @returns The spaces and the records their plantings were curated from.
 */
export function gardenOf(season: Season): Garden {
  return { spaces: season.spaces, crops: season.crops, climate: season.climate };
}

/**
 * One space by identifier, or the first one when the identifier names nothing.
 *
 * The Garden tab always has a space open, so "no such space" is a state the
 * screen cannot draw rather than one it should report. It is reachable only
 * after a space is archived on another device, which is a race and not a fault
 * the gardener caused, so the garden opens on what is left of it.
 *
 * @param garden - The garden.
 * @param id - The space the screen last had open.
 * @returns The space, or null for a garden with nothing in it.
 */
export function spaceOf(garden: Garden, id: string | null): GardenSpace | null {
  return garden.spaces.find((space) => space.id === id) ?? garden.spaces[0] ?? null;
}

/**
 * One space by identifier, and null where the garden does not hold it.
 *
 * The exact lookup, which is what a pushed screen needs: the tab always has a
 * space open and falls back to whatever is left, and a plant screen or a setup
 * screen opened on a bed that has since gone must say so rather than quietly
 * draw a different bed's plants under the name in its bar. That is the same
 * answer `nameRowFor` gives for the same reason, and `missing-answer.ts` is what
 * the caller draws for it.
 *
 * @param garden - The garden.
 * @param id - The space the route names.
 * @returns The space, or null.
 */
export function spaceNamed(garden: Garden, id: string): GardenSpace | null {
  return garden.spaces.find((space) => space.id === id) ?? null;
}
