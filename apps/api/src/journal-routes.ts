import { journalAnswerWriteSchema } from '@trellis/garden';

import { appVersionIn } from './analytics.js';
import type { SignedCall } from './garden-routes.js';
import { answerJson, readJson } from './http.js';

/**
 * Records one journal answer on the signed-in account.
 */
export async function saveJournalAnswer(call: SignedCall): Promise<void> {
  const answer = journalAnswerWriteSchema.parse(await readJson(call.request));
  const id = await call.deps.store.recordJournalAnswer(call.caller.personId, answer);
  await call.deps.analytics.capture({
    distinctId: call.caller.clerkUserId,
    event: 'journal_answer_recorded',
    appVersion: appVersionIn(call.request.headers['x-app-version']),
    properties: { outcome: answer.outcome },
  });
  answerJson(call.response, 201, { id });
}
