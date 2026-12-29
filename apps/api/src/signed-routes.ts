import type { IncomingMessage, ServerResponse } from 'node:http';

import { appVersionIn } from './analytics.js';
import { requireCaller } from './caller.js';
import { deleteAuthUser } from './session.js';
import type { ApiDependencies } from './dependencies.js';
import { readFlags, readOneFlag } from './flag-routes.js';
import {
  handleGardenWrite,
  readLimits,
  readToday,
  savePlace,
  saveTime,
  type SignedCall,
} from './garden-routes.js';
import { answerJson } from './http.js';
import { saveJournalAnswer } from './journal-routes.js';
import { handlePhotos, PHOTOS_PATH } from './photo-routes.js';
import { matchesPrefix, routeKey } from './routes.js';

function pathOf(url: string | undefined): URL {
  return new URL(url ?? '/', 'http://api.trellis.local');
}

const SIGNED_ROUTES: Readonly<Record<string, (call: SignedCall) => Promise<void> | void>> = {
  [routeKey('POST', '/session')]: async (call) => {
    await call.deps.analytics.capture({
      distinctId: call.caller.authUserId,
      event: 'garden_session_opened',
      appVersion: appVersionIn(call.request.headers['x-app-version']),
      properties: {},
    });
    answerJson(call.response, 200, { person_id: call.caller.personId });
  },
  [routeKey('GET', '/garden')]: async (call) => {
    answerJson(call.response, 200, await call.deps.store.readGarden(call.caller.personId));
  },
  [routeKey('GET', '/flags')]: readFlags,
  [routeKey('GET', '/account/limits')]: readLimits,
  [routeKey('POST', '/garden/place')]: savePlace,
  [routeKey('POST', '/garden/time')]: saveTime,
  [routeKey('POST', '/garden/spaces')]: handleGardenWrite,
  [routeKey('POST', '/garden/containers')]: handleGardenWrite,
  [routeKey('POST', '/garden/plantings')]: handleGardenWrite,
  [routeKey('GET', '/journal/today')]: readToday,
  [routeKey('POST', '/journal/answers')]: saveJournalAnswer,
  [routeKey('DELETE', '/account')]: async (call) => {
    await call.deps.photos.removeEveryImage(call.caller.personId);
    await call.deps.store.deletePerson(call.caller.personId);
    await deleteAuthUser(call.deps.env, call.caller.authUserId);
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
  await dispatchSigned({ deps, request, response, caller }, url.pathname);
}

async function dispatchSigned(call: SignedCall, pathname: string): Promise<void> {
  const flagKey = flagKeyIn(call.request.method ?? 'GET', pathname);
  if (flagKey !== null) {
    await readOneFlag(call, flagKey);
    return;
  }
  if (matchesPrefix(pathname, PHOTOS_PATH)) {
    await handlePhotos(call, pathname);
    return;
  }
  await runSignedRoute(call, pathname);
}

async function runSignedRoute(call: SignedCall, pathname: string): Promise<void> {
  const route = SIGNED_ROUTES[routeKey(call.request.method ?? 'GET', pathname)];
  if (route === undefined) {
    answerJson(call.response, 404, { error: 'No such route.' });
    return;
  }
  await route(call);
}

function flagKeyIn(method: string, pathname: string): string | null {
  if (method !== 'GET' || !pathname.startsWith('/flags/')) return null;
  return emptyToNull(decodedPart(pathname.slice('/flags/'.length)));
}

function decodedPart(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return '';
  }
}

function emptyToNull(value: string): string | null {
  return value === '' ? null : value;
}
