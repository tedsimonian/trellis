import type { IncomingMessage, ServerResponse } from 'node:http';

import { requireCaller } from './caller.js';
import { deleteClerkUser } from './clerk.js';
import {
  handleGardenWrite,
  readToday,
  savePlace,
  saveTime,
  type SignedCall,
} from './garden-routes.js';
import type { ApiDependencies } from './dependencies.js';
import { answerJson } from './http.js';
import { routeKey } from './routes.js';

function pathOf(url: string | undefined): URL {
  return new URL(url ?? '/', 'http://api.trellis.local');
}

const SIGNED_ROUTES: Readonly<Record<string, (call: SignedCall) => Promise<void> | void>> = {
  [routeKey('POST', '/session')]: (call) => {
    answerJson(call.response, 200, { person_id: call.caller.personId });
  },
  [routeKey('GET', '/garden')]: async (call) => {
    answerJson(call.response, 200, await call.deps.store.readGarden(call.caller.personId));
  },
  [routeKey('POST', '/garden/place')]: savePlace,
  [routeKey('POST', '/garden/time')]: saveTime,
  [routeKey('POST', '/garden/spaces')]: handleGardenWrite,
  [routeKey('POST', '/garden/containers')]: handleGardenWrite,
  [routeKey('POST', '/garden/plantings')]: handleGardenWrite,
  [routeKey('GET', '/journal/today')]: readToday,
  [routeKey('DELETE', '/account')]: async (call) => {
    await call.deps.store.deletePerson(call.caller.personId);
    await deleteClerkUser(call.deps.env, call.caller.clerkUserId);
    answerJson(call.response, 200, { deleted: true });
  },
};

export async function handleSignedIn(
  deps: ApiDependencies,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const caller = await requireCaller(deps, request, response);
  if (caller === null) return;
  const url = pathOf(request.url);
  const route = SIGNED_ROUTES[routeKey(request.method ?? 'GET', url.pathname)];
  if (route === undefined) {
    answerJson(response, 404, { error: 'No such route.' });
    return;
  }
  await route({ deps, request, response, caller });
}
