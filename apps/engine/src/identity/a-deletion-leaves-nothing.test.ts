import { createServer, type Server } from 'node:http';

import { PGlite } from '@electric-sql/pglite';
import { climateCellKey, loadClimateCells } from '@trellis/climate';
import { rowsForCrop } from '@trellis/crop-publish';
import type { CropRecord } from '@trellis/crop-schema/pure';
import { everythingUnder, loadAuthShim, loadMigrations, stillHolding } from '@trellis/db';
import { newGarden } from '@trellis/db/garden';
import {
  identityAnswerIn,
  identityDeletionRequest,
  type ClimateCell,
  type GardenSpace,
} from '@trellis/domain';
import { loadSpaceFile, loadValidatedCrops } from '@trellis/garden-loader';
import { describe, expect, it } from 'vitest';

import { clientOver } from '../read/postgrest-over-pglite.test-helper.js';
import type { EngineClient } from '../supabase.js';

import { identityRoute } from './handler.js';
import { ACCOUNT_STILL_HERE } from './remove.js';
import { identitySteps } from './steps.js';

/**
 * Deleting an account, end to end, over the call the phone really makes.
 *
 * Two halves have to land for an account to be gone: `purge_profile` takes the
 * `profiles` row and everything hanging off it, and this route takes the
 * sign-in identity, which no migration here can reach. Each half was already
 * proved on its own, and until this file existed nothing anywhere put the two
 * in the same room: `pnpm db:verify` purges an account against the real
 * migrations and knows nothing about a route, and `remove.test.ts`,
 * `steps.test.ts` and `handler.test.ts` each drive the route with the database
 * stood in for. So the one claim the product actually makes, which is that
 * both are gone afterwards and nothing of the gardener's is left, was held by
 * nobody.
 *
 * Everything below is the real thing except the platform. The migrations are
 * the real ones applied to an in-process PostgreSQL; the garden is written by
 * `create_garden` as the signed-in gardener, which is the phone's own write
 * path; the request is built by `identityDeletionRequest` and read by
 * `identityAnswerIn`, which are the two functions the phone calls, so this
 * sends the bytes a handset sends; the route is served over a real HTTP server;
 * and `identitySteps` is the shipped wiring, so `accountIsStillHere` really
 * reads `profiles` through the engine's own reader. What is stood in for is
 * GoTrue, which lives outside this repository and holds the identities; see
 * `platformOver` below for what stands in its place and why that is honest.
 *
 * The phone's own two guards, which are a build with no engine address and a
 * session that is not there, cannot be reached from here at all, because
 * neither call leaves the phone. `apps/app/src/removal/identity-call.test.ts`
 * is where those live, and `apps/app` deliberately does not depend on this app.
 */

/** The gardener whose account is deleted. Their profile id is their auth user. */
const GARDENER = '4f0a5f18-7c6e-4c2f-9a3b-9f5d0f2a1c44';

/** A second gardener, standing in the same database the whole way through. */
const STRANGER = '8b1d6a20-3e4f-4d5a-8c7b-1a2b3c4d5e6f';

/** What each gardener signs in with. A session is opaque to this product. */
const SESSIONS: ReadonlyMap<string, string> = new Map([
  ['session-for-the-gardener', GARDENER],
  ['session-for-the-stranger', STRANGER],
]);

/** What the platform says about a session it does not recognise. */
const NO_SUCH_SESSION = 'That session is not one I know.';

/** The status the platform answers where the identity has already gone. */
const ALREADY_GONE = 404;

/** What the platform says when asked for an identity it no longer holds. */
const NOT_HELD = 'That identity is not here.';

/**
 * The five tables a gardener with one garden has rows in.
 *
 * Named as an expectation rather than as the thing being swept, which is the
 * distinction `left-behind.ts` draws: what has to go is found by walking the
 * references the migrations wrote, and this is only here so a garden that
 * quietly stopped being written cannot make the sweep pass over nothing.
 */
