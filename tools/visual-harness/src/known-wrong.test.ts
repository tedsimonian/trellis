import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { FROZEN_ON, KNOWN_WRONG } from './known-wrong.js';
import { isJudgedSurface } from './coverage.js';

/**
 * That the register of known-wrong surfaces is readable and reachable.
 *
 * It exists so that correcting one of these later does not arrive as a red run
 * that looks like a regression. That only works while the register names real
 * surfaces, says where its evidence is, and is repeated in the README a person
 * hitting a red run will open. `known-wrong.ts` is the source of truth and this
 * is what stops the README drifting off it.
 */

/** The harness package, which is this file's own grandparent directory. */
const PACKAGE_ROOT = path.join(import.meta.dirname, '..');

/** The README a person hitting a red run is sent to. */
const README = readFileSync(path.join(PACKAGE_ROOT, 'README.md'), 'utf8');

/** How an ISO date is written, which is what the frozen day has to be. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/u;

/** How the table that repeats the register opens, which is the one table naming surfaces. */
const REGISTER_TABLE_HEAD = '| Surfaces';

/** A surface name inside a cell, which the README writes in code marks. */
const SURFACE_NAME = /`([a-z0-9-]+)`/gu;

/**
 * The rows of the one README table that repeats the register.
 *
 * @returns Every line of it, the heading and the rule included.
 * @throws {Error} When the README no longer carries that table at all.
 */
function registerTableRows(): readonly string[] {
  const lines = README.split('\n');
  const head = lines.findIndex((line) => line.startsWith(REGISTER_TABLE_HEAD));
  if (head === -1) {
    throw new Error(
      `The README no longer carries the table that repeats the register. It opens ${REGISTER_TABLE_HEAD}.`,
    );
  }
  const after = lines.slice(head + 1);
  const end = after.findIndex((line) => !line.startsWith('|'));
  return end === -1 ? after : after.slice(0, end);
}

/**
 * Every surface that table names, read out of its first column alone.
 *
 * The table is the copy of the register `known-wrong.ts` points a reader at, so
 * it is what this holds the register against. Reading the whole document instead
 * is what let `garden-allotment` fall off the row on 3 September 2026 and pass
 * unseen: the same name is written twice in the README's own prose about
 * measurements taken before the freeze, so a substring test over the file found
 * it there and reported a row that names it.
 *
 * @returns The names, once each.
 */
function surfacesNamedInTheReadmeTable(): ReadonlySet<string> {
  const cells = registerTableRows().map((row) => row.split('|')[1] ?? '');
  return new Set(
    cells.flatMap((cell) => [...cell.matchAll(SURFACE_NAME)].map((found) => found[1] ?? '')),
  );
}

describe('the register of what was already wrong', () => {
  it('says which day the pictures were frozen on', () => {
    expect(FROZEN_ON).toMatch(ISO_DATE);
  });

  it('names only surfaces the comparison judges', () => {
    const named = KNOWN_WRONG.flatMap((entry) => entry.surfaces);
    expect(named.filter((surface) => !isJudgedSurface(surface))).toEqual([]);
  });

  it('names at least one surface an entry', () => {
    expect(KNOWN_WRONG.filter((entry) => entry.surfaces.length === 0)).toEqual([]);
  });

  it('says what is wrong and where the evidence is, on every entry', () => {
    for (const entry of KNOWN_WRONG) {
      expect(entry.what.trim().length).toBeGreaterThan(0);
      expect(entry.evidence.trim().length).toBeGreaterThan(0);
    }
  });

  it('is repeated in the README table, surface by surface', () => {
    const named = [...new Set(KNOWN_WRONG.flatMap((entry) => entry.surfaces))];
    const table = surfacesNamedInTheReadmeTable();
    expect(named.filter((surface) => !table.has(surface))).toEqual([]);
  });

  it('is dated in the README as well, so the two cannot say different days', () => {
    expect(README).toContain(FROZEN_ON);
  });
});
