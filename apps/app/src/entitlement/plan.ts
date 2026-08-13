import { PLAN_ALLOWANCES, type PlanAllowances, type PlanTier } from '@trellis/domain';

/**
 * Which plan the gardener on this phone is on.
 *
 * One place, and it is a constant rather than a read, because there is nothing
 * to read. There is no store receipt, no purchase flow and no column holding a
 * tier: `0012` is the newest migration and the schema has no name for a plan at
 * all, which `packages/db/src/entitlements-are-not-schema.test.ts` proves and
 * keeps proving. So every gardener is on the free tier today because nothing in
 * the product can put them on another one, and saying that here once is honest
 * where scattering a default through three screens would not be.
 *
 * **A tier is not a preference, so this is not the unit settings' pattern.** The
 * device holds the gardener's units and their answers because those are theirs
 * to choose. What somebody pays for is the store's fact and the server's, and a
 * tier a client could set is a tier a client could grant itself. Nothing here
 * writes a tier and nothing reads one from the device; the billing slice
 * replaces this module's body with a read of a receipt, and `tierOn` in
 * `@trellis/domain` is already the function that folds a running trial into it.
 *
 * Until then the caps are enforced on the device because the garden lives on
 * the device. When spaces, containers and plantings are written through
 * Supabase, the ceiling belongs in the `SECURITY DEFINER` function that writes
 * them, in the same place ownership is already re-checked by hand.
 */

/** The tier every gardener is on, because nothing can put them on another. */
export const CURRENT_TIER: PlanTier = 'free';

/** What that tier allows, which every cap in the app is measured against. */
export const CURRENT_ALLOWANCES: PlanAllowances = PLAN_ALLOWANCES[CURRENT_TIER];
