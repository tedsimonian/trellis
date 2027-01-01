import type { IncomingMessage, ServerResponse } from 'node:http';

import { plantIn, searchCatalogue } from '@trellis/catalogue/pure';

import { CATALOGUE_VERSION, gardenerCatalogueHit, gardenerPlant } from './catalogue-view.js';
import { gardenerClimate } from './climate.js';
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
  const hits = searchCatalogue(deps.catalogue, url.searchParams.get('q') ?? '');
  answerJson(response, 200, {
    plants: hits.flatMap((hit) => {
      const record = plantIn(deps.catalogue, hit.id);
      return record === undefined ? [] : [gardenerCatalogueHit(record)];
    }),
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

async function handleClimateGet(call: {
  readonly deps: ApiDependencies;
  readonly url: URL;
  readonly response: ServerResponse;
}): Promise<boolean> {
  if (call.url.pathname !== '/climate') return false;
  const query = climateQueryFrom(call.url);
  if (query === null) {
    answerJson(call.response, 400, { error: 'Name a real place.' });
    return true;
  }
  const cell = await call.deps.climateFor({ ...query, at: call.deps.clock() });
  answerJson(call.response, 200, gardenerClimate(cell));
  return true;
}

function climateQueryFrom(url: URL): {
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
} | null {
  return namedClimatePlace(
    numberParam(url, 'latitude'),
    numberParam(url, 'longitude'),
    url.searchParams.get('timezone')?.trim() ?? '',
  );
}

function namedClimatePlace(
  latitude: number | null,
  longitude: number | null,
  timezone: string,
): {
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
} | null {
  if (latitude === null) return null;
  if (longitude === null) return null;
  if (timezone === '') return null;
  return { latitude, longitude, timezone };
}

function numberParam(url: URL, name: string): number | null {
  const raw = url.searchParams.get(name);
  if (raw === null || raw.trim() === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

async function dispatch(
  deps: ApiDependencies,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const url = pathOf(request.url);
  if (await handleGet({ deps, request, response, url })) return;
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
  return handleOpenGet(call);
}

async function handleOpenGet(call: {
  readonly deps: ApiDependencies;
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
  readonly url: URL;
}): Promise<boolean> {
  if (await handleClimateGet(call)) return true;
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
