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

  it('is repeated in the README, surface by surface', () => {
    const named = [...new Set(KNOWN_WRONG.flatMap((entry) => entry.surfaces))];
    expect(named.filter((surface) => !README.includes(surface))).toEqual([]);
  });

  it('is dated in the README as well, so the two cannot say different days', () => {
    expect(README).toContain(FROZEN_ON);
  });
});