const A_GARDEN_IS_IN = ['profiles', 'locations', 'garden_spaces', 'containers', 'plantings'];

/** The identity a published crop is given, deterministic so a run can be read. */
function cropIdFor(index: number): string {
  return `f0000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

/**
 * The platform that holds the sign-in identities, which is the one thing here
 * that is not this repository's.
 *
 * It is a table in the same database rather than a mock answering fixed values,
 * so the two assertions this file makes about an identity are reads of a real
 * row: the identity is there before the route is called and it is not there
 * afterwards. It lives in `auth`, which is the schema Supabase keeps it in and
 * which no migration in this repository creates or references, so it is outside
 * everything `left-behind.ts` sweeps and cannot flatter that half of the claim.
 *
 * The two calls are the two `steps.ts` makes, answering the shapes the Supabase
 * client answers with, including the 404 that means an earlier attempt already
 * took the identity away.
 *
 * @param db - The database holding the identities.
 * @returns Something to hang on a client in place of GoTrue.
 */
function platformOver(db: PGlite): unknown {
  return {
    getUser: (token: string) => {
      const identity = SESSIONS.get(token);
      if (identity === undefined) {
        return Promise.resolve({ data: { user: null }, error: { message: NO_SUCH_SESSION } });
      }
      return Promise.resolve({ data: { user: { id: identity } }, error: null });
    },
    admin: {
      deleteUser: async (identity: string) => {
        const gone = await db.query(
          `DELETE FROM auth.users WHERE id = '${identity}' RETURNING id;`,
        );
        if (gone.rows.length === 0) {
          return { error: { status: ALREADY_GONE, message: NOT_HELD } };
        }
        return { error: null };
      },
    },
  };
}

/**
 * The client the shipped wiring is given.
 *
 * PostgREST over the real migrations for everything the engine reads, and the
 * platform above for the two calls that are not reads.
 *
 * @param db - The database.
 * @returns The client.
 */
function engineOver(db: PGlite): EngineClient {
  // Assigned rather than spread: `EngineClient` is a class type, and spreading
  // one drops the prototype along with it.
  const client = clientOver(db) as unknown as { auth: unknown };
  client.auth = platformOver(db);
  return client as unknown as EngineClient;
}

/** The signed-in mobile client, which is who writes a garden and purges one. */
async function asGardener(db: PGlite, profileId: string): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${profileId}', false);`);
  await db.exec(`SET ROLE authenticated;`);
}

/**
 * The role the engine reads as.
 *
 * The deployed engine connects with the secret key, which is `service_role` and
 * bypasses row level security outright, so the owning role is what stands for
 * it here: `trellis_app` is granted no read of `profiles` at all, and a route
 * that could not see the row would refuse nothing and pass this file for the
 * wrong reason.
 */
