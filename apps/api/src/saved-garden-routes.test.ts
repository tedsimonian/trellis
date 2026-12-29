import assert from 'node:assert/strict';
import type { ServerResponse } from 'node:http';
import { test } from 'node:test';

import type { SignedCall } from './garden-routes.js';
import { deleteSavedGarden } from './saved-garden-routes.js';

const PERSON_ID = '22222222-2222-4222-8222-222222222222';

function deletionCall(steps: string[], removeEveryImage: () => Promise<void>): SignedCall {
  const response = { writeHead: () => response, setHeader: () => response, end: () => response };
  return {
    deps: {
      photos: { removeEveryImage },
      store: {
        deleteGarden: () => {
          steps.push('garden');
          return Promise.resolve();
        },
      },
    },
    caller: { personId: PERSON_ID },
    response: response as unknown as ServerResponse,
  } as unknown as SignedCall;
}

await test('a deleted garden takes its images first, while its rows still say where they are', async () => {
  const steps: string[] = [];
  await deleteSavedGarden(
    deletionCall(steps, () => {
      steps.push('images');
      return Promise.resolve();
    }),
  );
  assert.deepEqual(steps, ['images', 'garden']);
});

await test('a garden whose images could not be removed stays, so the phone can ask again', async () => {
  const steps: string[] = [];
  const storageIsDown = () => Promise.reject(new Error('storage is down'));
  await assert.rejects(deleteSavedGarden(deletionCall(steps, storageIsDown)));
  assert.deepEqual(steps, []);
});
