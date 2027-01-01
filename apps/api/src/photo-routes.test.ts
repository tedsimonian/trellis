import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, it } from 'node:test';

import sharp from 'sharp';

import type { SignedCall } from './garden-routes.js';
import { MOST_PHOTO_BYTES } from './photo-body.js';
import { handlePhotos } from './photo-routes.js';
import type { JournalPhoto, PhotoStore } from './photo-store.js';

const OWNER = 'owner';
const STRANGER = 'stranger';
const PHOTO_ID = '5f0c2f6e-3b1e-4a51-9d0a-0c8a3f6f1b11';
const TASK_ID = '0d9f3c0a-6a4b-4f43-8a7e-6f4f8f0f2c22';
const DAY = '2026-06-01';
const NEXT_DAY = '2026-06-02';
const PERSON_HEADER = 'x-test-person';

interface HeldPhoto {
  readonly personId: string;
  readonly photo: JournalPhoto;
  readonly jpeg: Buffer;
}

const held = new Map<string, HeldPhoto>();

function ownedBy(personId: string, photoId: string): HeldPhoto | undefined {
  const found = held.get(photoId);
  return found?.personId === personId ? found : undefined;
}

function heldByAnother(personId: string, photoId: string): boolean {
  return held.has(photoId) && ownedBy(personId, photoId) === undefined;
}

const photos: PhotoStore = {
  keep: (personId, write, jpeg) => {
    if (heldByAnother(personId, write.photoId)) return Promise.resolve(null);
    const photo = {
      id: write.photoId,
      local_date: write.localDate,
      task_id: write.taskId,
      taken_at: `${write.localDate}T09:00:00Z`,
    };
    held.set(write.photoId, { personId, photo, jpeg: held.get(write.photoId)?.jpeg ?? jpeg });
    return Promise.resolve(photo);
  },
  list: (personId, localDate) =>
    Promise.resolve(
      [...held.values()]
        .filter((one) => one.personId === personId)
        .map((one) => one.photo)
        .filter((photo) => localDate === null || photo.local_date === localDate),
    ),
  read: (personId, photoId) => Promise.resolve(ownedBy(personId, photoId)?.jpeg ?? null),
  remove: (personId, photoId) =>
    Promise.resolve(ownedBy(personId, photoId) !== undefined && held.delete(photoId)),
  removeEveryImage: () => Promise.resolve(),
};

function serve(): Server {
  return createServer((request, response) => {
    const personId = String(request.headers[PERSON_HEADER]);
    const call = { deps: { photos }, request, response, caller: { personId } };
    const { pathname } = new URL(request.url ?? '/', 'http://api.test');
    void handlePhotos(call as unknown as SignedCall, pathname);
  });
}

const server = serve();
let origin = '';
let jpeg: Uint8Array<ArrayBuffer> = new Uint8Array();

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  jpeg = new Uint8Array(
    await sharp({ create: { width: 8, height: 8, channels: 3, background: '#3a7d2c' } })
      .jpeg()
      .toBuffer(),
  );
});
after(() => server.close());
beforeEach(() => {
  held.clear();
});

function send(path: string, init: RequestInit = {}, personId = OWNER): Promise<Response> {
  return fetch(`${origin}/journal/photos${path}`, {
    ...init,
    headers: { [PERSON_HEADER]: personId },
  });
}

function upload(
  query = `?day=${DAY}`,
  body: Uint8Array<ArrayBuffer> | string = jpeg,
): Promise<Response> {
  return send(`/${PHOTO_ID}${query}`, { method: 'PUT', body });
}

void it('gives an owner their photo back, on its page and by its task', async () => {
  const kept = await upload(`?day=${DAY}&task_id=${TASK_ID}`);
  assert.equal(kept.status, 200);

  const listed = (await (await send(`?day=${DAY}`)).json()) as { photos: JournalPhoto[] };
  assert.deepEqual(
    listed.photos.map((photo) => [photo.id, photo.local_date, photo.task_id]),
    [[PHOTO_ID, DAY, TASK_ID]],
  );

  const read = await send(`/${PHOTO_ID}`);
  assert.equal(read.headers.get('content-type'), 'image/jpeg');
  assert.equal(read.headers.get('cache-control'), 'private, no-store');
  assert.ok((await read.arrayBuffer()).byteLength > 0);
});

void it('keeps one photo when a phone sends it twice', async () => {
  await upload();
  assert.equal((await upload()).status, 200);
  assert.equal(held.size, 1);
});

void it('moves a photo to the page the phone names later', async () => {
  await upload();
  await upload(`?day=${NEXT_DAY}`);
  assert.deepEqual(await (await send(`?day=${DAY}`)).json(), { photos: [] });
  const moved = (await (await send(`?day=${NEXT_DAY}`)).json()) as { photos: JournalPhoto[] };
  assert.equal(moved.photos.length, 1);
});

void it('answers a stranger as if the photo were not there', async () => {
  await upload();
  assert.equal((await send(`/${PHOTO_ID}`, {}, STRANGER)).status, 404);
  assert.equal((await send(`/${PHOTO_ID}`, { method: 'DELETE' }, STRANGER)).status, 404);
  assert.deepEqual(await (await send('', {}, STRANGER)).json(), { photos: [] });
  assert.equal(held.size, 1);
});

void it('deletes a photo for its owner', async () => {
  await upload();
  assert.equal((await send(`/${PHOTO_ID}`, { method: 'DELETE' })).status, 200);
  assert.equal((await send(`/${PHOTO_ID}`)).status, 404);
});

void it('refuses a body that is too large or is not a photo', async () => {
  const tooLarge = new Uint8Array(MOST_PHOTO_BYTES + 1);
  assert.equal((await upload(undefined, tooLarge)).status, 413);
  assert.equal((await upload(undefined, 'not a photo')).status, 415);
  assert.equal(held.size, 0);
});

void it('counts a body that does not say how long it is', async () => {
  const streamed = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(MOST_PHOTO_BYTES));
      controller.enqueue(new Uint8Array(1));
      controller.close();
    },
  });
  const answer = await send(`/${PHOTO_ID}?day=${DAY}`, {
    method: 'PUT',
    body: streamed,
    duplex: 'half',
  });
  assert.equal(answer.status, 413);
});

void it('refuses a page or an id it cannot read', async () => {
  assert.equal((await upload('')).status, 400);
  assert.equal((await upload('?day=2026-02-31')).status, 400);
  assert.equal((await upload(`?day=${DAY}&task_id=water`)).status, 400);
  assert.equal((await send('?day=yesterday')).status, 400);
  assert.equal((await send('/not-an-id')).status, 404);
});
