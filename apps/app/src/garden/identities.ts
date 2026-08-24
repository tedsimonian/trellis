import type { MintedGarden, NewPlantingInSpace } from '@trellis/db/garden';
import type { Planting } from '@trellis/domain';
import { z } from 'zod';

/**
 * What the database calls the things this garden names, and whose garden it is.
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
 *
 * **It also records whose garden the copy on this handset is**, which is the one
 * question a device cannot answer from the rows alone. A garden read back out of
 * the database is read as the signed-in gardener, so every space in the ledger
 * belongs to whoever the ledger names; a second gardener signing in on the same
 * handset owns none of it. See `belongsTo` and `garden/restore.ts`.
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
  /**
   * Optional, because a ledger written before the place travelled holds none.
   *
   * A required field here would discard every one of those entries wholesale,
   * which would cost a gardener every identity their handset had learned. What
   * an entry without one means is written on `MintedGarden`: this handset
   * cannot name the garden's place, so a bed added to it is written with a
   * place of its own.
   */
  location: z.string().min(1).optional(),
  containers: z.record(z.string().min(1), z.string().min(1)),
  /**
   * Optional, for the reason the place is: a ledger written before the plants
   * travelled holds none, and discarding those entries wholesale would cost a
   * gardener every identity their handset had learned.
   *
   * What an entry without one means is written on `MintedGarden`: this handset
   * cannot name the plants in that bed, so a count changed on one of them stays
   * on the handset.
   */
  plantings: z.record(z.string().min(1), z.string().min(1)).optional(),
});

const ledgerSchema = z.strictObject({
  /** Null where nobody has claimed the copy on this handset yet; see `belongsTo`. */
  profile: z.string().min(1).nullable(),
  spaces: z.record(z.string().min(1), mintedGardenSchema),
  /**
   * What the account still knows a space or a container by, where the gardener
   * has since called it something else and the account has not heard yet.
   *
   * Optional, for the reason the place and the plants are: a ledger written
   * before names could be changed holds none, and discarding those entries
   * wholesale would cost a gardener every identity their handset had learned.
   *
   * See `accountNameFor` for what it is for and why it is here rather than
   * beside the other answers the account is owed.
   */
  names: z.record(z.string().min(1), z.string().min(1)).optional(),
});

/** What the database calls each of this garden's spaces, by the device's own name for it. */
export type GardenIdentities = Readonly<Record<string, MintedGarden>>;

/** The whole ledger: whose garden this copy is, and what the database calls it. */
export type GardenLedger = z.infer<typeof ledgerSchema>;

/** Nothing recorded, which is what a garden written before this existed has. */
const NO_IDENTITIES: GardenIdentities = {};

/**
 * What the account still knows a space or a container by, where that has parted
 * from what the gardener calls it now. Keyed by the device's own identifier.
 */
export type AccountNames = Readonly<Record<string, string>>;

/** Nothing parted, which is every garden nobody has renamed anything in. */
export const NO_ACCOUNT_NAMES: AccountNames = {};

/** A ledger that names nobody and no space, which is what a fresh install holds. */
export const NO_LEDGER: GardenLedger = { profile: null, spaces: NO_IDENTITIES };

/**
 * What the device holds, or a ledger naming nothing.
 *
 * A malformed value is discarded rather than repaired, which is the rule every
 * store in this app keeps. It costs a link and not a garden, because a space
 * with no identity is asked for by name instead.
 *
 * @param stored - Whatever came off the device.
 * @returns The ledger.
 */
export function ledgerFrom(stored: unknown): GardenLedger {
  const parsed = ledgerSchema.safeParse(stored);
  return parsed.success ? parsed.data : NO_LEDGER;
}

