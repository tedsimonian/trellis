import type { IncomingMessage, ServerResponse } from 'node:http';

import { plantIn, searchCatalogue } from '@trellis/catalogue/pure';

import { answerAccountRequest, isAccountRequest } from './account-deletion.js';
import { CATALOGUE_VERSION, gardenerPlant } from './catalogue-view.js';
import { requireCaller } from './caller.js';
import type { ApiDependencies } from './dependencies.js';
import { answerJson } from './http.js';
import { searchPlaces } from './places.js';
import { matchesPrefix } from './routes.js';
import { handleSignedIn } from './signed-routes.js';

export type { ApiDependencies } from './dependencies.js';

function pathOf(url: string | undefined): URL {
  return new URL(url ?? '/', 'http://api.trellis.local');
}

async function handlePlaces(url: URL, response: ServerResponse): Promise<void> {
  const query = url.searchParams.get('q')?.trim() ?? '';
  if (query === '') {
    answerJson(response, 400, { error: 'Name a real place.' });
    return;
  }
  answerJson(response, 200, { matches: await searchPlaces(query) });
}

function cataloguePlantId(pathname: string): string {
  return pathname.startsWith('/catalogue/') ? pathname.slice('/catalogue/'.length) : '';
}

function handleCatalogue(deps: ApiDependencies, url: URL, response: ServerResponse): void {
  const plantId = cataloguePlantId(url.pathname);
  if (plantId !== '') {
    const record = plantIn(deps.catalogue, plantId);
    if (record === undefined) {
      answerJson(response, 404, { error: 'That plant is not in the catalogue.' });
      return;
    }
    answerJson(response, 200, gardenerPlant(record));
    return;
  }
  answerJson(response, 200, {
    plants: searchCatalogue(deps.catalogue, url.searchParams.get('q') ?? ''),
    catalogue_version: CATALOGUE_VERSION,
  });
}

function handlePublicGet(deps: ApiDependencies, url: URL, response: ServerResponse): boolean {
  if (url.pathname === '/health') {
    answerJson(response, 200, { ok: true });
    return true;
  }
  if (matchesPrefix(url.pathname, '/catalogue')) {
    handleCatalogue(deps, url, response);
    return true;
  }
  return false;
}

async function dispatch(
  deps: ApiDependencies,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const url = pathOf(request.url);
  if (await handleGet({ deps, request, response, url })) return;
  if (isAccountRequest(request.method, url.pathname)) {
    await answerAccountRequest(deps, request, response);
    return;
  }
  await handleSignedIn(deps, request, response);
}

async function handleGet(call: {
  readonly deps: ApiDependencies;
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
  readonly url: URL;
}): Promise<boolean> {
  if ((call.request.method ?? 'GET') !== 'GET') return false;
  if (handlePublicGet(call.deps, call.url, call.response)) return true;
  return handlePlacesGet(call);
}

async function handlePlacesGet(call: {
  readonly deps: ApiDependencies;
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
  readonly url: URL;
}): Promise<boolean> {
  if (call.url.pathname !== '/places') return false;
  await handlePlaceSearch(call);
  return true;
}

async function handlePlaceSearch(call: {
  readonly deps: ApiDependencies;
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
  readonly url: URL;
}): Promise<void> {
  const caller = await requireCaller(call.deps, call.request, call.response);
  if (caller === null) return;
  await handlePlaces(call.url, call.response);
}

export async function handleApi(
  deps: ApiDependencies,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  try {
    await dispatch(deps, request, response);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The API failed.';
    answerJson(response, 400, { error: message });
  }
}
