import type { IncomingMessage, ServerResponse } from 'node:http';

import { IDENTITY_METHOD, type IdentityAnswer } from '@trellis/domain';

import {
  removeIdentity,
  type IdentityRefusal,
  type IdentityRemoval,
  type IdentityRemovalSteps,
} from './remove.js';
import { identitySteps, reasonFor } from './steps.js';

/**
 * The second HTTP route this service has, and the only one a gardener's own
 * phone ever calls.
 *
 * It exists here rather than in the app because deleting a sign-in identity
 * needs the Supabase secret key, and plan section 11.4 keeps that key in the
 * engine: the app bundle carries the project address and the publishable key
 * and nothing else, which `apps/app/src/env-contract.ts` makes a property of
 * the build rather than a rule anybody keeps. A credential that can delete any
 * user in the project is that same argument one turn harder.
 *
 * It is deliberately not served by `handler.ts`. That file is Inngest's, and
 * the first thing it does is `refuseUnrunnableSchedules()`, which declines the
 * whole route where a deployment holds no credentials for a cron. This route is
 * neither a cron nor Inngest's, so it answers on its own entry and a deployment
 * that cannot run schedules can still let a gardener leave.
 *
 * Every answer is the shape `packages/domain/src/identity.ts` declares, so the
 * phone reads one contract rather than a status code this file invented.
 */

/** The identity is gone. */
const DELETED = 200;

/** The request carried no session, or one the platform would not recognise. */
const NO_SESSION = 401;

/** Something other than a deletion was asked for. */
const WRONG_METHOD = 405;

/** The product database still holds a profile for that identity. */
const THE_ACCOUNT_IS_STILL_HERE = 409;

/** The platform was asked and kept the identity anyway. */
const THE_PLATFORM_KEPT_IT = 502;

/** The product database could not be asked, or this deployment cannot reach it. */
const THE_PRODUCT_COULD_NOT_BE_ASKED = 503;

/** What each refusal is answered with. */
const STATUS_BY_REFUSAL: Record<IdentityRefusal, number> = {
  no_session: NO_SESSION,
  the_account_is_still_here: THE_ACCOUNT_IS_STILL_HERE,
  the_product_could_not_be_asked: THE_PRODUCT_COULD_NOT_BE_ASKED,
  the_platform_kept_it: THE_PLATFORM_KEPT_IT,
};

/** What is said when the request carried no session at all. */
const NO_TOKEN = 'That request carried no session.';

/** What is said when something other than a deletion was asked for. */
const NOT_A_DELETION = `This route answers ${IDENTITY_METHOD} and nothing else.`;

/** The one header this route reads, and the shape a session arrives in. */
const BEARER = /^Bearer (.+)$/i;

/**
 * Reads the session out of the request.
 *
 * @param header - The authorization header, if the request carried one.
 * @returns The token, or null where there was none.
 */
function tokenIn(header: string | undefined): string | null {
  return BEARER.exec(header ?? '')?.[1] ?? null;
}

/**
 * Writes one answer.
 *
 * @param response - The response being written.
 * @param status - The status to answer with.
 * @param body - What is said.
 */
function answer(response: ServerResponse, status: number, body: IdentityAnswer): void {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}

/**
 * Runs the act, turning a client that could not be opened at all into the same
 * refusal a database that could not be read produces.
 *
 * A deployment holding no credentials is exactly as unable to answer the
 * question as one whose database is out of reach, and both leave the identity
 * standing, so the gardener's phone is told the same thing and the reason
 * behind it says which it was.
 *
 * @param token - The session the request carried.
 * @param steps - The calls, opened from the environment where none is given.
 * @returns What happened.
 */
async function ran(token: string, steps: IdentityRemovalSteps | null): Promise<IdentityRemoval> {
  try {
    return await removeIdentity(steps ?? identitySteps(), token);
  } catch (thrown: unknown) {
    return {
      kind: 'refused',
      because: 'the_product_could_not_be_asked',
      reason: reasonFor(thrown),
    };
  }
}

/**
 * The route.
 *
 * @param request - The request.
 * @param response - The response.
 * @param steps - The calls. Opened from the environment where none is given,
 *   which is every caller but the tests.
 */
export async function identityRoute(
  request: IncomingMessage,
  response: ServerResponse,
  steps: IdentityRemovalSteps | null = null,
): Promise<void> {
  if (request.method !== IDENTITY_METHOD) {
    response.setHeader('allow', IDENTITY_METHOD);
    answer(response, WRONG_METHOD, { deleted: false, reason: NOT_A_DELETION });
    return;
  }
  const token = tokenIn(request.headers.authorization);
  if (token === null) {
    answer(response, NO_SESSION, { deleted: false, reason: NO_TOKEN });
    return;
  }
  const removal = await ran(token, steps);
  if (removal.kind === 'deleted') {
    answer(response, DELETED, { deleted: true });
    return;
  }
  answer(response, STATUS_BY_REFUSAL[removal.because], {
    deleted: false,
    reason: removal.reason,
  });
}

/**
 * The shape Vercel's Node runtime looks for.
 *
 * `api/identity.js` re-exports this through the bundle `build.ts` writes, for
 * the reason that file gives: Vercel matches `api/` against the tree it cloned,
 * before any build command runs.
 *
 * @param request - The request.
 * @param response - The response.
 */
export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  await identityRoute(request, response);
}
