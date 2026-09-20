import AsyncStorage from '@react-native-async-storage/async-storage';
import type { MintedGarden } from '@trellis/db/garden';

import { GARDEN_IDENTITIES_KEY } from '../device/device-keys';

import {
  accountNamesIn,
  claimedBy,
  ledgerFrom,
  withAccountName,
  withoutAccountName,
  withSpaceIdentity,
  NO_LEDGER,
  type AccountNames,
  type GardenIdentities,
  type GardenLedger,
} from '../model/identities';

export async function readLedger(): Promise<GardenLedger> {
  try {
    const raw = await AsyncStorage.getItem(GARDEN_IDENTITIES_KEY);
    return raw === null ? NO_LEDGER : ledgerFrom(JSON.parse(raw));
  } catch {
    return NO_LEDGER;
  }
}

export async function readIdentities(): Promise<GardenIdentities> {
  return (await readLedger()).spaces;
}

async function write(ledger: GardenLedger): Promise<void> {
  try {
    await AsyncStorage.setItem(GARDEN_IDENTITIES_KEY, JSON.stringify(ledger));
  } catch {
    // Storage refused.
  }
}

export async function rememberSpace(spaceId: string, minted: MintedGarden): Promise<void> {
  await write(withSpaceIdentity(await readLedger(), spaceId, minted));
}

export async function readAccountNames(): Promise<AccountNames> {
  return accountNamesIn(await readLedger());
}

export async function rememberAccountName(id: string, name: string): Promise<void> {
  await write(withAccountName(await readLedger(), id, name));
}

export async function forgetAccountName(id: string): Promise<void> {
  await write(withoutAccountName(await readLedger(), id));
}

export async function claimHandset(profile: string): Promise<void> {
  await write(claimedBy(await readLedger(), profile));
}
