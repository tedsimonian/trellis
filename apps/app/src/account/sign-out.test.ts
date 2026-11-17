import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openLandingNote, takeLandingNote } from './landing-note';
import { performSignOut, type SignedOutHere } from './sign-out';

const OFFLINE = { message: 'Failed to fetch' };

function recordingMark(): SignedOutHere & { readonly marks: string[] } {
  const marks: string[] = [];
  return {
    marks,
    mark: () => {
      marks.push('mark');
      return Promise.resolve();
    },
    unmark: () => {
      marks.push('unmark');
      return Promise.resolve();
    },
  };
}

async function signOutWhere(endSession: Parameters<typeof performSignOut>[0]): Promise<{
  readonly outcome: Awaited<ReturnType<typeof performSignOut>>;
  readonly marks: readonly string[];
  readonly forgotten: boolean[];
}> {
  const signedOutHere = recordingMark();
  const forgotten: boolean[] = [];
  takeLandingNote();
  const outcome = await performSignOut(
    endSession,
    () => Promise.resolve(),
    () => {
      forgotten.push(true);
      return Promise.resolve();
    },
    openLandingNote(),
    signedOutHere,
  );
  return { outcome, marks: signedOutHere.marks, forgotten };
}

void test('an offline sign-out that removed the session still ends signed out', async () => {
  const { outcome, marks, forgotten } = await signOutWhere(() =>
    Promise.resolve({ error: OFFLINE, sessionRemoved: true, unreachable: true }),
  );
  assert.equal(outcome.kind, 'signed-out');
  assert.deepEqual(marks, ['mark']);
  assert.deepEqual(forgotten, [true]);
  assert.notEqual(takeLandingNote(), null);
});

void test('a refusal that left the session in place still fails and unmarks', async () => {
  const { outcome, marks, forgotten } = await signOutWhere(() =>
    Promise.resolve({ error: OFFLINE, sessionRemoved: false, unreachable: false }),
  );
  assert.equal(outcome.kind, 'failed');
  assert.deepEqual(marks, ['mark', 'unmark']);
  assert.deepEqual(forgotten, []);
  assert.equal(takeLandingNote(), null);
});

void test('a sign-out the server answered leaves no note', async () => {
  const { outcome } = await signOutWhere(() =>
    Promise.resolve({ error: null, sessionRemoved: true, unreachable: false }),
  );
  assert.deepEqual(outcome, { kind: 'signed-out', note: null });
  assert.equal(takeLandingNote(), null);
});

void test('an offline sign-out that kept the session asks the gardener to check their connection', async () => {
  const { outcome, marks, forgotten } = await signOutWhere(() =>
    Promise.resolve({ error: OFFLINE, sessionRemoved: false, unreachable: true }),
  );
  assert.ok(outcome.kind === 'failed');
  assert.match(outcome.message, /connection/);
  assert.deepEqual(marks, ['mark', 'unmark']);
  assert.deepEqual(forgotten, []);
});
