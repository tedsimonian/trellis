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
import {
  deleteSavedGarden,
  plantingIdIn,
  readAnsweredDays,
  readSavedGarden,
  removePlanting,
  saveWholeGarden,
} from './saved-garden-routes.js';

function pathOf(url: string | undefined): URL {
  return new URL(url ?? '/', 'http://api.trellis.local');
}

type SignedRoute = (call: SignedCall) => Promise<void> | void;

const SIGNED_ROUTES: Readonly<Record<string, SignedRoute>> = {
  [routeKey('POST', '/session')]: async (call) => {
    await call.deps.analytics.capture({
      distinctId: call.caller.authUserId,
      event: 'garden_session_opened',
      appVersion: appVersionIn(call.request.headers['x-app-version']),
      properties: {},
    });
    answerJson(call.response, 200, { person_id: call.caller.personId });
  },
  [routeKey('GET', '/garden')]: readSavedGarden,
  [routeKey('POST', '/garden')]: saveWholeGarden,
  [routeKey('DELETE', '/garden')]: deleteSavedGarden,
  [routeKey('GET', '/flags')]: readFlags,
  [routeKey('GET', '/account/limits')]: readLimits,
  [routeKey('POST', '/garden/place')]: savePlace,
  [routeKey('POST', '/garden/time')]: saveTime,
  [routeKey('POST', '/garden/spaces')]: handleGardenWrite,
  [routeKey('POST', '/garden/containers')]: handleGardenWrite,
  [routeKey('POST', '/garden/plantings')]: handleGardenWrite,
  [routeKey('GET', '/journal/today')]: readToday,
  [routeKey('GET', '/journal/days')]: readAnsweredDays,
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
  const route = routeFor(call.request.method ?? 'GET', pathname);
  if (route === undefined) {
    answerJson(call.response, 404, { error: 'No such route.' });
    return;
  }
  await route(call);
}

function routeFor(method: string, pathname: string): SignedRoute | undefined {
  if (matchesPrefix(pathname, PHOTOS_PATH)) return (call) => handlePhotos(call, pathname);
  return routeForOneItem(method, pathname) ?? SIGNED_ROUTES[routeKey(method, pathname)];
}

function routeForOneItem(method: string, pathname: string): SignedRoute | undefined {
  const flagKey = flagKeyIn(method, pathname);
  if (flagKey !== null) return (call) => readOneFlag(call, flagKey);
  const plantingId = plantingIdIn(method, pathname);
  if (plantingId !== null) return (call) => removePlanting(call, plantingId);
  return undefined;
}

function flagKeyIn(method: string, pathname: string): string | null {
  if (method !== 'GET' || !pathname.startsWith('/flags/')) return null;
  return emptyToNull(decodeURIComponent(pathname.slice('/flags/'.length)));
}

function emptyToNull(value: string): string | null {
  return value === '' ? null : value;
}
