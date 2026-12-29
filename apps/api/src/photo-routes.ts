import type { ServerResponse } from 'node:http';

import { z } from 'zod';

import type { SignedCall } from './garden-routes.js';
import { answerJson } from './http.js';
import { readPhotoBytes } from './photo-body.js';
import { privateJpeg } from './photo-image.js';

export const PHOTOS_PATH = '/journal/photos';

const NO_SUCH_PHOTO = 'No such photo.';

const photoIdSchema = z.uuid();
const pageSchema = z.object({ day: z.iso.date(), task_id: z.uuid().nullable() });
const listSchema = z.iso.date().nullable();

function urlOf(call: SignedCall): URL {
  return new URL(call.request.url ?? '/', 'http://api.trellis.local');
}

function answerPhoto(response: ServerResponse, jpeg: Buffer): void {
  response.writeHead(200, {
    'content-type': 'image/jpeg',
    'content-length': jpeg.byteLength,
    'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff',
  });
  response.end(jpeg);
}

async function listPhotos(call: SignedCall): Promise<void> {
  const day = listSchema.safeParse(urlOf(call).searchParams.get('day'));
  if (!day.success) {
    answerJson(call.response, 400, { error: 'Name the day as YYYY-MM-DD.' });
    return;
  }
  answerJson(call.response, 200, {
    photos: await call.deps.photos.list(call.caller.personId, day.data),
  });
}

async function readPhoto(call: SignedCall, photoId: string): Promise<void> {
  const jpeg = await call.deps.photos.read(call.caller.personId, photoId);
  if (jpeg === null) {
    answerJson(call.response, 404, { error: NO_SUCH_PHOTO });
    return;
  }
  answerPhoto(call.response, jpeg);
}

/**
 * Takes the photo out of the request, answering the refusal itself.
 *
 * @returns null when the request was refused.
 */
async function photoIn(call: SignedCall): Promise<Buffer | null> {
  const bytes = await readPhotoBytes(call.request);
  if (bytes === null) {
    answerJson(call.response, 413, { error: 'That photo is too large.' });
    return null;
  }
  const jpeg = await privateJpeg(bytes);
  if (jpeg === null) {
    answerJson(call.response, 415, { error: 'Send a JPEG, PNG or WebP photo.' });
  }
  return jpeg;
}

async function keepPhoto(call: SignedCall, photoId: string): Promise<void> {
  const query = urlOf(call).searchParams;
  const page = pageSchema.safeParse({ day: query.get('day'), task_id: query.get('task_id') });
  if (!page.success) {
    answerJson(call.response, 400, { error: 'Name the day as YYYY-MM-DD, and a task by its id.' });
    return;
  }
  const jpeg = await photoIn(call);
  if (jpeg === null) return;
  const photo = await call.deps.photos.keep(
    call.caller.personId,
    { photoId, localDate: page.data.day, taskId: page.data.task_id },
    jpeg,
  );
  if (photo === null) {
    answerJson(call.response, 404, { error: 'No such photo or task on that page.' });
    return;
  }
  answerJson(call.response, 200, { photo });
}

async function removePhoto(call: SignedCall, photoId: string): Promise<void> {
  const removed = await call.deps.photos.remove(call.caller.personId, photoId);
  if (!removed) {
    answerJson(call.response, 404, { error: NO_SUCH_PHOTO });
    return;
  }
  answerJson(call.response, 200, { deleted: true });
}

const ONE_PHOTO_ROUTES: Readonly<
  Record<string, (call: SignedCall, photoId: string) => Promise<void>>
> = {
  GET: readPhoto,
  PUT: keepPhoto,
  DELETE: removePhoto,
};

async function handleOnePhoto(call: SignedCall, photoId: string): Promise<void> {
  const route = ONE_PHOTO_ROUTES[call.request.method ?? 'GET'];
  if (route === undefined || !photoIdSchema.safeParse(photoId).success) {
    answerJson(call.response, 404, { error: NO_SUCH_PHOTO });
    return;
  }
  await route(call, photoId);
}

export async function handlePhotos(call: SignedCall, pathname: string): Promise<void> {
  if (pathname !== PHOTOS_PATH) {
    await handleOnePhoto(call, pathname.slice(PHOTOS_PATH.length + 1));
    return;
  }
  if (call.request.method !== 'GET') {
    answerJson(call.response, 404, { error: 'No such route.' });
    return;
  }
  await listPhotos(call);
}
