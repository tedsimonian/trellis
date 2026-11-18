import { asJson } from '@trellis/db/postgrest';
import { supabase } from '../backend/supabase';
import { WRITE_TIMEOUT_MS } from '../backend/timeouts';

import type { PostAnswer, SendOutcome } from './send';

const RAISE_EXCEPTION = 'P0001';

const DATA_EXCEPTION_CLASS = '22';

const INTEGRITY_VIOLATION_CLASS = '23';

function isRefusal(code: string): boolean {
  return (
    code === RAISE_EXCEPTION ||
    code.startsWith(DATA_EXCEPTION_CLASS) ||
    code.startsWith(INTEGRITY_VIOLATION_CLASS)
  );
}

export const postAnswer: PostAnswer = async (sendable): Promise<SendOutcome> => {
  const response = await supabase
    .rpc('record_answer', { p_answer: asJson(sendable) })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));

  if (response.error !== null) {
    return isRefusal(response.error.code)
      ? { kind: 'refused', reason: response.error.message }
      : { kind: 'unreachable' };
  }

  return { kind: 'sent' };
};
