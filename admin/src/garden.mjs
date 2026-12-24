import { clerkApi, clerkRows, gardenClerkSecret } from './clerk-http.mjs';
import { gardenStoreConnected, readGardenRows, rebuildGardenReady } from './persist.mjs';
import { searchGardeners } from './lookup.mjs';

/**
 * Reports whether live user lookup can read the Trellis Clerk project.
 *
 * @returns True when the garden Clerk secret is set
 */
export function liveUsersConnected() {
  return gardenClerkSecret() !== '';
}

/**
 * Lists live users from the Trellis Clerk project and the garden store.
 *
 * @param query - Search text
 * @returns User rows and a live notice
 */
export async function listLiveUsers(query) {
  const users = await loadLiveUsers();
  return {
    sample: false,
    notice: liveUserNotice(),
    users: searchGardeners(users, query),
  };
}

/**
 * Loads one live user record.
 *
 * @param userId - Clerk user id, rebuild person id, or profile id
 * @returns User detail, or undefined
 */
export async function liveUserDetail(userId) {
  const users = await loadLiveUsers();
  const user = users.find((row) => row.id === userId || row.clerkUserId === userId);
  if (user === undefined) return undefined;
  return {
    sample: false,
    notice: liveUserNotice(),
    gardener: user,
    user,
    notes: [],
    ledger: [],
    payments: [],
    sessions: [],
    failures: [],
    garden: user.garden,
  };
}

function liveUserNotice() {
  if (gardenStoreConnected()) {
    return 'Live user records from the Trellis Clerk project and the garden data.';
  }
  return 'Live user records from the Trellis Clerk project. Garden data is not connected.';
}

async function loadLiveUsers() {
  const secret = gardenClerkSecret();
  if (secret === '') return [];
  const payload = await clerkApi(secret, '/users?limit=100&order_by=-created_at');
  const clerkUsers = clerkRows(payload).map(userFromClerk);
  const gardens = await loadGardens();
  const matched = clerkUsers.map((user) => attachGarden(user, gardens));
  return [...matched, ...unmatchedGardenUsers(matched, gardens)];
}

function unmatchedGardenUsers(users, gardens) {
  const emails = new Set(users.map((row) => row.email.toLowerCase()).filter(Boolean));
  const extra = [];
  for (const [email, garden] of Object.entries(gardens.byEmail)) {
    if (email === '' || emails.has(email)) continue;
    extra.push({
      id: garden.personId,
      clerkUserId: '',
      name: email,
      email,
      plan: 'starter',
      status: 'active',
      credits: null,
      country: garden.country,
      lastSeen: '',
      garden: {
        spaces: garden.spaces,
        containers: garden.containers,
        plantings: garden.plantings,
        source: garden.source,
        personId: garden.personId,
      },
    });
  }
  return extra;
}

function userFromClerk(row) {
  const email = primaryEmail(row);
  const name = [row.first_name, row.last_name].filter(Boolean).join(' ') || email || row.id;
  return {
    id: row.id,
    clerkUserId: row.id,
    name,
    email,
    plan: 'starter',
    status: row.banned ? 'suspended' : 'active',
    credits: null,
    country: '',
    lastSeen: millisToIso(row.last_sign_in_at ?? row.updated_at),
    garden: emptyGarden(),
  };
}

function primaryEmail(row) {
  const addresses = Array.isArray(row.email_addresses) ? row.email_addresses : [];
  const primary = addresses.find((item) => item.id === row.primary_email_address_id);
  return primary?.email_address ?? addresses[0]?.email_address ?? '';
}

function millisToIso(value) {
  if (typeof value !== 'number' || value <= 0) return '';
  return new Date(value).toISOString();
}

function emptyGarden() {
  return { spaces: 0, containers: 0, plantings: 0, source: '' };
}

async function loadGardens() {
  if (!gardenStoreConnected()) return { byClerk: {}, byEmail: {}, rebuild: false };
  if (await rebuildGardenReady()) return loadRebuildGardens();
  return loadPublicGardens();
}

async function loadRebuildGardens() {
  const people = await readGardenRows(
    '/rest/v1/people?select=id,clerk_user_id,country_code,deleted_at',
    'rebuild',
  );
  const spaces = await readGardenRows('/rest/v1/spaces?select=id,person_id', 'rebuild');
  const containers = await readGardenRows('/rest/v1/containers?select=id,person_id', 'rebuild');
  const plantings = await readGardenRows('/rest/v1/plantings?select=id,person_id', 'rebuild');
  const byClerk = {};
  for (const person of people) {
    if (person.deleted_at) continue;
    byClerk[person.clerk_user_id] = {
      personId: person.id,
      country: person.country_code ?? '',
      spaces: countFor(spaces, person.id),
      containers: countFor(containers, person.id),
      plantings: countFor(plantings, person.id),
      source: 'rebuild',
    };
  }
  return { byClerk, byEmail: {}, rebuild: true };
}

async function loadPublicGardens() {
  const profiles = await readGardenRows(
    '/rest/v1/profiles?select=id,auth_user_id,locale,created_at',
  );
  const spaces = await readGardenRows('/rest/v1/garden_spaces?select=id,profile_id');
  const containers = await readGardenRows('/rest/v1/containers?select=id,garden_space_id');
  const plantings = await readGardenRows('/rest/v1/plantings?select=id,garden_space_id');
  const emails = await loadAuthEmails();
  const byEmail = {};
  for (const profile of profiles) {
    const email = (emails[profile.auth_user_id] ?? '').toLowerCase();
    const spaceIds = spaces.filter((row) => row.profile_id === profile.id).map((row) => row.id);
    byEmail[email] = {
      personId: profile.id,
      country: countryFromLocale(profile.locale),
      spaces: spaceIds.length,
      containers: containers.filter((row) => spaceIds.includes(row.garden_space_id)).length,
      plantings: plantings.filter((row) => spaceIds.includes(row.garden_space_id)).length,
      source: 'garden',
    };
  }
  return { byClerk: {}, byEmail, rebuild: false };
}

async function loadAuthEmails() {
  const { readEnv } = await import('./env.mjs');
  const url = readEnv('SUPABASE_URL');
  const secret = readEnv('SUPABASE_SECRET_KEY');
  if (url === '' || secret === '') return {};
  const response = await fetch(`${url}/auth/v1/admin/users?page=1&per_page=200`, {
    headers: { apikey: secret, authorization: `Bearer ${secret}` },
  });
  if (!response.ok) return {};
  const payload = await response.json().catch(() => ({}));
  const users = Array.isArray(payload.users) ? payload.users : [];
  const emails = {};
  for (const user of users) {
    emails[user.id] = user.email ?? '';
  }
  return emails;
}

function attachGarden(user, gardens) {
  const garden = gardens.byClerk[user.clerkUserId] ?? gardens.byEmail[user.email.toLowerCase()];
  if (garden === undefined) return user;
  return {
    ...user,
    country: garden.country || user.country,
    garden: {
      spaces: garden.spaces,
      containers: garden.containers,
      plantings: garden.plantings,
      source: garden.source,
      personId: garden.personId,
    },
  };
}

function countFor(rows, id, key = 'person_id') {
  return rows.filter((row) => row[key] === id).length;
}

function countryFromLocale(locale) {
  const parts = String(locale ?? '').split('-');
  return parts[1] ?? '';
}
