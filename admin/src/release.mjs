import { readFileSync } from 'node:fs';

const RELEASE_FILE = new URL('../public/crash-release', import.meta.url);

/**
 * Reads the version this dashboard was built from, or an empty string when it is missing.
 *
 * @returns Dashboard version
 */
export function adminRelease() {
  try {
    return readFileSync(RELEASE_FILE, 'utf8').trim();
  } catch {
    return '';
  }
}