/**
 * Whether the garden on this handset is the signed-in gardener's own.
 *
 * True where the ledger names them, and true where it names nobody at all. An
 * unclaimed ledger is a handset nothing has ever said belongs to anyone: it is
 * a fresh install, or a copy written before the ledger recorded an owner. The
 * first gardener to sign in claims it, because throwing away a garden that may
 * exist nowhere else would be worse than the one case it guards against, which
 * is a handset whose previous sign-out failed to clear its storage.
 *
 * False is the case that matters. Somebody else's garden must never be drawn
 * for the gardener in front of the phone, and a plant they add to it would
 * reach nothing, because every write is scoped to the caller's own rows.
 *
 * @param ledger - What the device holds.
 * @param profile - The signed-in gardener, which is their auth user's id.
 * @returns Whether this handset's garden is theirs.
 */
export function belongsTo(ledger: GardenLedger, profile: string): boolean {
  return ledger.profile === null || ledger.profile === profile;
}

/**
 * The ledger with this gardener named as its owner.
 *
 * The spaces are kept, because an unclaimed ledger is this gardener's own copy
 * from before the owner was recorded. A ledger already naming somebody else is
 * never handed here: the caller clears the handset first, which is what
 * `garden/restore.ts` does.
 *
 * @param ledger - What the device holds.
 * @param profile - The signed-in gardener.
 * @returns The ledger to store.
 */
