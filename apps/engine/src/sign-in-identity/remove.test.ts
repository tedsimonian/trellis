import assert from 'node:assert/strict';
import { test } from 'node:test';

import { err, ok } from '@trellis/domain';

import { removeSignInIdentity, type SignInIdentityRemovalSteps } from './remove.js';

const TOKEN = 'session-token';
const PROFILE = '6f1b2c3d-0000-4000-8000-0000000000aa';

function stepsWhere(overrides: Partial<SignInIdentityRemovalSteps>): SignInIdentityRemovalSteps {
  return {
    readCaller: () => Promise.resolve(ok(PROFILE)),
    accountIsStillHere: () => Promise.resolve(ok(false)),
    deleteSignInIdentity: () => Promise.resolve(ok(undefined)),
    ...overrides,
  };
}

void test('a session whose product account is gone deletes the sign-in identity', async () => {
  const removal = await removeSignInIdentity(stepsWhere({}), TOKEN);
  assert.deepEqual(removal, { kind: 'deleted' });
});

void test('a bad session is refused before the product is asked', async () => {
  const removal = await removeSignInIdentity(
    stepsWhere({ readCaller: () => Promise.resolve(err('That session is not signed in.')) }),
    TOKEN,
  );
  assert.deepEqual(removal, {
    kind: 'refused',
    because: 'no_session',
    reason: 'That session is not signed in.',
  });
});

void test('an account the product still holds is left in place', async () => {
  const removal = await removeSignInIdentity(
    stepsWhere({ accountIsStillHere: () => Promise.resolve(ok(true)) }),
    TOKEN,
  );
  assert.deepEqual(removal, {
    kind: 'refused',
    because: 'the_account_is_still_here',
    reason:
      'The product still holds a profile for this identity, so the account has not been deleted yet.',
  });
});

void test('a platform that keeps the identity reports that it stayed', async () => {
  const removal = await removeSignInIdentity(
    stepsWhere({
      deleteSignInIdentity: () => Promise.resolve(err('The platform kept the identity.')),
    }),
    TOKEN,
  );
  assert.deepEqual(removal, {
    kind: 'refused',
    because: 'the_platform_kept_it',
    reason: 'The platform kept the identity.',
  });
});
