import { FLAG_KEYS } from './keys.js';
import { flagListConnection, listPostHogFlagKeys } from './posthog-list.js';
import { flagSync, flagsAreInSync } from './sync.js';

const SUCCESS = 0;
const FAILURE = 1;

export async function run(): Promise<number> {
  const connection = flagListConnection();
  if (connection === null) {
    console.log('PostHog flag list is not connected. Live flag sync waits for a personal key.');
    return SUCCESS;
  }
  const live = await listPostHogFlagKeys(connection);
  const sync = flagSync(FLAG_KEYS, live);
  if (flagsAreInSync(sync)) {
    console.log(`PostHog and the rebuild name the same ${String(live.length)} flags.`);
    return SUCCESS;
  }
  report(sync.missingInPostHog, 'Named in code and missing in PostHog');
  report(sync.unreadInCode, 'Set in PostHog and unread in code');
  return FAILURE;
}

function report(keys: readonly string[], heading: string): void {
  if (keys.length === 0) return;
  console.error(`${heading}:`);
  for (const key of keys) console.error(`  ${key}`);
}
