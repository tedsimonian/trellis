type KeyOwner = 'gardener' | 'handset';

interface DeviceKey {
  readonly key: string;
  readonly owner: KeyOwner;
}

export const SEASON_KEY = 'trellis.season.v6';

export const ANSWER_LOG_KEY = 'trellis.answers.v2';

export const SETUP_DRAFT_KEY = 'trellis.setup-draft.v4';

const LEGACY_SETUP_DRAFT_KEYS = [
  'trellis.setup-draft.v1',
  'trellis.setup-draft.v2',
  'trellis.setup-draft.v3',
];

export const ANSWERED_CARDS_KEY = 'trellis.answered-cards.v1';

export const ANSWER_BEFORE_KEY = 'trellis.answer-before.v1';

export const ANSWER_REVERSALS_KEY = 'trellis.answer-reversals.v1';

export const GARDEN_IDENTITIES_KEY = 'trellis.garden-identities.v2';

export const OUTBOX_KEY = 'trellis.outbox.v1';

export const ANSWER_READ_CURSOR_KEY = 'trellis.answer-read-cursor.v1';

export const SENSOR_DAYS_KEY = 'trellis.sensor-days.v2';

const LEGACY_SENSOR_DAYS_KEY = 'trellis.sensor-days.v1';

export const MEASURED_CELLS_KEY = 'trellis.measured-cells.v1';

const ACCOUNT_CITY_KEY = 'trellis.account-city.v1';

export const UNIT_PREFERENCES_KEY = 'trellis.unit-preferences.v1';

export const UNIT_PRESS_KEY = 'trellis.unit-press.v1';

export const AWAY_KEY = 'trellis.away.v1';

export const DAY_LIST_KEY = 'trellis.day-list.v1';

export const SETUP_CARD_KEY = 'trellis.setup-card.v1';

export const THEME_CHOICE_KEY = 'trellis.theme-choice.v1';

export const ANALYTICS_INSTALLATION_KEY = 'trellis.installation.v1';

export const ANALYTICS_SHARING_KEY = 'trellis.share-usage.v1';

export const SIGNED_OUT_HERE_KEY = 'trellis.signed-out-here.v1';

// The signed-in session is not on this list: its key is named by supabase.auth rather than by this app, and supabase.auth.signOut() is what removes it. https://supabase.com/docs/reference/javascript/auth-signout
const DEVICE_KEYS: readonly DeviceKey[] = [
  { key: SEASON_KEY, owner: 'gardener' },
  { key: ANSWER_LOG_KEY, owner: 'gardener' },
  { key: SETUP_DRAFT_KEY, owner: 'gardener' },
  ...LEGACY_SETUP_DRAFT_KEYS.map((key): DeviceKey => ({ key, owner: 'gardener' })),
  { key: ANSWERED_CARDS_KEY, owner: 'gardener' },
  { key: ANSWER_BEFORE_KEY, owner: 'gardener' },
  { key: ANSWER_REVERSALS_KEY, owner: 'gardener' },
  { key: GARDEN_IDENTITIES_KEY, owner: 'gardener' },
  { key: OUTBOX_KEY, owner: 'gardener' },
  { key: ANSWER_READ_CURSOR_KEY, owner: 'gardener' },
  { key: SENSOR_DAYS_KEY, owner: 'gardener' },
  { key: LEGACY_SENSOR_DAYS_KEY, owner: 'gardener' },
  { key: MEASURED_CELLS_KEY, owner: 'gardener' },
  { key: ACCOUNT_CITY_KEY, owner: 'gardener' },
  { key: UNIT_PREFERENCES_KEY, owner: 'gardener' },
  { key: UNIT_PRESS_KEY, owner: 'gardener' },
  { key: AWAY_KEY, owner: 'gardener' },
  { key: DAY_LIST_KEY, owner: 'gardener' },
  { key: SETUP_CARD_KEY, owner: 'gardener' },
  { key: THEME_CHOICE_KEY, owner: 'handset' },
  { key: ANALYTICS_INSTALLATION_KEY, owner: 'handset' },
  { key: ANALYTICS_SHARING_KEY, owner: 'handset' },
  { key: SIGNED_OUT_HERE_KEY, owner: 'handset' },
];

const GARDENER_KEYS: readonly string[] = DEVICE_KEYS.filter(
  (entry) => entry.owner === 'gardener',
).map((entry) => entry.key);

export type EraseKeyCall = (key: string) => PromiseLike<unknown>;

/**
 * Erases every key this phone holds for the gardener. The signed-in session is not one of them:
 * `supabase.auth` names its key, and `supabase.auth.signOut` removes it.
 */
export async function forgetGardenerState(erase: EraseKeyCall): Promise<void> {
  await Promise.allSettled(GARDENER_KEYS.map(async (key) => erase(key)));
}
