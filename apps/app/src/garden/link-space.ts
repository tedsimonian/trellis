import { heldSpaceIdentitySchema, type MintedGarden } from '@trellis/db/garden';
import type { Container, GardenSpace } from '@trellis/domain';
import { z } from 'zod';

import { accountNameFor, type AccountNames } from './identities';

/**
 * Finding a garden the database already holds, for the one case where nothing
 * handed its identities over.
 *
 * `create_garden` now answers with every identity it minted, so a garden made
 * from this version onwards is linked exactly, at the moment the rows are
 * written, by reading the source of truth rather than by working anything out.
 * A garden written before that answered with the space alone, and the phone
 * discarded even that. Those rows exist and nothing points at them.
 *
 * This is the only thing that can be done about it: ask the gardener for
 * nothing, ask the database which spaces they own, and see which of them is the
 * space in hand. It is not how identities are learned; it is how a garden of
 * that age is caught up, once, after which the ledger answers and this is never
 * reached again for that space.
 *
 * **A space is recognised by the name the account holds, its exposure, its
 * placement and its cell.** Every one of those was written from the device's own
 * copy by `create_garden`, and the last three cannot be changed from anywhere in
 * the app: there is no re-siting and no change of what a space is under.
 *
 * The name was in that list until `0025_what_a_gardener_calls_a_bed.sql`, and it
 * is why the fingerprint no longer reads the space's own `name`. A gardener may
 * now call a bed something else, and a bed fingerprinted under a word the
 * account has never heard answers to no row at all: `garden/catch-up.ts` would
 * read that as a garden the account does not hold and write the whole thing
 * again. So the ledger records what the account still knows a bed by from the
 * moment the two part, and this reads that; see `accountNameFor` in
 * `identities.ts`. The same holds for a container's own label inside a matched
 * space.
 *
 * **Where two rows answer to that, neither is taken.** A gardener with two beds
 * alike in all four is a gardener whose two beds this cannot tell apart, and
 * guessing which one a plant belongs in would be the product inventing a fact
 * about their garden. The same holds for the containers inside a matched space.
 * The plant then stays on the device, which is where it was before any of this.
 *
 * **Two rows answering and no row answering are the same answer to a plant and
 * opposite answers to a garden.** Adding a plant only wants to know whether the
 * space can be named, so `linkSpace` folds both into null. The catch-up in
 * `garden/catch-up.ts` writes a garden the account does not hold, and for it
 * the difference is everything: no row means the garden really is on this
 * handset alone, and two rows mean the account already holds a garden this
 * cannot be told apart from, so writing would make a third. `recogniseSpace`
 * is therefore the function and `linkSpace` is the fold.
 */

/** One container the database holds, as this link asks for it. */
const heldContainerSchema = z.object({
  id: z.string().min(1),
  kind: z.string().min(1),
  label: z.string(),
});

/**
 * One space the database holds, with the place it sits in and what stands in it.
 *
 * The four identifying columns come from `@trellis/db/garden`, which is where
 * the read that pulls a whole garden back describes the same row. This read asks
 * for fewer columns because recognising a row needs fewer, and the four it does
 * ask for are the same four described once.
 */
const heldSpaceSchema = heldSpaceIdentitySchema.extend({
  /**
   * The embedded `locations` row, which PostgREST hands over as an object.
   *
   * Its identity as well as its cell, because a space recognised here is a
   * space the ledger is about to name, and a bed added afterwards attaches to
   * the place that space sits in. See `add_space` in `0021_add_space.sql`.
   */
  locations: z.object({ id: z.string().min(1), climate_cell_key: z.string().nullable() }),
  containers: z.array(heldContainerSchema),
});

const heldSpacesSchema = z.array(heldSpaceSchema);

/** One container of a space the database holds. */
type HeldContainer = z.infer<typeof heldContainerSchema>;

/** One space the database holds. */
export type HeldSpace = z.infer<typeof heldSpaceSchema>;

/**
 * The spaces the database answered with, or none.
 *
 * The client carries no generated database types, so the answer is untyped and
 * is parsed here. An answer this cannot read links nothing, which is the same
 * outcome an answer naming no matching space has.
 *
 * @param rows - Whatever the read returned.
 * @returns The spaces.
 */
export function heldSpacesFrom(rows: unknown): readonly HeldSpace[] {
  const parsed = heldSpacesSchema.safeParse(rows);
  return parsed.success ? parsed.data : [];
}

/**
 * The character the fields of a fingerprint are joined with.
 *
 * A null character, because no answer a gardener types and no enumeration value
 * this schema holds can carry one, so two different sets of fields can never
 * join into the same string.
 */
const FIELD_SEPARATOR = '\u0000';

