export const VERSION = 'Version';

const NO_VERSION = 'Not recorded';

export function versionLine(version: string | null): string {
  return version ?? NO_VERSION;
}