export function claimedBy(ledger: GardenLedger, profile: string): GardenLedger {
  return { ...ledger, profile };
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
 * The identity one `add_planting` call answered with, or null.
 *
 * The function returns the `plantings` row it wrote, which PostgREST hands over
 * as a bare string. Read as unknown and parsed, for the reason the garden's own
 * identities are: the client carries no generated database types yet.
 *
 * @param answer - Whatever the call returned.
 * @returns The identity, or null where the answer was not one.
 */
export function plantingIdentityFrom(answer: unknown): string | null {
  const parsed = z.string().min(1).safeParse(answer);
  return parsed.success ? parsed.data : null;
}

/**
 * What the account still knows one thing by, which is what recognises a garden.
 *
 * `link-space.ts` finds the row behind a space the ledger cannot name by four
 * columns, and it argued that nothing in the app could change any of them:
 * "there is no rename, no re-siting and no change of what a space is under". The
 * first of those three is no longer true, and a space fingerprinted under a name
 * the account has never heard answers to no row at all. That is worse than a
 * lost link: `garden/catch-up.ts` reads a space it cannot recognise as a garden
 * the account does not hold, and would write the whole garden a second time.
 *
 * So the name the account still knows a thing by is written down the moment the
 * gardener calls it something else, and the recognition fingerprints against
 * that rather than against the word now on the screen. It is kept here rather
 * than with the answers the account is owed in `edits.ts` because those live for
 * one run of the app and this has to outlive a relaunch: a phone with no signal
 * is exactly where a bed gets renamed.
 *
 * It is cleared when the rename lands, because from then on the account really
 * does know the thing by the name on the screen.
 *
 * @param names - What the account still knows things by.
 * @param id - The identifier the device knows the space or container by.
 * @param onScreen - What the gardener calls it now, which is the answer where
 *        the two have never parted.
 * @returns The name the account holds.
 */
export function accountNameFor(names: AccountNames, id: string, onScreen: string): string {
  return names[id] ?? onScreen;
}

/**
 * What the account still knows this handset's things by.
 *
 * @param ledger - What the device holds.
 * @returns The names, or none.
 */
export function accountNamesIn(ledger: GardenLedger): AccountNames {
  return ledger.names ?? NO_ACCOUNT_NAMES;
}

/**
 * The ledger told that the account still knows one thing by an older name.
 *
 * Recorded once and not again, because the account's own name does not move
 * until a send lands: a gardener who renames a bed twice with no signal has left
 * the account holding the name it held before either of them.
 *
 * @param ledger - What the device holds.
 * @param id - The identifier the device knows the space or container by.
 * @param name - The name the account holds, which is the one being replaced.
 * @returns The ledger to store.
 */
export function withAccountName(ledger: GardenLedger, id: string, name: string): GardenLedger {
  if (ledger.names?.[id] !== undefined) return ledger;
  return { ...ledger, names: { ...ledger.names, [id]: name } };
}

/**
 * The ledger told that the account has caught up with one name.
 *
 * @param ledger - What the device holds.
 * @param id - The identifier the device knows the space or container by.
 * @returns The ledger to store.
 */
export function withoutAccountName(ledger: GardenLedger, id: string): GardenLedger {
  const held = ledger.names;
  if (held?.[id] === undefined) return ledger;
  // Dropped rather than set to the name that landed, because an entry means the
  // two have parted and this is the moment they met again.
  const names = Object.fromEntries(Object.entries(held).filter(([known]) => known !== id));
  return { ...ledger, names };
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
  current: GardenLedger,
  spaceId: string,
  minted: MintedGarden,
): GardenLedger {
  return { ...current, spaces: { ...current.spaces, [spaceId]: minted } };
}

/**
 * What the database calls one space, or null where the app has never been told.
 *
 * @param identities - The spaces the ledger names.
 * @param spaceId - The identifier the device knows the space by.
 * @returns The identities, or null.
 */
export function mintedFor(identities: GardenIdentities, spaceId: string): MintedGarden | null {
  return identities[spaceId] ?? null;
}

/**
 * The place the account already holds for this garden, or null where the ledger
 * names none.
 *
 * **Any space's, because where a garden is is an account fact rather than a
 * bed's.** `onboarding/carry-over.ts` never asks a gardener for their town a
 * second time and `you/place.ts` reads the place off the first space, both on
 * the design system's own rule that every space of a garden carries the same
 * one. So the first entry that names a place is this garden's place, and the
 * order the ledger happens to be in decides nothing.
 *
 * A garden written before `0021_add_space.sql` really does have one `locations`
 * row per bed. They are the same place written more than once, so taking any of
 * them attaches the next bed to a row the garden already sits in, which is the
 * whole of what this is for.
 *
 * Null is a handset that cannot name the place at all: a garden that has never
 * reached the account, or one whose identities were never kept. There is
 * nothing to attach a bed to, and `create_garden` is what writes a bed with a
 * place of its own.
 *
 * @param identities - The spaces the ledger names.
 * @returns The place, or null.
 */
export function placeFor(identities: GardenIdentities): string | null {
  for (const minted of Object.values(identities)) {
    if (minted.location !== undefined) return minted.location;
  }
  return null;
}

/**
 * What the database calls one plant, or null where the app has never been told.
 *
 * Null is a bed whose ledger entry predates the plantings travelling, or one
 * recognised by `link-space.ts` rather than written. A count changed on such a
 * plant stays on the handset, because a request naming a made-up identifier
 * would be refused by the function and would deserve to be.
 *
 * @param minted - What the database calls the space the plant stands in.
 * @param plantingId - The identifier the device knows the planting by.
 * @returns The identity, or null.
 */
export function plantingIdentityFor(minted: MintedGarden, plantingId: string): string | null {
  return minted.plantings?.[plantingId] ?? null;
}

/**
 * The same identities with the plants a later write named added to them.
 *
 * Folded into whatever the entry already held rather than replacing it, because
 * a bed gains plants one flow at a time and each one names only its own.
 *
 * @param minted - What the database calls the space and everything in it.
 * @param plantings - The plants that write named, by the device's own name for them.
 * @returns The identities to record.
 */
export function withPlantingIdentities(
  minted: MintedGarden,
  plantings: Readonly<Record<string, string>>,
): MintedGarden {
  return { ...minted, plantings: { ...minted.plantings, ...plantings } };
}

/**
 * The same identities with a container a later write named added to them.
 *
 * Folded into whatever the entry already held, exactly as the plants are: a bed
 * gains containers one at a time, and each write names only the one it added.
 * Without it a plant put into the new bed afterwards has nowhere to stand, since
 * `plantingTarget` reads a container's identity out of this same map.
 *
 * @param minted - What the database calls the space and everything in it.
 * @param key - The identifier the device knows the container by.
 * @param containerId - What the database called the row it wrote.
 * @returns The identities to record.
 */
export function withContainerIdentity(
  minted: MintedGarden,
  key: string,
  containerId: string,
): MintedGarden {
  return { ...minted, containers: { ...minted.containers, [key]: containerId } };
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
