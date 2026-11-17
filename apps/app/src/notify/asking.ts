export type PermissionState = 'unknown' | 'granted' | 'denied';

export function notificationsAreOn(permission: PermissionState): boolean {
  return permission === 'granted';
}

/**
 * Waits to ask until the gardener has a garden, because Android stops showing the dialog after a
 * second denial, so an ask spent early cannot be spent again.
 */
export function shouldAskNow(
  hasGarden: boolean,
  permission: PermissionState | null,
  askedBefore: boolean,
): boolean {
  if (askedBefore || permission !== 'unknown') return false;
  return hasGarden;
}
