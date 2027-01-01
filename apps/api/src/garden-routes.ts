import type { IncomingMessage, ServerResponse } from 'node:http';

import { plantIn } from '@trellis/catalogue/pure';
import {
  atCeiling,
  containerWriteSchema,
  placeWriteSchema,
  plantingWriteSchema,
  roleHasUnlimitedGarden,
  spaceWriteSchema,
  timeWriteSchema,
  type PlaceWrite,
  type PlantingWrite,
} from '@trellis/garden';

import { limitsFromGarden } from './add-ons.js';
import { appVersionIn } from './analytics.js';
import { CATALOGUE_VERSION } from './catalogue-view.js';
import type { Caller } from './caller.js';
import type { ApiDependencies } from './dependencies.js';
import { answerJson, localDateIn, readJson } from './http.js';
import { placeMatchesLookup, searchPlaces } from './places.js';
import type { GardenSnapshot } from './store.js';

export interface SignedCall {
  readonly deps: ApiDependencies;
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
  readonly caller: Caller;
}

export const NO_MATCHING_PLACE = 'No matching place, try again.';

/**
 * Checks a chosen place against the lookup, and fills in the country an older phone did not store.
 *
 * @returns null when the lookup knows no such place
 */
export async function lookedUpPlace(chosen: PlaceWrite): Promise<PlaceWrite | null> {
  const match = placeMatchesLookup(await searchPlaces(chosen.lookup_name), chosen);
  return match === undefined ? null : { ...chosen, country_code: match.country_code };
}

export async function savePlace(call: SignedCall): Promise<void> {
  const place = await lookedUpPlace(placeWriteSchema.parse(await readJson(call.request)));
  if (place === null) {
    answerJson(call.response, 400, { error: NO_MATCHING_PLACE });
    return;
  }
  await call.deps.store.setPlace(call.caller.personId, place);
  await captureGardenWrite(call, 'garden_place_saved');
  answerJson(call.response, 200, { saved: true });
}

export async function captureGardenWrite(call: SignedCall, event: string): Promise<void> {
  await call.deps.analytics.capture({
    distinctId: call.caller.authUserId,
    event,
    appVersion: appVersionIn(call.request.headers['x-app-version']),
    properties: {},
  });
}

export async function saveTime(call: SignedCall): Promise<void> {
  await call.deps.store.setTime(
    call.caller.personId,
    timeWriteSchema.parse(await readJson(call.request)),
  );
  await captureGardenWrite(call, 'garden_time_saved');
  answerJson(call.response, 200, { saved: true });
}

async function createSpace(call: SignedCall, body: unknown): Promise<void> {
  const space = spaceWriteSchema.parse(body);
  const garden = await call.deps.store.readGarden(call.caller.personId);
  const limit = limitsFromGarden(garden).spaces;
  if (ceilingReached(call, { id: space.id, held: garden.spaces, limit })) {
    answerJson(call.response, 403, { error: 'This account holds no more garden spaces.' });
    return;
  }
  const id = await call.deps.store.createSpace(call.caller.personId, space);
  await captureGardenWrite(call, 'garden_space_created');
  answerJson(call.response, 201, { id });
}

interface CeilingCheck {
  readonly id: string;
  readonly held: readonly { readonly id: string }[];
  readonly limit: number | null;
}

/**
 * Says whether one more row would pass the account's limit. A row the account already holds is a
 * repeated request, which must get its first answer again even in a full garden.
 */
function ceilingReached(call: SignedCall, check: CeilingCheck): boolean {
  if (roleHasUnlimitedGarden(call.caller.trellisRole)) return false;
  if (check.held.some((row) => row.id === check.id)) return false;
  return atCeiling(check.held.length, check.limit);
}

function plantingRefusal(
  call: SignedCall,
  planting: PlantingWrite,
  garden: GardenSnapshot,
): { readonly status: number; readonly error: string } | null {
  const limit = limitsFromGarden(garden).plants;
  if (ceilingReached(call, { id: planting.id, held: garden.plantings, limit })) {
    return { status: 403, error: 'This account holds no more plants.' };
  }
  return catalogueRefusal(call, planting);
}

function catalogueRefusal(
  call: SignedCall,
  planting: PlantingWrite,
): { readonly status: number; readonly error: string } | null {
  if (plantIn(call.deps.catalogue, planting.plant_id) === undefined) {
    return { status: 400, error: 'That plant is not in the catalogue.' };
  }
  if (planting.catalogue_version !== null && planting.catalogue_version !== CATALOGUE_VERSION) {
    return { status: 400, error: 'That catalogue version is not the one this API serves.' };
  }
  return null;
}

async function addPlanting(call: SignedCall, body: unknown): Promise<void> {
  const planting = plantingWriteSchema.parse(body);
  const garden = await call.deps.store.readGarden(call.caller.personId);
  const refusal = plantingRefusal(call, planting, garden);
  if (refusal !== null) {
    answerJson(call.response, refusal.status, { error: refusal.error });
    return;
  }
  const id = await call.deps.store.addPlanting(call.caller.personId, {
    ...planting,
    catalogue_version: CATALOGUE_VERSION,
  });
  await captureGardenWrite(call, 'garden_planting_added');
  answerJson(call.response, 201, { id });
}

async function addContainer(call: SignedCall, body: unknown): Promise<void> {
  const id = await call.deps.store.addContainer(
    call.caller.personId,
    containerWriteSchema.parse(body),
  );
  await captureGardenWrite(call, 'garden_container_added');
  answerJson(call.response, 201, { id });
}

const GARDEN_WRITES: Readonly<Record<string, (call: SignedCall, body: unknown) => Promise<void>>> =
  {
    '/garden/spaces': createSpace,
    '/garden/containers': addContainer,
    '/garden/plantings': addPlanting,
  };

export async function handleGardenWrite(call: SignedCall): Promise<void> {
  const path = new URL(call.request.url ?? '/', 'http://api.trellis.local').pathname;
  const write = GARDEN_WRITES[path];
  if (write === undefined) {
    answerJson(call.response, 404, { error: 'No such garden write.' });
    return;
  }
  await write(call, await readJson(call.request));
}

export async function readToday(call: SignedCall): Promise<void> {
  const garden = await call.deps.store.readGarden(call.caller.personId);
  if (garden.person.timezone === null) {
    answerJson(call.response, 200, { page: null });
    return;
  }
  const localDate = localDateIn(garden.person.timezone, call.deps.clock());
  answerJson(call.response, 200, {
    page: await call.deps.store.readJournalDay(call.caller.personId, localDate),
  });
}

export async function readLimits(call: SignedCall): Promise<void> {
  const garden = await call.deps.store.readGarden(call.caller.personId);
  answerJson(call.response, 200, {
    trellis_role: call.caller.trellisRole,
    unlimited_garden: roleHasUnlimitedGarden(call.caller.trellisRole),
    add_ons: limitsFromGarden(garden),
  });
}
