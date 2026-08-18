import type { MintedGarden, NewPlantingInSpace } from '@trellis/db/garden';
import type { Planting } from '@trellis/domain';
import { z } from 'zod';

/**
 * What the database calls the things this garden names.
 *
 * The app keys its garden on identifiers it minted itself, because a space is a
 * fact on the phone before it is a row anywhere: onboarding writes the device
 * copy first and only then reaches for the network, so that a gardener who has
 * just answered seven screens loses nothing to a database that is briefly not
 * there. Postgres mints its own identity for every row it writes. Nothing joins
 * the two, and until `create_garden` handed its identities back there was
 * nothing that could: a plant added after setting up landed on the device and
 * reached the database never.
 *
 * This is that join, and it is a record of what was read rather than a rule for
 * working it out. Each entry is exactly the document `create_garden` answered
 * with, under the identifier the device knows that space by.
 *
 * Its own store rather than a field on the season, because the season is the
 * plan and is rebuilt from today every time the garden grows, and this is a fact
 * about rows that does not change when a plan does.
 *
 * A lost or unreadable ledger costs one link and not the garden: `link-space.ts`
 * asks the database to name a space the app holds no identity for, which is the
 * same path a garden written before any of this existed takes.
 */

/**
 * One space's identities, as both the function and the store state them.
 *
 * One schema for both because they are one shape: what `create_garden` answers
 * with is exactly what is kept. A second shape here would be a second thing to
 * keep in step with the migration.
 */
const mintedGardenSchema = z.strictObject({
  space: z.string().min(1),
  containers: z.record(z.string().min(1), z.string().min(1)),
});

const identitiesSchema = z.record(z.string().min(1), mintedGardenSchema);

/** What the database calls each of this garden's spaces, by the device's own name for it. */
export type GardenIdentities = Readonly<Record<string, MintedGarden>>;

/** Nothing recorded, which is what a garden written before this existed has. */
export const NO_IDENTITIES: GardenIdentities = {};

/**
 * What the device holds, or nothing.
 *
 * A malformed value is discarded rather than repaired, which is the rule every
 * store in this app keeps. It costs a link and not a garden, because a space
 * with no identity is asked for by name instead.
 *
 * @param stored - Whatever came off the device.
 * @returns The identities.
 */
export function identitiesFrom(stored: unknown): GardenIdentities {
  const parsed = identitiesSchema.safeParse(stored);
  return parsed.success ? parsed.data : NO_IDENTITIES;
}

/**
 * The identities one `create_garden` call answered with, or null.
 *
 * The client carries no generated database types, so what Supabase hands back
 * is untyped. Read as unknown and parsed, rather than declared as a shape
 * nothing checks; slice 5 generates the types and this becomes the parse of a
 * value that already has one.
 *
 * @param answer - Whatever the call returned.
 * @returns The identities, or null where the answer was not one.
 */
export function mintedFrom(answer: unknown): MintedGarden | null {
  const parsed = mintedGardenSchema.safeParse(answer);
  return parsed.success ? parsed.data : null;
}

/**
 * The ledger with one more space in it.
 *
 * @param current - The ledger as it stands.
 * @param spaceId - The identifier the device knows the space by.
 * @param minted - What the database calls it and the containers in it.
 * @returns The ledger to store.
 */
export function withSpaceIdentity(
  current: GardenIdentities,
  spaceId: string,
  minted: MintedGarden,
): GardenIdentities {
  return { ...current, [spaceId]: minted };
}

/**
 * What the database calls one space, or null where the app has never been told.
 *
 * @param identities - The ledger.
 * @param spaceId - The identifier the device knows the space by.
 * @returns The identities, or null.
 */
export function mintedFor(identities: GardenIdentities, spaceId: string): MintedGarden | null {
  return identities[spaceId] ?? null;
}

/** The two rows one planting goes into, as `add_planting` addresses them. */
export type PlantingTarget = Pick<NewPlantingInSpace, 'garden_space_id' | 'container_id'>;

/**
 * Where one planting goes in the database, or null where nothing names it.
 *
 * Both halves come from the same document, so the two columns a planting
 * carries cannot disagree about which space its container is in. Null where the
 * container has no identity: that is a container the ledger was written before,
 * and a planting sent with a made-up identifier would be refused by the function
 * anyway and would deserve to be.
 *
 * @param minted - What the database calls the space the planting is going into.
 * @param planting - The planting, as the device's own copy holds it.
 * @returns The two identifiers, or null.
 */
export function plantingTarget(minted: MintedGarden, planting: Planting): PlantingTarget | null {
  const container = minted.containers[planting.container_id];
  if (container === undefined) return null;
  return { garden_space_id: minted.space, container_id: container };
}
