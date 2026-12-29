import type { IncomingMessage, ServerResponse } from 'node:http';

import { trellisRoleFrom } from '@trellis/garden';

import type { ApiDependencies } from './dependencies.js';
import { answerJson, tokenIn } from './http.js';
import { authUserFromToken } from './session.js';

export interface Caller {
  readonly personId: string;
  readonly authUserId: string;
  readonly trellisRole: string | null;
}

export async function callerOf(
  deps: ApiDependencies,
  request: IncomingMessage,
): Promise<Caller | null> {
  const token = tokenIn(request.headers.authorization);
  if (token === null) return null;
  const identity = await authUserFromToken(deps.env, token);
  if (identity === null) return null;
  const personId = await deps.store.ensurePerson(identity.authUserId);
  const garden = await deps.store.readGarden(personId);
  return {
    personId,
    authUserId: identity.authUserId,
    trellisRole: trellisRoleFrom(garden.person.trellis_role),
  };
}

export async function requireCaller(
  deps: ApiDependencies,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<Caller | null> {
  const caller = await callerOf(deps, request);
  if (caller === null) {
    answerJson(response, 401, { error: 'Sign in to use this API.' });
    return null;
  }
  return caller;
}
