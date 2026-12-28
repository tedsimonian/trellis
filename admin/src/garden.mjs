import { gardenStoreConnected, readGardenRows, rebuildGardenReady } from './persist.mjs';
import { searchGardeners } from './lookup.mjs';
import { readEnv } from './env.mjs';

/**
 * Reports whether live user lookup can read Supabase Auth or the garden store.
 *
 * @returns True when live users can be listed
 */
export function liveUsersConnected() {
  return gardenStoreConnected() || authAdminReady();
}

/**
 * Lists live users from Supabase Auth and the garden store.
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
 * @param userId - Supabase Auth user id, rebuild person id, or profile id
 * @returns User detail, or undefined
 */
export async function liveUserDetail(userId) {
  const users = await loadLiveUsers();
  const user = users.find((row) => row.id === userId || row.authUserId === userId);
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
    return 'Live user records from Supabase Auth and the garden data.';
  }
  return 'Live user records from Supabase Auth. Garden data is not connected.';
}

async function loadLiveUsers() {
  const authUsers = await loadAuthUsers();
  const gardens = await loadGardens();
  const matched = authUsers.map((user) => attachGarden(user, gardens));
  return [...matched, ...unmatchedGardenUsers(matched, gardens)];
}

function unmatchedGardenUsers(users, gardens) {
  const emails = new Set(users.map((row) => row.email.toLowerCase()).filter(Boolean));
  const extra = [];
  for (const [email, garden] of Object.entries(gardens.byEmail)) {
    if (email === '' || emails.has(email)) continue;
    extra.push(gardenUser(garden, email));
  }
  for (const garden of Object.values(gardens.byAuth)) {
    if (users.some((row) => row.authUserId === garden.authUserId || row.id === garden.personId)) {
      continue;
    }
    extra.push(gardenUser(garden, garden.authUserId));
  }
  return extra;
}

function gardenUser(garden, label) {
  return {
    id: garden.personId,
    authUserId: garden.authUserId ?? '',
    name: label,
    email: label,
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
  };
}

function userFromAuth(row) {
  const email = row.email ?? '';
  const name = userName(row) || email || row.id;
  return {
    id: row.id,
    authUserId: row.id,
    name,
    email,
    plan: 'starter',
    status: row.banned_until ? 'suspended' : 'active',
    credits: null,
    country: '',
    lastSeen: row.last_sign_in_at ?? row.updated_at ?? '',
    garden: emptyGarden(),
  };
}

function userName(row) {
  const meta = row.user_metadata ?? {};
  return [meta.full_name, meta.name].find((value) => typeof value === 'string' && value !== '') ?? '';
}

function emptyGarden() {
  return { spaces: 0, containers: 0, plantings: 0, source: '' };
}

async function loadGardens() {
  if (!gardenStoreConnected()) return { byAuth: {}, byEmail: {}, rebuild: false };
  if (await rebuildGardenReady()) return loadRebuildGardens();
  return loadPublicGardens();
}

async function loadRebuildGardens() {
  const people = await readGardenRows(
    '/rest/v1/people?select=id,auth_user_id,country_code,deleted_at',
    'rebuild',
  );
  const spaces = await readGardenRows('/rest/v1/spaces?select=id,person_id', 'rebuild');
  const containers = await readGardenRows('/rest/v1/containers?select=id,person_id', 'rebuild');
  const plantings = await readGardenRows('/rest/v1/plantings?select=id,person_id', 'rebuild');
  const byAuth = {};
  for (const person of people) {
    if (person.deleted_at || person.auth_user_id == null) continue;
    byAuth[person.auth_user_id] = {
      personId: person.id,
      authUserId: person.auth_user_id,
      country: person.country_code ?? '',
      spaces: countFor(spaces, person.id),
      containers: countFor(containers, person.id),
      plantings: countFor(plantings, person.id),
      source: 'rebuild',
    };
  }
  return { byAuth, byEmail: {}, rebuild: true };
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
      authUserId: profile.auth_user_id,
      country: countryFromLocale(profile.locale),
      spaces: spaceIds.length,
      containers: containers.filter((row) => spaceIds.includes(row.garden_space_id)).length,
      plantings: plantings.filter((row) => spaceIds.includes(row.garden_space_id)).length,
      source: 'garden',
    };
  }
  return { byAuth: {}, byEmail, rebuild: false };
}

async function loadAuthUsers() {
  if (!authAdminReady()) return [];
  const payload = await authAdmin('/auth/v1/admin/users?page=1&per_page=200');
  const users = Array.isArray(payload?.users) ? payload.users : [];
  return users.map(userFromAuth);
}

async function loadAuthEmails() {
  const users = await loadAuthUsers();
  const emails = {};
  for (const user of users) {
    emails[user.id] = user.email ?? '';
  }
  return emails;
}

function attachGarden(user, gardens) {
  const garden = gardens.byAuth[user.authUserId] ?? gardens.byEmail[user.email.toLowerCase()];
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

async function authAdmin(path) {
  const url = readEnv('SUPABASE_URL');
  const secret = readEnv('SUPABASE_SECRET_KEY');
  const response = await fetch(`${url.replace(/\/$/u, '')}${path}`, {
    headers: { apikey: secret, authorization: `Bearer ${secret}` },
  });
  if (!response.ok) return {};
  return response.json().catch(() => ({}));
}

function authAdminReady() {
  return readEnv('SUPABASE_URL') !== '' && readEnv('SUPABASE_SECRET_KEY') !== '';
}

function countFor(rows, id, key = 'person_id') {
  return rows.filter((row) => row[key] === id).length;
}

function countryFromLocale(locale) {
  const parts = String(locale ?? '').split('-');
  return parts[1] ?? '';
}
