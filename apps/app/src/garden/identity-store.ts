import AsyncStorage from '@react-native-async-storage/async-storage';
import type { MintedGarden } from '@trellis/db/garden';

import { GARDEN_IDENTITIES_KEY } from '../device-keys';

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
} from './identities';

/**
 * Where the identity ledger is kept, which is the only thing in this file.
 *
 * The rules are in `identities.ts` and the device is here, which is the split
 * every store in this app keeps.
 *
 * **Nothing here is held in React state and nothing re-renders on it.** No
 * screen draws an identifier, and every caller wants the value inside an
 * asynchronous act that has already left the render it started in: onboarding
 * writes one at the end of its own write, adding a plant reads one after the
 * gardener has pressed and the screen has gone, and the two at sign-in run
 * before there is a screen at all. A provider would be state nothing reads.
 *
 * **A refused read or write costs a link and never a garden.** The ledger is
 * what the database already said rather than something only the phone knows, so
 * losing it means the space is asked for by name once more. That is why nothing
 * here is reported: there is no gardener-facing failure to state.
 */

/**
 * Whose garden this handset holds, and what the database calls its spaces.
 *
 * @returns The ledger, or one naming nothing where the device has never been
 *          told or cannot answer.
 */
export async function readLedger(): Promise<GardenLedger> {
  try {
    const raw = await AsyncStorage.getItem(GARDEN_IDENTITIES_KEY);
    return raw === null ? NO_LEDGER : ledgerFrom(JSON.parse(raw));
  } catch {
    return NO_LEDGER;
  }
}

/**
 * What the database has been said to call this gardener's spaces.
 *
 * @returns The spaces the ledger names, or nothing.
 */
export async function readIdentities(): Promise<GardenIdentities> {
  return (await readLedger()).spaces;
}

/**
 * Writes a ledger, keeping the gardener with whatever went wrong.
 *
 * @param ledger - The ledger to store.
 */
async function write(ledger: GardenLedger): Promise<void> {
  try {
    await AsyncStorage.setItem(GARDEN_IDENTITIES_KEY, JSON.stringify(ledger));
  } catch {
    // Storage refused. The space is asked for by name the next time a plant
    // goes into it, which is the same path a garden written before the
    // identities existed takes.
  }
}

/**
 * Writes down what the database calls one space.
 *
 * Read and written in one act rather than folded into held state, because no
 * two callers can be in flight together: a garden is written once at the end of
 * setting up, a space is linked once the first time a plant is added to it, and
 * a garden is read back once before any screen is up.
 *
 * @param spaceId - The identifier the device knows the space by.
 * @param minted - What the database calls it and the containers in it.
 */
export async function rememberSpace(spaceId: string, minted: MintedGarden): Promise<void> {
  await write(withSpaceIdentity(await readLedger(), spaceId, minted));
}

/**
 * What the account still knows this handset's things by.
 *
 * Read rather than held, like everything else in this file, because every caller
 * wants it inside an asynchronous act that has already left the render it
 * started in. See `accountNameFor` for what it answers.
 *
 * @returns The names, or none where the device has never been told or cannot
 *          answer.
 */
export async function readAccountNames(): Promise<AccountNames> {
  return accountNamesIn(await readLedger());
}

/**
 * Writes down that the account has not heard what a thing is called now.
 *
 * Called as the gardener renames, before the device's own copy changes, because
 * the name being replaced is the one thing that stops being readable the moment
 * it is. A write that is refused costs the recognition of a garden written
 * before the identities existed and nothing else, which is the same cost every
 * other refusal in this file has.
 *
 * @param id - The identifier the device knows the space or container by.
 * @param name - The name the account holds, which is the one being replaced.
 */
export async function rememberAccountName(id: string, name: string): Promise<void> {
  await write(withAccountName(await readLedger(), id, name));
}

/**
 * Writes down that the account has caught up with what a thing is called.
 *
 * @param id - The identifier the device knows the space or container by.
 */
export async function forgetAccountName(id: string): Promise<void> {
  await write(withoutAccountName(await readLedger(), id));
}

/**
 * Writes down that the garden on this handset is one gardener's own.
 *
 * @param profile - The signed-in gardener, which is their auth user's id.
 */
export async function claimHandset(profile: string): Promise<void> {
  await write(claimedBy(await readLedger(), profile));
}
