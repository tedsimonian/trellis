import type { Planting } from '@trellis/domain';
import { z } from 'zod';

export interface MintedGarden {
  readonly space: string;
  readonly location?: string | undefined;
  readonly containers: Readonly<Record<string, string>>;
  readonly plantings?: Readonly<Record<string, string>> | undefined;
}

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

export type AccountIds = Readonly<Record<string, MintedGarden>>;

export type AccountIdLedger = z.infer<typeof ledgerSchema>;

const NO_ACCOUNT_IDS: AccountIds = {};

export type AccountNames = Readonly<Record<string, string>>;

export const NO_ACCOUNT_NAMES: AccountNames = {};

export const NO_LEDGER: AccountIdLedger = { profile: null, spaces: NO_ACCOUNT_IDS };

export function ledgerFrom(stored: unknown): AccountIdLedger {
  const parsed = ledgerSchema.safeParse(stored);
  return parsed.success ? parsed.data : NO_LEDGER;
}

export function belongsTo(ledger: AccountIdLedger, profile: string): boolean {
  return ledger.profile === null || ledger.profile === profile;
}

export function claimedBy(ledger: AccountIdLedger, profile: string): AccountIdLedger {
  return { ...ledger, profile };
}

export function mintedFrom(answer: unknown): MintedGarden | null {
  const parsed = mintedGardenSchema.safeParse(answer);
  return parsed.success ? parsed.data : null;
}

export function plantingAccountIdFrom(answer: unknown): string | null {
  const parsed = z.string().min(1).safeParse(answer);
  return parsed.success ? parsed.data : null;
}

export function accountNameFor(names: AccountNames, id: string, onScreen: string): string {
  return names[id] ?? onScreen;
}

export function accountNamesIn(ledger: AccountIdLedger): AccountNames {
  return ledger.names ?? NO_ACCOUNT_NAMES;
}

export function withAccountName(
  ledger: AccountIdLedger,
  id: string,
  name: string,
): AccountIdLedger {
  if (ledger.names?.[id] !== undefined) return ledger;
  return { ...ledger, names: { ...ledger.names, [id]: name } };
}

export function withoutAccountName(ledger: AccountIdLedger, id: string): AccountIdLedger {
  const namesBefore = ledger.names;
  if (namesBefore?.[id] === undefined) return ledger;
  const names = Object.fromEntries(Object.entries(namesBefore).filter(([known]) => known !== id));
  return { ...ledger, names };
}

export function withSpaceAccountIds(
  current: AccountIdLedger,
  spaceId: string,
  minted: MintedGarden,
): AccountIdLedger {
  return { ...current, spaces: { ...current.spaces, [spaceId]: minted } };
}

export function mintedFor(accountIds: AccountIds, spaceId: string): MintedGarden | null {
  return accountIds[spaceId] ?? null;
}

export function placeFor(accountIds: AccountIds): string | null {
  for (const minted of Object.values(accountIds)) {
    if (minted.location !== undefined) return minted.location;
  }
  return null;
}

export function plantingAccountIdFor(minted: MintedGarden, plantingId: string): string | null {
  return minted.plantings?.[plantingId] ?? null;
}

export function withPlantingAccountIds(
  minted: MintedGarden,
  plantings: Readonly<Record<string, string>>,
): MintedGarden {
  return { ...minted, plantings: { ...minted.plantings, ...plantings } };
}

export function withContainerAccountId(
  minted: MintedGarden,
  key: string,
  containerId: string,
): MintedGarden {
  return { ...minted, containers: { ...minted.containers, [key]: containerId } };
}

export interface PlantingTarget {
  readonly garden_space_id: string;
  readonly container_id: string;
}

export function plantingTarget(minted: MintedGarden, planting: Planting): PlantingTarget | null {
  const container = minted.containers[planting.container_id];
  if (container === undefined) return null;
  return { garden_space_id: minted.space, container_id: container };
}
