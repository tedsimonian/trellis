import type { MintedGarden, NewPlantingInSpace } from '@trellis/db/garden-write';
import type { Planting } from '@trellis/domain';
import { z } from 'zod';

const mintedGardenSchema = z.strictObject({
  space: z.string().min(1),
  location: z.string().min(1).optional(),
  containers: z.record(z.string().min(1), z.string().min(1)),
  plantings: z.record(z.string().min(1), z.string().min(1)).optional(),
});

const ledgerSchema = z.strictObject({
  profile: z.string().min(1).nullable(),
  spaces: z.record(z.string().min(1), mintedGardenSchema),
  names: z.record(z.string().min(1), z.string().min(1)).optional(),
});

export type GardenIdentities = Readonly<Record<string, MintedGarden>>;

export type GardenLedger = z.infer<typeof ledgerSchema>;

const NO_IDENTITIES: GardenIdentities = {};

export type AccountNames = Readonly<Record<string, string>>;

export const NO_ACCOUNT_NAMES: AccountNames = {};

export const NO_LEDGER: GardenLedger = { profile: null, spaces: NO_IDENTITIES };

export function ledgerFrom(stored: unknown): GardenLedger {
  const parsed = ledgerSchema.safeParse(stored);
  return parsed.success ? parsed.data : NO_LEDGER;
}

export function belongsTo(ledger: GardenLedger, profile: string): boolean {
  return ledger.profile === null || ledger.profile === profile;
}

export function claimedBy(ledger: GardenLedger, profile: string): GardenLedger {
  return { ...ledger, profile };
}

export function mintedFrom(answer: unknown): MintedGarden | null {
  const parsed = mintedGardenSchema.safeParse(answer);
  return parsed.success ? parsed.data : null;
}

// PostgREST hands a Postgres function's scalar return back as a bare JSON value rather
// than as a wrapped row. https://docs.postgrest.org/en/v12/references/api/functions.html
export function plantingIdentityFrom(answer: unknown): string | null {
  const parsed = z.string().min(1).safeParse(answer);
  return parsed.success ? parsed.data : null;
}

export function accountNameFor(names: AccountNames, id: string, onScreen: string): string {
  return names[id] ?? onScreen;
}

export function accountNamesIn(ledger: GardenLedger): AccountNames {
  return ledger.names ?? NO_ACCOUNT_NAMES;
}

export function withAccountName(ledger: GardenLedger, id: string, name: string): GardenLedger {
  if (ledger.names?.[id] !== undefined) return ledger;
  return { ...ledger, names: { ...ledger.names, [id]: name } };
}

export function withoutAccountName(ledger: GardenLedger, id: string): GardenLedger {
  const held = ledger.names;
  if (held?.[id] === undefined) return ledger;
  const names = Object.fromEntries(Object.entries(held).filter(([known]) => known !== id));
  return { ...ledger, names };
}

export function withSpaceIdentity(
  current: GardenLedger,
  spaceId: string,
  minted: MintedGarden,
): GardenLedger {
  return { ...current, spaces: { ...current.spaces, [spaceId]: minted } };
}

export function mintedFor(identities: GardenIdentities, spaceId: string): MintedGarden | null {
  return identities[spaceId] ?? null;
}

export function placeFor(identities: GardenIdentities): string | null {
  for (const minted of Object.values(identities)) {
    if (minted.location !== undefined) return minted.location;
  }
  return null;
}

export function plantingIdentityFor(minted: MintedGarden, plantingId: string): string | null {
  return minted.plantings?.[plantingId] ?? null;
}

export function withPlantingIdentities(
  minted: MintedGarden,
  plantings: Readonly<Record<string, string>>,
): MintedGarden {
  return { ...minted, plantings: { ...minted.plantings, ...plantings } };
}

export function withContainerIdentity(
  minted: MintedGarden,
  key: string,
  containerId: string,
): MintedGarden {
  return { ...minted, containers: { ...minted.containers, [key]: containerId } };
}

export type PlantingTarget = Pick<NewPlantingInSpace, 'garden_space_id' | 'container_id'>;

export function plantingTarget(minted: MintedGarden, planting: Planting): PlantingTarget | null {
  const container = minted.containers[planting.container_id];
  if (container === undefined) return null;
  return { garden_space_id: minted.space, container_id: container };
}
