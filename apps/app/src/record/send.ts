import { answerKey, type AnswerLog } from '../model/answer-log';
import {
  awaitsTheAccount,
  sendableOf,
  stillOwed,
  type Delivery,
  type Outbox,
  type Sendable,
  type SendingGround,
} from './outbox';

export type SendOutcome =
  | { readonly kind: 'sent' }
  | { readonly kind: 'refused'; readonly reason: string }
  | { readonly kind: 'unreachable' };

export type PostAnswer = (sendable: Sendable) => Promise<SendOutcome>;

function deliveryOf(outcome: SendOutcome): Delivery | null {
  if (outcome.kind === 'unreachable') return null;
  return outcome.kind === 'sent' ? 'sent' : { refused: outcome.reason };
}

export async function drain(
  log: AnswerLog,
  outbox: Outbox,
  ground: SendingGround,
  postAnswer: PostAnswer,
): Promise<Outbox> {
  const delivered: Record<string, Delivery> = {};
  for (const record of stillOwed(log, outbox)) {
    if (awaitsTheAccount(record, ground)) continue;
    const delivery = deliveryOf(await postAnswer(sendableOf(record, ground)));
    if (delivery === null) break;
    delivered[answerKey(record)] = delivery;
  }
  return delivered;
}
