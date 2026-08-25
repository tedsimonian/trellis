import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';

import {
  everythingUnder,
  outlivingReferences,
  stillHolding,
  tablesCarriedAway,
} from './left-behind.js';

/**
 * Proof that the sweep bites.
 *
 * `probes.ts` puts the same four readings to the real migrations and finds
 * nothing left behind, which is the answer it should give and is also the answer
 * an instrument that measured nothing at all would give. This is the other half:
 * a schema built to be wrong in each of the ways a real one could be, so every
 * reading is shown finding the thing it exists to find.
 *
 * It is deliberately not the real migrations. The question here is whether the
 * walk follows a chain three deep, whether it stops where the schema says a row
 * may outlive its owner, and whether the after-sweep sees a copy of an
 * identifier that no foreign key is holding. None of that is a claim about
 * Trellis's own tables, and asking it of them would mean editing them to be
 * wrong.
 */

/** The gardener whose account is deleted. */
const GARDENER = '11111111-1111-4111-8111-111111111111';

/** A second gardener, so a reading that swept everything would be caught. */
const NEIGHBOUR = '22222222-2222-4222-8222-222222222222';

/** The gardener's own garden, one reference deep. */
const GARDEN = '33333333-3333-4333-8333-333333333333';

/** A bed in it, two references deep, which is what proves the walk carries on. */
const BED = '44444444-4444-4444-8444-444444444444';

/** The neighbour's garden, which nothing here may touch. */
const NEIGHBOURS_GARDEN = '55555555-5555-4555-8555-555555555555';

/**
 * A schema wrong in three different ways at once.
 *
 * `gardens` and `beds` are the ordinary chain, two references deep, so a walk
 * that stopped at the first hop would miss the bed. `ledger` is the deliberate
 * survivor, the shape `agent_runs` has. `photos` carries a survivor's reference
 * and is itself carried away by its bed, which is the case the second half of
 * `outlivingReferences` exists to rule out. And `stray` is the real hazard: a
 * uuid column with no reference on it at all, which no walk of the foreign key
 * graph can ever reach and which the after-sweep still has to see.
 */
const SCHEMA = `
  CREATE TABLE profiles (id uuid PRIMARY KEY);

  CREATE TABLE gardens (
    id uuid PRIMARY KEY,
    profile_id uuid NOT NULL REFERENCES profiles (id) ON DELETE CASCADE
  );

  CREATE TABLE beds (
    id uuid PRIMARY KEY,
    garden_id uuid NOT NULL REFERENCES gardens (id) ON DELETE CASCADE
  );

  CREATE TABLE ledger (
    id uuid PRIMARY KEY,
    profile_id uuid REFERENCES profiles (id) ON DELETE SET NULL
  );

  CREATE TABLE photos (
    id uuid PRIMARY KEY,
    bed_id uuid NOT NULL REFERENCES beds (id) ON DELETE CASCADE,
    profile_id uuid REFERENCES profiles (id) ON DELETE SET NULL
  );

  CREATE TABLE stray (id uuid PRIMARY KEY, garden_id uuid);
`;

/** One gardener with a garden and a bed, and a neighbour with a garden. */
const ROWS = `
  INSERT INTO profiles (id) VALUES ('${GARDENER}'), ('${NEIGHBOUR}');
  INSERT INTO gardens (id, profile_id)
    VALUES ('${GARDEN}', '${GARDENER}'), ('${NEIGHBOURS_GARDEN}', '${NEIGHBOUR}');
  INSERT INTO beds (id, garden_id) VALUES ('${BED}', '${GARDEN}');
`;

/** A database holding that schema and those rows. */
async function gardenDatabase(): Promise<PGlite> {
  const database = new PGlite();
  await database.exec(SCHEMA);
  await database.exec(ROWS);
  return database;
}

describe('what the schema says an account carries away', () => {
  it('follows a chain past its first hop and stops where a row may outlive its owner', async () => {
    const database = await gardenDatabase();

    const carried = await tablesCarriedAway(database);

    // `beds` is what proves it carried on: nothing in `beds` refers to a
    // profile, so only a walk that went through `gardens` can have reached it.
    expect([...carried].sort((left, right) => left.localeCompare(right))).toStrictEqual([
      'beds',
      'gardens',
      'photos',
      'profiles',
    ]);
  });

  it('names a reference that outlives a gardener, and only where the row does too', async () => {
    const database = await gardenDatabase();

    // `photos.profile_id` is the same kind of reference as `ledger.profile_id`
    // and is not reported, because the photo is deleted with its bed anyway. A
    // column that is nulled on a row that then goes is not something left
    // behind.
    expect(await outlivingReferences(database)).toStrictEqual(['ledger.profile_id']);
  });
});

describe('what one gardener really holds', () => {
  it('collects a row two references out, and nothing of the neighbour', async () => {
    const database = await gardenDatabase();

    const held = await everythingUnder(database, GARDENER);

    expect([...held].sort((left, right) => left.localeCompare(right))).toStrictEqual(
      [GARDENER, GARDEN, BED].sort((left, right) => left.localeCompare(right)),
    );
    expect(held).not.toContain(NEIGHBOURS_GARDEN);
  });
});

describe('the sweep afterwards', () => {
  it('finds nothing where the references really did carry everything away', async () => {
    const database = await gardenDatabase();
    const held = await everythingUnder(database, GARDENER);

    await database.exec(`DELETE FROM profiles WHERE id = '${GARDENER}';`);

    expect(await stillHolding(database, held)).toStrictEqual([]);
  });

  it('finds a copy of an identifier that no reference was holding', async () => {
    // The hazard a list of tables can never catch and this is written for: a
    // column carrying a gardener's identifier with no foreign key on it, so the
    // deletion leaves it standing and nothing in the schema says it should not.
    const database = await gardenDatabase();
    await database.exec(`INSERT INTO stray (id, garden_id) VALUES ('${NEIGHBOUR}', '${GARDEN}');`);
    const held = await everythingUnder(database, GARDENER);

    await database.exec(`DELETE FROM profiles WHERE id = '${GARDENER}';`);

    expect(await stillHolding(database, held)).toStrictEqual([
      { table: 'stray', column: 'garden_id', rows: 1 },
    ]);
  });
});
