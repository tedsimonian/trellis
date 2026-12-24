import type { FlagState } from '@trellis/flags';

import type { SignedCall } from './garden-routes.js';
import { answerJson } from './http.js';
import { subjectFrom } from './flags.js';

/**
 * Answers every flag PostHog evaluated for this person, without recording an exposure.
 */
export async function readFlags(call: SignedCall): Promise<void> {
  const garden = await call.deps.store.readGarden(call.caller.personId);
  const reading = await call.deps.flags.readingFor(subjectFrom(call.caller.clerkUserId, garden));
  answerJson(call.response, 200, { flags: reading });
}

/**
 * Reads one flag at the moment it is used, and records the exposure an experiment counts.
 */
export async function readOneFlag(call: SignedCall, key: string): Promise<void> {
  const garden = await call.deps.store.readGarden(call.caller.personId);
  const state = await call.deps.flags.readFlag(subjectFrom(call.caller.clerkUserId, garden), key);
  answerJson(call.response, 200, flagAnswer(key, state));
}

function flagAnswer(key: string, state: FlagState): { key: string } & FlagState {
  return { key, on: state.on, variant: state.variant };
}
