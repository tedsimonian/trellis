import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace } from '@trellis/domain';

import type { Season } from '../day/season';

/**
 * The gardener's own garden, and the one place a stored garden becomes a drawn one.
 *
 * The same seam `seasonFromWire` is for the day. A season carries one space
 * today, whether it is the seeded one or the one onboarding just wrote, so the
 * garden is that space and the curated records behind its plantings. When a
 * gardener can add a second space, their spaces arrive from Supabase in this
 * shape and only this function changes; everything above it already reads a
 * domain type.
 *
 * The list is what the whole Garden tab is built on, because the surface changes
 * shape with how many spaces are in it. One space is the garden and has no
 * switcher at all; the ladder in `scale.ts` is the rest of that story.
 */

/** Everything the Garden tab draws from. */
export interface Garden {
  /** The gardener's spaces, in the order they were added. */
  readonly spaces: readonly GardenSpace[];
  /** The curated record behind every crop planted in any of them, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
}

/**
 * The garden a season describes.
 *
 * @param season - The gardener's season.
 * @returns The spaces and the records their plantings were curated from.
 */
export function gardenOf(season: Season): Garden {
  return { spaces: [season.space], crops: season.crops };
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
