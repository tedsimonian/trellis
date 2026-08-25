import { z } from 'zod';

/**
 * The sign-in identity, which is the one part of an account this repository's
 * own migrations cannot reach.
 *
 * **A deletion that leaves a live sign-in identity is not a deletion.** The
 * captain settled it on 25 August 2026: deleting an account removes everything
 * the person owns from the product database, the identity included, with no
 * route back. `purge_profile` in `0037_before_something_is_gone.sql` takes the
 * `profiles` row and everything hanging off it, and it stops there, because no
 * migration here creates or references `auth.users`: that record is the
 * platform's. Signing in again afterwards handed the same person a new empty
 * profile under the identity they already had, so the confirmation screen's own
 * promise was untrue.
 *
 * So the identity is deleted through Supabase's own admin API, and that call is
 * made by `apps/engine` rather than by the phone. It needs the Supabase secret
 * key, which by this repository's rule lives where the money is spent and never
 * in the app bundle; a credential that can delete any user in the project is
 * the same argument again, one turn harder. `apps/app/src/env-contract.ts` is
 * the allow list that makes the app half of it impossible rather than merely
 * discouraged.
 *
 * This module is the one table both ends read, in the shape
 * `packages/domain/src/notifications.ts` already keeps for the two notification
 * channels: the engine answers this route and the phone calls it, so neither
 * end writes a path or a shape the other has to be kept in step with by hand.
 *
 * ## What the analytics record may know a person by
 *
 * The captain kept the analytics record in the same ruling: "we do not delete
 * logs of accounts that have been deleted. That is for our own analytics." That
 * record lives outside the product database, and the one thing this deletion
 * owes it is a constraint rather than a schema.
 *
 * **Whatever identifier the analytics service knows a person by must be minted
 * independently of everything a deletion removes, and must carry no personal
 * data.** So it is not `auth.uid()`, not `profiles.id`, and not a hash of an
 * email address or of anything else the person told the product: an identifier
 * derived from a value the person can present again is a route from the
 * analytics record back to the person, which is the one thing a deletion has to
 * close. An independently minted identifier leaves the analytics rows standing
 * with nothing in this database left to join them to, which is what the ruling
 * asks for.
 *
 * `apps/app/src/analytics/installation.ts` is what satisfies it, and it does so
 * by construction rather than by agreement: the id is drawn once on the handset,
 * derived from nothing, and kept under a handset key, so `purge_profile` and
 * `forgetGardenerState` between them can reach neither the id nor anything it
 * could be joined through.
 *
 * **What this deletion cannot promise is the handset.** That identifier survives
 * on the phone that had it, so the same handset used again is the same
 * identifier. It names an installation and not a person, which is the answer to
 * that, and whether it is the right answer is a question about the analytics
 * record rather than about this deletion.
 */

/** The engine's own route for deleting a sign-in identity. */
export const IDENTITY_ROUTE = '/api/identity';

/** The one method that route answers. A deletion is the only thing it does. */
export const IDENTITY_METHOD = 'DELETE';

/**
 * What the route answered.
 *
 * A refusal carries a reason so the phone has something to write to its log.
 * Nothing in it reaches a surface: `component-states.html` puts no code in
 * front of a gardener, so the failure card says the account is still there in
 * the gardener's own words and this is read in `adb logcat`.
 */
export const identityAnswerSchema = z.union([
  z.object({ deleted: z.literal(true) }),
  z.object({ deleted: z.literal(false), reason: z.string() }),
]);

/** What the route answered. */
export type IdentityAnswer = z.infer<typeof identityAnswerSchema>;
