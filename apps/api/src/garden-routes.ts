import type { IncomingMessage, ServerResponse } from 'node:http';

import { plantIn } from '@trellis/catalogue/pure';
import {
  containerWriteSchema,
  FREE_PLANT_LIMIT,
  FREE_SPACE_LIMIT,
  placeWriteSchema,
  plantingWriteSchema,
  spaceWriteSchema,
  timeWriteSchema,
} from '@trellis/garden';

import { CATALOGUE_VERSION } from './catalogue-view.js';
import type { Caller } from './caller.js';
import type { ApiDependencies } from './dependencies.js';
import { answerJson, localDateIn, readJson } from './http.js';
import { placeMatchesLookup, searchPlaces } from './places.js';

export interface SignedCall {
  readonly deps: ApiDependencies;
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
  readonly caller: Caller;
}

export async function savePlace(call: SignedCall): Promise<void> {
  const chosen = placeWriteSchema.parse(await readJson(call.request));
  const matches = await searchPlaces(chosen.lookup_name);
  if (placeMatchesLookup(matches, chosen) === undefined) {
    answerJson(call.response, 400, { error: 'No matching place, try again.' });
    return;
  }
  await call.deps.store.setPlace(call.caller.personId, chosen);
  answerJson(call.response, 200, { saved: true });
}

export async function saveTime(call: SignedCall): Promise<void> {
  await call.deps.store.setTime(
    call.caller.personId,
    timeWriteSchema.parse(await readJson(call.request)),
  );
  answerJson(call.response, 200, { saved: true });
}

async function createSpace(call: SignedCall, body: unknown): Promise<void> {
  const garden = await call.deps.store.readGarden(call.caller.personId);
  if (garden.spaces.length >= FREE_SPACE_LIMIT) {
    answerJson(call.response, 403, { error: 'A free account holds one garden space.' });
    return;
  }
  const id = await call.deps.store.createSpace(call.caller.personId, spaceWriteSchema.parse(body));
  answerJson(call.response, 201, { id });
}

async function addPlanting(call: SignedCall, body: unknown): Promise<void> {
  const planting = plantingWriteSchema.parse(body);
  const garden = await call.deps.store.readGarden(call.caller.personId);
  if (garden.plantings.length >= FREE_PLANT_LIMIT) {
    answerJson(call.response, 403, { error: 'A free account holds ten plants.' });
    return;
  }
  if (plantIn(call.deps.catalogue, planting.plant_id) === undefined) {
    answerJson(call.response, 400, { error: 'That plant is not in the catalogue.' });
    return;
  }
  if (planting.catalogue_version !== CATALOGUE_VERSION) {
    answerJson(call.response, 400, {
      error: 'That catalogue version is not the one this API serves.',
    });
    return;
  }
  const id = await call.deps.store.addPlanting(call.caller.personId, planting);
  answerJson(call.response, 201, { id });
}

async function addContainer(call: SignedCall, body: unknown): Promise<void> {
  const id = await call.deps.store.addContainer(
    call.caller.personId,
    containerWriteSchema.parse(body),
  );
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
