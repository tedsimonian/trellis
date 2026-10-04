import AsyncStorage from '@react-native-async-storage/async-storage';

import { SETUP_DRAFT_KEY } from '../device/device-keys';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { draftFrom, type SetupDraft } from './setup-draft';

function onlyKnownCrops(draft: SetupDraft | null): SetupDraft | null {
  if (draft === null) return null;
  return draft.answers.picks.every((slug) => slug in CROP_CATALOGUE) ? draft : null;
}

export async function readSetupDraft(): Promise<SetupDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(SETUP_DRAFT_KEY);
    return raw === null ? null : onlyKnownCrops(draftFrom(JSON.parse(raw)));
  } catch {
    return null;
  }
}

export async function saveSetupDraft(draft: SetupDraft): Promise<void> {
  try {
    await AsyncStorage.setItem(SETUP_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Storage refused.
  }
}

export async function clearSetupDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SETUP_DRAFT_KEY);
  } catch {
    // Storage refused.
  }
}
