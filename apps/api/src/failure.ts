import { ZodError, z } from 'zod';

const REFUSED = 400;
const FAILED = 500;

export class WriteRefusedByDatabase extends Error {}

export interface FailureAnswer {
  readonly status: number;
  readonly error: string;
}

/**
 * Tells a phone whether to give up on a request or try it again later. A body or a write the API
 * refuses answers 400. Anything else answers 500 and keeps its cause out of the reply.
 */
export function failureAnswer(error: unknown): FailureAnswer {
  if (error instanceof ZodError) return { status: REFUSED, error: z.prettifyError(error) };
  if (error instanceof SyntaxError) {
    return { status: REFUSED, error: 'The request body is not JSON.' };
  }
  if (error instanceof WriteRefusedByDatabase) return { status: REFUSED, error: error.message };
  return { status: FAILED, error: 'The API could not finish this. Try again later.' };
}
