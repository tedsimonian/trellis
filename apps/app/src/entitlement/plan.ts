import { allowancesInForce, type PlanAllowances, type PlanTier } from '@trellis/domain';

/**
 * Which plan the gardener on this phone is on, and whether any plan is in force.
 *
 * One place, and it is a constant rather than a read, because there is nothing
 * to read. There is no store receipt, no purchase flow and no column holding a
 * tier: the schema has no name for a plan at all, which
 * `packages/db/src/entitlements-are-not-schema.test.ts` proves and keeps
 * proving. So every gardener is on the free tier today because nothing in the
 * product can put them on another one, and saying that here once is honest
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

/**
 * Whether that tier's figures are enforced.
 *
 * False, and it is the whole of the MVP posture. The captain's direction of 18
 * August 2026 is that no feature is locked behind a plan while the MVP is being
 * tested, because every feature has to be reachable to be tested and a gardener
 * cannot buy their way past a ceiling that has no store behind it.
 * `MVP_ALLOWANCES` in `@trellis/domain` carries the direction in full and says
 * why the absence of a limit is written as an absence rather than as a very
 * large number.
 *
 * **This word is how plans come back.** Nothing else has to move: the tier
 * above, the captain's figures, every check that reads them, the screen that
 * states a ceiling and the three sentences it says are all still here and still
 * tested. `entitlement/caps.test.ts` walks both positions.
 */
const PLANS_ARE_IN_FORCE = false;

/** What the app measures a garden against, which is no plan at all today. */
export const CURRENT_ALLOWANCES: PlanAllowances = allowancesInForce(
  CURRENT_TIER,
  PLANS_ARE_IN_FORCE,
);
