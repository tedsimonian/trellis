import type { IncomingMessage, ServerResponse } from 'node:http';

import { clerkUserFromToken } from './clerk.js';
import type { ApiDependencies } from './dependencies.js';
import { answerJson, tokenIn } from './http.js';

export interface Caller {
  readonly personId: string;
  readonly clerkUserId: string;
  readonly trellisRole: string | null;
}

export async function callerOf(
  deps: ApiDependencies,
  request: IncomingMessage,
): Promise<Caller | null> {
  const token = tokenIn(request.headers.authorization);
  if (token === null) return null;
  const identity = await clerkUserFromToken(deps.env, token);
  if (identity === null) return null;
  const personId = await deps.store.ensurePerson(identity.clerkUserId);
  await deps.store.setTrellisRole(personId, identity.trellisRole);
  return {
    personId,
    clerkUserId: identity.clerkUserId,
    trellisRole: identity.trellisRole,
  };
}

export async function requireCaller(
  deps: ApiDependencies,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<Caller | null> {
  const caller = await callerOf(deps, request);
  if (caller === null) {
    answerJson(response, 401, { error: 'Sign in with Clerk to use this API.' });
    return null;
  }
  return caller;
}