/** What tells one gardener's spaces apart, as one string. */
function spaceFingerprint(
  name: string,
  exposure: string,
  placement: string,
  cellKey: string | null,
): string {
  return [name, exposure, placement, cellKey ?? ''].join(FIELD_SEPARATOR);
}

/** What tells the containers inside one space apart, as one string. */
function containerFingerprint(kind: string, label: string): string {
  return [kind, label].join(FIELD_SEPARATOR);
}

/**
 * The one container answering to each fingerprint, dropping any two that share.
 *
 * @param held - The containers the database holds for one space.
 * @returns The identity of each container nothing else answers for.
 */
function unmistakableContainers(held: readonly HeldContainer[]): ReadonlyMap<string, string> {
  const seen = new Map<string, string | null>();
  for (const row of held) {
    const print = containerFingerprint(row.kind, row.label);
    seen.set(print, seen.has(print) ? null : row.id);
  }
  return new Map(
    [...seen].flatMap(([print, id]) => (id === null ? [] : [[print, id] as [string, string]])),
  );
}

/**
 * What the database calls each container of a space it holds.
 *
 * @param device - The containers the device's own copy names.
 * @param held - The containers the database holds for the matched space.
 * @param names - What the account still knows a renamed container by.
 * @returns The identity of every container that could be named, by the
 *          identifier the device knows it as.
 */
function linkedContainers(
  device: readonly Container[],
  held: readonly HeldContainer[],
  names: AccountNames,
): Readonly<Record<string, string>> {
  const answering = unmistakableContainers(held);
  return Object.fromEntries(
    device.flatMap((container) => {
      const label = accountNameFor(names, container.id, container.label);
      const found = answering.get(containerFingerprint(container.kind, label));
      return found === undefined ? [] : [[container.id, found] as [string, string]];
    }),
  );
}

/**
 * What tells one space of the garden on this handset apart from the rest.
 *
 * The same four fields a row is recognised by, read off the device's own copy.
 * Exported because the catch-up needs to know when two spaces on one handset
 * would answer to the same description, which is the one case where a row
 * matching a space says nothing about which space it is.
 *
 * @param space - The space, as the device's own copy holds it.
 * @param cellKey - The climate cell the garden's place sits in.
 * @param names - What the account still knows a renamed space by.
 * @returns The fingerprint.
 */
export function deviceSpaceFingerprint(
  space: GardenSpace,
  cellKey: string,
  names: AccountNames,
): string {
  return spaceFingerprint(
    accountNameFor(names, space.id, space.name),
    space.exposure,
    space.placement,
    cellKey,
  );
}

/** What the database can say about one space this handset holds. */
export type SpaceRecognition =
  /** Exactly one row answers to it, and this is what the database calls it. */
  | { readonly kind: 'linked'; readonly minted: MintedGarden }
  /** No row answers to it, so the account does not hold this space at all. */
  | { readonly kind: 'absent' }
  /** More than one row answers to it, so nothing here can say which. */
  | { readonly kind: 'alike' };

/** Built once, because neither carries anything. */
const ABSENT: SpaceRecognition = { kind: 'absent' };
const ALIKE: SpaceRecognition = { kind: 'alike' };

/**
 * What the database says about one space of this garden.
 *
 * @param space - The space, as the device's own copy holds it.
 * @param cellKey - The climate cell the garden's place sits in.
 * @param held - The spaces of this gardener's that are still to be recognised.
 * @param names - What the account still knows a renamed space or container by.
 * @returns Which of the three the account's answer is.
 */
export function recogniseSpace(
  space: GardenSpace,
  cellKey: string,
  held: readonly HeldSpace[],
  names: AccountNames,
): SpaceRecognition {
  const want = deviceSpaceFingerprint(space, cellKey, names);
  const answering = held.filter(
    (row) =>
      spaceFingerprint(row.name, row.exposure, row.placement, row.locations.climate_cell_key) ===
      want,
  );
  const [only] = answering;
  if (only === undefined) return ABSENT;
  if (answering.length > 1) return ALIKE;
  return {
    kind: 'linked',
    minted: {
      space: only.id,
      location: only.locations.id,
      containers: linkedContainers(space.containers, only.containers, names),
    },
  };
}

/**
 * What the database calls one space of this garden, or null where it cannot say.
 *
 * @param space - The space, as the device's own copy holds it.
 * @param cellKey - The climate cell the garden's place sits in.
 * @param held - Every space the database says this gardener owns.
 * @param names - What the account still knows a renamed space or container by.
 * @returns The identities, or null where no single space answers.
 */
export function linkSpace(
  space: GardenSpace,
  cellKey: string,
  held: readonly HeldSpace[],
  names: AccountNames,
): MintedGarden | null {
  const found = recogniseSpace(space, cellKey, held, names);
  return found.kind === 'linked' ? found.minted : null;
}
