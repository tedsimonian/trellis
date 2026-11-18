import type { MintedGarden } from '@trellis/db/garden-write';

import { ACCOUNT_ID_LEDGER_KEY } from '../../device/device-keys';
import { readStoredJson, writeStoredJson } from '../../device/stored-json';

import {
  accountNamesIn,
  claimedBy,
  ledgerFrom,
  withAccountName,
  withoutAccountName,
  withSpaceAccountIds,
  NO_LEDGER,
  type AccountNames,
  type AccountIds,
  type AccountIdLedger,
} from '../../model/account-id-ledger';
import { readOwnSpaces } from '../read-own-spaces';
import type { SpaceAccountIdSteps } from '../writes/space-account-ids';

export async function readLedger(): Promise<AccountIdLedger> {
  return readStoredJson(ACCOUNT_ID_LEDGER_KEY, ledgerFrom, NO_LEDGER);
}

export async function readAccountIds(): Promise<AccountIds> {
  return (await readLedger()).spaces;
}

async function write(ledger: AccountIdLedger): Promise<void> {
  await writeStoredJson(ACCOUNT_ID_LEDGER_KEY, ledger);
}

export async function rememberSpace(spaceId: string, minted: MintedGarden): Promise<void> {
  await write(withSpaceAccountIds(await readLedger(), spaceId, minted));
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

export const SPACE_ACCOUNT_ID_STEPS: SpaceAccountIdSteps = {
  readAccountIds,
  readAccountNames,
  readSpaces: readOwnSpaces,
  remember: rememberSpace,
};
