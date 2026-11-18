import type { IncomingMessage, ServerResponse } from 'node:http';

import { SIGN_IN_IDENTITY_METHOD, type SignInIdentityAnswer } from '@trellis/domain';

import { reasonOf } from '../caller.js';
import { engineDependencies } from '../dependencies.js';
import { answerJson, tokenIn, type JsonAnswer } from '../http.js';

import {
  removeSignInIdentity,
  type SignInIdentityRefusal,
  type SignInIdentityRemoval,
} from './remove.js';
import { signInIdentitySteps } from './steps.js';

const steps = signInIdentitySteps(engineDependencies().client);

const DELETED = 200;

const NO_SESSION = 401;

const WRONG_METHOD = 405;

const THE_ACCOUNT_IS_STILL_HERE = 409;

const THE_PLATFORM_KEPT_IT = 502;

const THE_PRODUCT_COULD_NOT_BE_ASKED = 503;

const STATUS_BY_REFUSAL: Record<SignInIdentityRefusal, number> = {
  no_session: NO_SESSION,
  the_account_is_still_here: THE_ACCOUNT_IS_STILL_HERE,
  the_product_could_not_be_asked: THE_PRODUCT_COULD_NOT_BE_ASKED,
  the_platform_kept_it: THE_PLATFORM_KEPT_IT,
};

const NO_TOKEN = 'That request carried no session.';

const NOT_A_DELETION = `This route answers ${SIGN_IN_IDENTITY_METHOD} and nothing else.`;

const answer: JsonAnswer<SignInIdentityAnswer> = answerJson;

async function removeOrRefuse(token: string): Promise<SignInIdentityRemoval> {
  try {
    return await removeSignInIdentity(steps, token);
  } catch (thrown: unknown) {
    return {
      kind: 'refused',
      because: 'the_product_could_not_be_asked',
      reason: reasonOf(thrown),
    };
  }
}

async function signInIdentityRoute(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  if (request.method !== SIGN_IN_IDENTITY_METHOD) {
    response.setHeader('allow', SIGN_IN_IDENTITY_METHOD);
    answer(response, WRONG_METHOD, { deleted: false, reason: NOT_A_DELETION });
    return;
  }
  const token = tokenIn(request.headers.authorization);
  if (token === null) {
    answer(response, NO_SESSION, { deleted: false, reason: NO_TOKEN });
    return;
  }
  const removal = await removeOrRefuse(token);
  if (removal.kind === 'deleted') {
    answer(response, DELETED, { deleted: true });
    return;
  }
  answer(response, STATUS_BY_REFUSAL[removal.because], {
    deleted: false,
    reason: removal.reason,
  });
}

export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  await signInIdentityRoute(request, response);
}
