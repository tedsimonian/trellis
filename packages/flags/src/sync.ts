export interface FlagSync {
  readonly missingInPostHog: readonly string[];
  readonly unreadInCode: readonly string[];
}

/**
 * Compares the flag keys the rebuild names with the keys PostHog currently holds.
 */
export function flagSync(codeKeys: readonly string[], posthogKeys: readonly string[]): FlagSync {
  const code = new Set(codeKeys);
  const live = new Set(posthogKeys);
  return {
    missingInPostHog: codeKeys.filter((key) => !live.has(key)).sort(),
    unreadInCode: posthogKeys.filter((key) => !code.has(key)).sort(),
  };
}

/**
 * Reports whether the two key lists name the same flags.
 */
export function flagsAreInSync(sync: FlagSync): boolean {
  return sync.missingInPostHog.length === 0 && sync.unreadInCode.length === 0;
}