async function asTheEngine(db: PGlite): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '', false);`);
}

/** The measured cell for a garden's coordinate, as `data/climate` holds it. */
async function cellFor(space: GardenSpace): Promise<ClimateCell> {
  const key = climateCellKey(space.location.latitude, space.location.longitude);
  const cell = (await loadClimateCells()).get(key);
  if (cell === undefined) throw new Error(`No climate cell for ${key}.`);
  return cell;
}

/** Publishes the crops a garden plants, the way `pnpm crops:publish` does. */
async function publish(db: PGlite, records: readonly CropRecord[]): Promise<void> {
  for (const [index, record] of records.entries()) {
    const row = {
      ...rowsForCrop(record).crop,
      id: cropIdFor(index),
      seeded_at: new Date().toISOString(),
    };
    await db.exec(
      `INSERT INTO crops SELECT * FROM jsonb_populate_record(NULL::crops, $crop$${JSON.stringify(row)}$crop$::jsonb);`,
    );
  }
}

/** Writes one committed garden as the gardener, through the phone's own path. */
async function plantAGarden(db: PGlite, profileId: string): Promise<void> {
  const space = await loadSpaceFile('fixtures/minneapolis-app-seed.yaml');
  const planted = new Set(space.plantings.map((planting) => planting.crop_slug));
  const records = (await loadValidatedCrops()).filter((record) => planted.has(record.slug));
  await asGardener(db, profileId);
  const document = JSON.stringify(
    newGarden({
      space,
      cell: await cellFor(space),
      crops: new Map(records.map((r) => [r.slug, r])),
    }),
  );
  await db.query(`SELECT create_garden($garden$${document}$garden$::jsonb);`);
}

/** A database with the real migrations, two identities, and a garden each. */
async function aGardenEach(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(await loadAuthShim());
  for (const migration of await loadMigrations()) await db.exec(migration.sql);
  // The platform's own table, which no migration here writes. See `platformOver`.
  await db.exec(`CREATE TABLE auth.users (id uuid PRIMARY KEY);`);
  await db.exec(
    `INSERT INTO auth.users (id) VALUES ('${GARDENER}'), ('${STRANGER}');
     INSERT INTO profiles (id, auth_user_id, timezone, first_auth_provider) VALUES
       ('${GARDENER}', '${GARDENER}', 'America/Chicago', 'google'),
       ('${STRANGER}', '${STRANGER}', 'America/Chicago', 'google');`,
  );
  const crops = new Set<string>();
  for (const profileId of [GARDENER, STRANGER]) {
    // Published once, because a second publish of the same slug is refused by
    // the catalogue's own uniqueness rather than by anything here.
    if (crops.size === 0) {
      const space = await loadSpaceFile('fixtures/minneapolis-app-seed.yaml');
      const planted = new Set(space.plantings.map((planting) => planting.crop_slug));
      await publish(
        db,
        (await loadValidatedCrops()).filter((r) => planted.has(r.slug)),
      );
      for (const slug of planted) crops.add(slug);
    }
    await plantAGarden(db, profileId);
  }
  return db;
}

/** Whether the platform still holds one identity. */
async function identityIsHeld(db: PGlite, identity: string): Promise<boolean> {
  const held = await db.query(`SELECT id FROM auth.users WHERE id = '${identity}';`);
  return held.rows.length > 0;
}

/** How many garden spaces one gardener has. */
async function spacesOf(db: PGlite, profileId: string): Promise<number> {
  const rows = await db.query<{ count: string }>(
    `SELECT count(*)::text AS count FROM garden_spaces WHERE profile_id = '${profileId}';`,
  );
  return Number(rows.rows[0]?.count ?? '0');
}

/** The route, on a real HTTP server, with the shipped wiring behind it. */
async function servedOver(db: PGlite): Promise<{ engine: string; server: Server }> {
  const steps = identitySteps(engineOver(db));
  const server = createServer((request, response) => {
    void identityRoute(request, response, steps);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('The route did not listen.');
  return { engine: `http://127.0.0.1:${String(address.port)}`, server };
}

/** Sends the request the phone sends, and reads the answer the phone reads. */
async function askToDelete(
  engine: string,
  token: string,
): Promise<{ status: number; answer: ReturnType<typeof identityAnswerIn> }> {
  const asked = identityDeletionRequest(engine, token);
  const response = await fetch(asked.url, { method: asked.method, headers: { ...asked.headers } });
  return {
    status: response.status,
    answer: identityAnswerIn(response.status, await response.text()),
  };
}

/** Runs one case against a fresh database and a fresh server. */
async function walkThrough(run: (db: PGlite, engine: string) => Promise<void>): Promise<void> {
  const db = await aGardenEach();
  const { engine, server } = await servedOver(db);
  try {
    await run(db, engine);
  } finally {
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });
    await db.close();
  }
}

