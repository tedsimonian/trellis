import { plantIn } from '@trellis/catalogue/pure';
import { gardenWriteSchema } from '@trellis/garden';
import { z } from 'zod';

import { CATALOGUE_VERSION } from './catalogue-view.js';
import type { ApiDependencies } from './dependencies.js';
import {
  captureGardenWrite,
  lookedUpPlace,
  NO_MATCHING_PLACE,
  type SignedCall,
} from './garden-routes.js';
import { answerJson, readJson } from './http.js';
import { splitByCatalogue } from './listed-garden.js';
import type { GardenSnapshot } from './store.js';

const PLANTING_PATH = '/garden/plantings/';
const PAST_DAYS_PER_PAGE = 60;

const plantingIdSchema = z.uuid();
const beforeSchema = z.iso.date().nullable();

export async function readSavedGarden(call: SignedCall): Promise<void> {
  answerJson(call.response, 200, await namedGarden(call));
}

/**
 * Saves the garden a gardener set up on their phone. An account that already holds a garden keeps
 * it, so a repeated request gets that garden back with `created` false. A plant the catalogue does
 * not list is left out and named in `unknown_plant_ids`, so it cannot hold back the rest.
 */
export async function saveWholeGarden(call: SignedCall): Promise<void> {
  const garden = gardenWriteSchema.parse(await readJson(call.request));
  const place = await lookedUpPlace(garden.place);
  if (place === null) {
    answerJson(call.response, 400, { error: NO_MATCHING_PLACE });
    return;
  }
  const { listed, unknownPlantIds } = splitByCatalogue(call.deps.catalogue, { ...garden, place });
  const created = await call.deps.store.saveGarden(call.caller.personId, listed, CATALOGUE_VERSION);
  if (created) await captureGardenWrite(call, 'garden_saved');
  answerJson(call.response, created ? 201 : 200, {
    created,
    unknown_plant_ids: unknownPlantIds,
    garden: await namedGarden(call),
  });
}

/**
 * Deletes the garden and everything written in it. The images go first, because only the garden's
 * own rows say where they are. When they cannot be removed the garden stays, so the phone can ask
 * again.
 */
export async function deleteSavedGarden(call: SignedCall): Promise<void> {
  await call.deps.photos.removeEveryImage(call.caller.personId);
  await call.deps.store.deleteGarden(call.caller.personId);
  answerJson(call.response, 200, { deleted: true });
}

export function plantingIdIn(method: string, pathname: string): string | null {
  if (method !== 'DELETE' || !pathname.startsWith(PLANTING_PATH)) return null;
  return pathname.slice(PLANTING_PATH.length);
}

export async function removePlanting(call: SignedCall, plantingId: string): Promise<void> {
  const removed = await call.deps.store.removePlanting(
    call.caller.personId,
    plantingIdSchema.parse(plantingId),
  );
  answerJson(call.response, 200, { removed });
}

/**
 * Reads the days the gardener answered, newest first. A `before` date asks for the page of days
 * older than it.
 */
export async function readAnsweredDays(call: SignedCall): Promise<void> {
  const query = new URL(call.request.url ?? '/', 'http://api.trellis.local').searchParams;
  const days = await call.deps.store.readAnsweredDays(call.caller.personId, {
    before: beforeSchema.parse(query.get('before')),
    limit: PAST_DAYS_PER_PAGE,
  });
  answerJson(call.response, 200, { days });
}

async function namedGarden(call: SignedCall): Promise<unknown> {
  const garden = await call.deps.store.readGarden(call.caller.personId);
  return { ...garden, plantings: garden.plantings.map(plantNamer(call.deps)) };
}

function plantNamer(deps: ApiDependencies) {
  return (planting: GardenSnapshot['plantings'][number]) => ({
    ...planting,
    name: plantIn(deps.catalogue, planting.plant_id)?.names.en ?? null,
  });
}
