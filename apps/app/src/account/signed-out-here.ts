import { SIGNED_OUT_HERE_KEY } from '../device/device-keys';
import { readStoredJson, removeStored, writeStoredJson } from '../device/stored-json';

export async function markSignedOutHere(): Promise<void> {
  await writeStoredJson(SIGNED_OUT_HERE_KEY, true);
}

export async function unmarkSignedOutHere(): Promise<void> {
  await removeStored(SIGNED_OUT_HERE_KEY);
}

export async function wasSignedOutHere(): Promise<boolean> {
  return await readStoredJson(SIGNED_OUT_HERE_KEY, (stored) => stored === true, false);
}
