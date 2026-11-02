import { SETUP_CARD_KEY } from '../device/device-keys';
import { readStoredJson, writeStoredJson } from '../device/stored-json';
import { setupCardFrom, type SetupCardRecord } from './setup-card';

export async function readSetupCard(): Promise<SetupCardRecord | null> {
  return readStoredJson(SETUP_CARD_KEY, setupCardFrom, null);
}

export async function writeSetupCard(record: SetupCardRecord): Promise<void> {
  await writeStoredJson(SETUP_CARD_KEY, record);
}
