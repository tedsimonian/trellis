import { describe, expect, it } from 'vitest';

import { loadMigrations } from './migrations.js';

/**
 * The other half of the proof that the free tier's figures are configuration.
 *
 * `packages/domain/src/entitlements.test.ts` proves that changing one of them is
 * changing one table, by putting a different table through the same functions.
 * This proves the part that table cannot prove about itself: that the schema has
 * no name for any of it, so there is no column to alter, no constraint to drop
 * and no enumeration to regenerate when the captain moves a number.
 *
 * It reads the identifiers the migrations actually create rather than searching
 * the prose, because every one of these words appears in a comment somewhere and
 * a comment is not schema. A migration that adds `profiles.plan_tier` fails
 * here, which is the moment to come back and decide whether an entitlement has
 * become a fact about a person rather than a figure about a plan.
 */

/**
 * The words an entitlement would have to use if it were schema.
 *
 * `planting` and `plan` are the collision this list has to survive, so the match
 * is against a whole identifier's parts rather than against a substring.
 */
const ENTITLEMENT_WORDS: readonly string[] = [
  'allowance',
  'cap',
  'ceiling',
  'entitlement',
  'limit',
  'plan',
  'quota',
  'subscription',
  'tier',
  'trial',
];

/**
 * The one identifier built from those words that is not an entitlement.
 *
 * `capability_tier` is generated from `data/enums/capability_tier.yaml` and it
 * grades what a *model* can do, which is the agent layer's own vocabulary and
 * has nothing to do with what a gardener pays for. Named here rather than
 * dropped from the list above, because `tier` is exactly the word a
 * subscription column would use and losing it would blind this file to the
 * thing it exists to catch.
 */
const NOT_AN_ENTITLEMENT: readonly string[] = ['capability_tier'];

/** What a migration creates, which is the only thing that can be schema. */
const CREATES: readonly RegExp[] = [
  /create\s+table\s+(?:if\s+not\s+exists\s+)?([a-z0-9_.]+)/giu,
  /create\s+type\s+([a-z0-9_.]+)/giu,
  /add\s+column\s+(?:if\s+not\s+exists\s+)?([a-z0-9_]+)/giu,
];

/** Every identifier the migrations bring into existence. */
async function createdIdentifiers(): Promise<readonly string[]> {
  const migrations = await loadMigrations();
  const found: string[] = [];
  for (const migration of migrations) {
    for (const pattern of CREATES) {
      for (const match of migration.sql.matchAll(pattern)) {
        const name = match[1];
        if (name !== undefined) found.push(name);
      }
    }
  }
  return found;
}

/** Whether one identifier is built out of any of the words above. */
function namesAnEntitlement(identifier: string): boolean {
  if (NOT_AN_ENTITLEMENT.includes(identifier)) return false;
  const parts = identifier.split(/[._]/u);
  return parts.some((part) => ENTITLEMENT_WORDS.includes(part));
}

describe('the migrations', () => {
  it('creates something, so a silent read cannot pass this file', async () => {
    const created = await createdIdentifiers();
    expect(created.length).toBeGreaterThan(0);
    expect(created).toContain('push_devices');
  });

  it('has no name for a plan, a tier, a ceiling or a trial', async () => {
    const created = await createdIdentifiers();
    expect(created.filter(namesAnEntitlement)).toEqual([]);
  });

  it('still names the plantings the ceiling counts, which is the collision', async () => {
    // `plantings` shares its first four letters with `plan` and is real schema.
    // If the guard above ever starts matching substrings, this fails first.
    const created = await createdIdentifiers();
    expect(created).toContain('plantings');
    expect(namesAnEntitlement('plantings')).toBe(false);
  });
});
