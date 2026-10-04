export type PermissionState = 'unknown' | 'granted' | 'denied';

// A second denial on Android is recorded as permanent and the system stops showing the dialog, so an ask spent early cannot be spent again. https://developer.android.com/training/permissions/requesting
export function shouldAskNow(
  hasGarden: boolean,
  permission: PermissionState | null,
  askedBefore: boolean,
): boolean {
  if (askedBefore || permission !== 'unknown') return false;
  return hasGarden;
}
