import { SETUP_DRAFT_KEY } from '../../device/device-keys';
import { readStoredJson, removeStored, writeStoredJson } from '../../device/stored-json';
import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { draftFrom, type SetupDraft } from './setup-draft';

function onlyKnownCrops(draft: SetupDraft | null): SetupDraft | null {
  if (draft === null) return null;
  return draft.answers.picks.every((slug) => slug in CROP_CATALOGUE) ? draft : null;
}

export async function readSetupDraft(): Promise<SetupDraft | null> {
  return readStoredJson(SETUP_DRAFT_KEY, (stored) => onlyKnownCrops(draftFrom(stored)), null);
}

export async function saveSetupDraft(draft: SetupDraft): Promise<void> {
  await writeStoredJson(SETUP_DRAFT_KEY, draft);
}

export async function clearSetupDraft(): Promise<void> {
  await removeStored(SETUP_DRAFT_KEY);
}