describe('deleting an account', () => {
  it('takes the garden and the sign-in, and leaves nothing of the gardener anywhere', async () => {
    await walkThrough(async (db, engine) => {
      // Everything of theirs, read before anything goes: every table under a
      // garden is keyed on a space and the spaces are among the first rows
      // deleted, so a walk taken afterwards would collect nothing at all and
      // would pass whatever was left behind.
      await asTheEngine(db);
      const theirs = await everythingUnder(db, GARDENER);
      const before = await stillHolding(db, theirs);
      expect([...new Set(before.map((place) => place.table))]).toEqual(
        expect.arrayContaining(A_GARDEN_IS_IN),
      );

      await asGardener(db, GARDENER);
      await db.query(`SELECT purge_profile('${GARDENER}');`);

      await asTheEngine(db);
      const asked = await askToDelete(engine, 'session-for-the-gardener');

      expect(asked.answer).toStrictEqual({ deleted: true });
      expect(await identityIsHeld(db, GARDENER)).toBe(false);
      expect(await stillHolding(db, theirs)).toStrictEqual([]);
    });
  });

  it('refuses while the product still holds a profile, so the two acts cannot be asked for backwards', async () => {
    await walkThrough(async (db, engine) => {
      // An identity deleted in front of the purge would leave a garden in the
      // database with nobody able to sign in and reach it, and `purge_profile`
      // is granted to the gardener alone, so nothing could ever delete it. The
      // refusal is what makes the order a property rather than a convention.
      await asTheEngine(db);
      const asked = await askToDelete(engine, 'session-for-the-gardener');

      expect(asked.status).toBe(409);
      expect(asked.answer).toStrictEqual({ deleted: false, reason: ACCOUNT_STILL_HERE });
      expect(await identityIsHeld(db, GARDENER)).toBe(true);
      expect(await spacesOf(db, GARDENER)).toBe(1);
    });
  });

  it('leaves the other gardener their garden and their sign-in', async () => {
    await walkThrough(async (db, engine) => {
      await asGardener(db, GARDENER);
      await db.query(`SELECT purge_profile('${GARDENER}');`);
      await asTheEngine(db);
      await askToDelete(engine, 'session-for-the-gardener');

      expect(await identityIsHeld(db, STRANGER)).toBe(true);
      expect(await spacesOf(db, STRANGER)).toBe(1);
    });
  });

  it('cannot be asked for on somebody else’s behalf, because there is nothing to name them with', async () => {
    await walkThrough(async (db, engine) => {
      // The caller is read from the session and never from the request, so a
      // second gardener asking takes their own identity and nobody else's. The
      // refusal below is about their own account, which is still standing.
      await asTheEngine(db);
      const asked = await askToDelete(engine, 'session-for-the-stranger');

      expect(asked.answer).toStrictEqual({ deleted: false, reason: ACCOUNT_STILL_HERE });
      expect(await identityIsHeld(db, GARDENER)).toBe(true);
    });
  });

  it('says so rather than throwing where the session has run out', async () => {
    await walkThrough(async (db, engine) => {
      await asTheEngine(db);
      const asked = await askToDelete(engine, 'a session nobody minted');

      expect(asked.status).toBe(401);
      expect(asked.answer).toStrictEqual({ deleted: false, reason: NO_SUCH_SESSION });
      expect(await identityIsHeld(db, GARDENER)).toBe(true);
    });
  });

  it('answers a second press with the deletion that already happened', async () => {
    await walkThrough(async (db, engine) => {
      // `purge_profile` deletes a row that has already gone without complaining
      // and the platform answers 404 for an identity it no longer holds, so a
      // gardener who presses again is told the act is done rather than being
      // shown a failure about work nobody still owes.
      await asGardener(db, GARDENER);
      await db.query(`SELECT purge_profile('${GARDENER}');`);
      await asTheEngine(db);
      await askToDelete(engine, 'session-for-the-gardener');

      expect((await askToDelete(engine, 'session-for-the-gardener')).answer).toStrictEqual({
        deleted: true,
      });
    });
  });
});
