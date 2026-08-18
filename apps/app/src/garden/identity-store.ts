import AsyncStorage from '@react-native-async-storage/async-storage';
import type { MintedGarden } from '@trellis/db/garden';

import { GARDEN_IDENTITIES_KEY } from '../device-keys';

import {
  identitiesFrom,
  withSpaceIdentity,
  NO_IDENTITIES,
  type GardenIdentities,
} from './identities';

/**
 * Where the identity ledger is kept, which is the only thing in this file.
 *
 * The rules are in `identities.ts` and the device is here, which is the split
 * every store in this app keeps.
 *
 * **Nothing here is held in React state and nothing re-renders on it.** No
 * screen draws an identifier, and the two callers both want the value inside an
 * asynchronous act that has already left the render it started in: onboarding
 * writes one at the end of its own write, and adding a plant reads one after the
 * gardener has pressed and the screen has gone. A provider would be state
 * nothing reads.
 *
 * **A refused read or write costs a link and never a garden.** The ledger is
 * what the database already said rather than something only the phone knows, so
 * losing it means the space is asked for by name once more. That is why nothing
 * here is reported: there is no gardener-facing failure to state.
 */

/**
 * What the database has been said to call this gardener's spaces.
 *
 * @returns The ledger, or nothing where the device has never been told or
 *          cannot answer.
 */
export async function readIdentities(): Promise<GardenIdentities> {
  try {
    const raw = await AsyncStorage.getItem(GARDEN_IDENTITIES_KEY);
    return raw === null ? NO_IDENTITIES : identitiesFrom(JSON.parse(raw));
  } catch {
    return NO_IDENTITIES;
  }
}

/**
 * Writes down what the database calls one space.
 *
 * Read and written in one act rather than folded into held state, because the
 * two callers are each one gardener finishing one flow and neither can be in
 * flight while the other runs: a garden is written once at the end of setting
 * up, and a space is linked once, the first time a plant is added to it.
 *
 * @param spaceId - The identifier the device knows the space by.
 * @param minted - What the database calls it and the containers in it.
 */
export async function rememberSpace(spaceId: string, minted: MintedGarden): Promise<void> {
  try {
    const next = withSpaceIdentity(await readIdentities(), spaceId, minted);
    await AsyncStorage.setItem(GARDEN_IDENTITIES_KEY, JSON.stringify(next));
  } catch {
    // Storage refused. The space is asked for by name the next time a plant
    // goes into it, which is the same path a garden written before the
    // identities existed takes.
  }
}
