import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { hashPassword } from './passwords.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SEED_PATH = join(ROOT, 'data', 'seed.json');
const RUNTIME_PATH = join(ROOT, 'data', 'runtime-state.json');

/**
 * Loads the sample seed and hashes each sample staff password.
 *
 * @returns Fresh dashboard state cloned from the seed file
 */
export function loadSeed() {
  const seed = JSON.parse(readFileSync(SEED_PATH, 'utf8'));
  seed.staff = seed.staff.map((person) => staffFromSeed(person));
  return seed;
}

function staffFromSeed(person) {
  const { samplePassword, ...rest } = person;
  return { ...rest, passwordHash: hashPassword(samplePassword) };
}

/**
 * Reads persisted sample-store changes, or seeds a new store when none exist.
 *
 * @returns Dashboard state ready for the server
 */
export function loadStore() {
  if (!existsSync(RUNTIME_PATH)) return loadSeed();
  return JSON.parse(readFileSync(RUNTIME_PATH, 'utf8'));
}

/**
 * Writes the current sample store so a restart keeps staff actions. A read-only
 * filesystem keeps the change in memory and skips the write.
 *
 * @param state - Dashboard state to persist
 */
export function saveStore(state) {
  try {
    mkdirSync(dirname(RUNTIME_PATH), { recursive: true });
    writeFileSync(RUNTIME_PATH, `${JSON.stringify(state, null, 2)}\n`);
  } catch (error) {
    if (readOnlyFilesystem(error)) return;
    throw error;
  }
}

function readOnlyFilesystem(error) {
  return (
    error instanceof Error &&
    'code' in error &&
    (error.code === 'EROFS' || error.code === 'EACCES' || error.code === 'EPERM')
  );
}

/**
 * Builds the next id for a named prefix from existing rows.
 *
 * @param rows - Rows that already have an id
 * @param prefix - Id prefix such as aud or note
 * @returns Next unused id
 */
export function nextId(rows, prefix) {
  return `${prefix}-${String(rows.length + 1).padStart(3, '0')}-${Date.now()}`;
}

/**
 * Finds a gardener by id.
 *
 * @param state - Dashboard state
 * @param gardenerId - Gardener account id
 * @returns The gardener, or undefined
 */
export function gardenerById(state, gardenerId) {
  return state.gardeners.find((row) => row.id === gardenerId);
}

/**
 * Finds a staff member by email, ignoring case.
 *
 * @param state - Dashboard state
 * @param email - Email typed at sign-in
 * @returns The staff member, or undefined
 */
export function staffByEmail(state, email) {
  const needle = email.trim().toLowerCase();
  return state.staff.find((row) => row.email.toLowerCase() === needle);
}

/**
 * Finds a staff member by id.
 *
 * @param state - Dashboard state
 * @param staffId - Staff account id
 * @returns The staff member, or undefined
 */
export function staffById(state, staffId) {
  return state.staff.find((row) => row.id === staffId);
}

/**
 * Finds the existing staff account bound to a Google or Apple sign-in.
 *
 * @param state - Dashboard state
 * @param provider - google or apple
 * @returns The staff member, or undefined when that account does not exist
 */
export function staffForOauth(state, provider) {
  const staffId = state.oauthStaff?.[provider];
  if (staffId === undefined) return undefined;
  return staffById(state, staffId);
}

/**
 * Returns a staff record with the password hash removed.
 *
 * @param person - Staff record
 * @returns Public staff fields
 */
export function publicStaff(person) {
  const { passwordHash, ...rest } = person;
  return rest;
}
