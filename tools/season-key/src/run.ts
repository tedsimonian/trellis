import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { readStoredSeason, type StoredSeason } from './shape.js';

const RECORD_FILE = new URL('../season-shape.json', import.meta.url);

const KEYS_FILE = 'apps/app/src/device/device-keys.ts';

const SUCCESS = 0;
const FAILURE = 1;

function readRecord(): StoredSeason | null {
  if (!existsSync(RECORD_FILE)) return null;
  return JSON.parse(readFileSync(RECORD_FILE, 'utf8')) as StoredSeason;
}

function sameShape(left: StoredSeason, right: StoredSeason): boolean {
  return left.shape.join('\n') === right.shape.join('\n');
}

function reportShapeChange(recorded: StoredSeason, current: StoredSeason): void {
  const was = new Set(recorded.shape);
  const now = new Set(current.shape);
  console.error(`\nThe stored season's shape changed under ${current.seasonKey}:\n`);
  for (const line of recorded.shape.filter((one) => !now.has(one))) console.error(`  - ${line}`);
  for (const line of current.shape.filter((one) => !was.has(one))) console.error(`  + ${line}`);
  console.error(
    '\nThe phone reads a stored season it cannot parse as no garden at all, so a returning ' +
      `gardener would be offered setup again. Give SEASON_KEY in ${KEYS_FILE} a new version, ` +
      'then run pnpm season-key:save.',
  );
}

function check(recorded: StoredSeason | null, current: StoredSeason): number {
  if (recorded === null) {
    console.error('No stored season shape is recorded. Run pnpm season-key:save.');
    return FAILURE;
  }
  if (recorded.seasonKey !== current.seasonKey) {
    console.error(
      `SEASON_KEY is ${current.seasonKey}, but the recorded shape is the one ${recorded.seasonKey} ` +
        'holds. Run pnpm season-key:save to record the shape the new key holds.',
    );
    return FAILURE;
  }
  if (!sameShape(recorded, current)) {
    reportShapeChange(recorded, current);
    return FAILURE;
  }
  console.log(`The stored season keeps the shape ${current.seasonKey} was recorded with.`);
  return SUCCESS;
}

function save(recorded: StoredSeason | null, current: StoredSeason): number {
  if (recorded?.seasonKey === current.seasonKey && !sameShape(recorded, current)) {
    reportShapeChange(recorded, current);
    return FAILURE;
  }
  writeFileSync(RECORD_FILE, `${JSON.stringify(current, null, 2)}\n`);
  console.log(`Recorded the shape of the season stored under ${current.seasonKey}.`);
  return SUCCESS;
}

export function run(argv: readonly string[]): Promise<number> {
  const { values } = parseArgs({
    args: argv.slice(2),
    options: { save: { type: 'boolean' } },
  });
  const current = readStoredSeason();
  const recorded = readRecord();
  return Promise.resolve(values.save === true ? save(recorded, current) : check(recorded, current));
}
