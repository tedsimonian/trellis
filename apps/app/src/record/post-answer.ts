import { asJson } from '@trellis/db/postgrest';
import { supabase } from '../backend/supabase';

import type { PostAnswer, SendOutcome } from './send';

const POST_TIMEOUT_MS = 10_000;

// Postgres codes: class `22` is data the casts refused, class `23` a constraint, and `P0001` a
// `RAISE EXCEPTION` with no code of its own. https://www.postgresql.org/docs/current/errcodes-appendix.html
function isRefusal(code: string): boolean {
  return code === 'P0001' || code.startsWith('22') || code.startsWith('23');
}

export const postAnswer: PostAnswer = async (sendable): Promise<SendOutcome> => {
  const response = await supabase
    .rpc('record_answer', { p_answer: asJson(sendable) })
    .abortSignal(AbortSignal.timeout(POST_TIMEOUT_MS));

  if (response.error !== null) {
    return isRefusal(response.error.code)
      ? { kind: 'refused', reason: response.error.message }
      : { kind: 'unreachable' };
  }

  return { kind: 'sent' };
};
