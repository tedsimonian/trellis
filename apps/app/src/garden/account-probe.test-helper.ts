import type { createProbeDatabase } from '@trellis/db';

import type { AddSpaceCall, CreateGardenCall } from '../onboarding/publish';

import type { ReadSpacesCall } from './space-identity';

/**
 * The calls a test makes against the real migrations, as the phone makes them.
 *
 * `pnpm db:verify` applies every migration to an in-process PostgreSQL and this
 * is how a test drives the app's own path over it: `create_garden` and
 * `add_space` are the real functions, the read runs as the signed-in role under
 * the real row level security, and what stands in for a device is a variable.
 *
 * **Every shim here passes its argument exactly as the phone passes it**, which
 * is a plain string with no cast in front of it. That is not a detail of the
 * SQL: the whole class of defect these tests exist to catch is a handset sending
 * its own identifier where the account's belongs, and a `$1::uuid` anywhere in
 * this file would make the database accept `space-1755000000000` and the tests
 * would pass over an app that cannot delete anything. See
 * `removal/taking-something-out-reaches-the-account.test.ts`.
 */

/** The probe database, as the type its own constructor answers with. */
export type ProbeDatabase = Awaited<ReturnType<typeof createProbeDatabase>>;

/**
 * Becomes the signed-in gardener, which is who every call is made as.
 *
 * @param db - The probe database.
 * @param profile - The gardener.
 */
export async function signIn(db: ProbeDatabase, profile: string): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${profile}', false);`);
  await db.exec(`SET ROLE authenticated;`);
}

/**
 * The gardeners the probe database was seeded with, in a fixed order.
 *
 * @param db - The probe database.
 * @returns Their profile identifiers.
 */
export async function gardeners(db: ProbeDatabase): Promise<readonly string[]> {
  const rows = await db.query<{ id: string }>(`SELECT id::text AS id FROM profiles ORDER BY id;`);
  return rows.rows.map((row) => row.id);
}

/**
 * `create_garden`, called the way the phone calls it.
 *
 * @param db - The probe database.
 * @returns The call.
 */
export function createGardenOver(db: ProbeDatabase): CreateGardenCall {
  return async (garden) => {
    const rows = await db.query<{ minted: unknown }>(`SELECT create_garden($1::jsonb) AS minted;`, [
      JSON.stringify(garden),
    ]);
    return { data: rows.rows[0]?.minted ?? null, error: null };
  };
}

/**
 * `add_space`, called the way the phone calls it.
 *
 * @param db - The probe database.
 * @returns The call.
 */
export function addSpaceOver(db: ProbeDatabase): AddSpaceCall {
  return async (space) => {
    const rows = await db.query<{ minted: unknown }>(`SELECT add_space($1::jsonb) AS minted;`, [
      JSON.stringify(space),
    ]);
    return { data: rows.rows[0]?.minted ?? null, error: null };
  };
}

/**
 * The read that recognises a bed, as SQL that answers in PostgREST's own shape.
 *
 * The same read the catch-up, adding a plant and taking something out all make,
 * because recognising a space is one question with one answer. It runs as the
 * signed-in role, so the read policies are what decide which rows it can see
 * rather than this query.
 *
 * @param db - The probe database.
 * @returns The call.
 */
export function readSpacesOver(db: ProbeDatabase): ReadSpacesCall {
  return async () => {
    const rows = await db.query<Record<string, unknown>>(
      `SELECT s.id::text AS id, s.name, s.exposure::text AS exposure,
              s.placement::text AS placement,
              jsonb_build_object(
                'id', l.id::text, 'climate_cell_key', l.climate_cell_key) AS locations,
              coalesce((SELECT jsonb_agg(jsonb_build_object(
                          'id', c.id::text, 'kind', c.kind::text, 'label', c.label))
                        FROM containers c WHERE c.garden_space_id = s.id), '[]'::jsonb) AS containers
         FROM garden_spaces s
         JOIN locations l ON l.id = s.location_id
        WHERE s.archived_at IS NULL;`,
    );
    return { data: rows.rows, error: null };
  };
}
