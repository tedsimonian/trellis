import { readAccountIds } from '../account/account-id-store';
import { readSpaceLocation } from '../backend/sensors';

/**
 * Reads the account's place from any one of its spaces, since every space of an account stands at
 * its one place. Answers null until a space is minted.
 */
export async function readPlace(): Promise<string | null> {
  const [minted] = Object.values(await readAccountIds());
  return minted === undefined ? null : readSpaceLocation(minted.space);
}
