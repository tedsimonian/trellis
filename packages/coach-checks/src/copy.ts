import type { CoachAnswer } from './schema.js';

export function gardenerCopy(answer: CoachAnswer): string {
  return [answer.headline, answer.card_body, answer.instructions, answer.success_criterion].join(
    '\n',
  );
}

export function copyFields(answer: CoachAnswer): readonly (readonly [string, string])[] {
  return [
    ['headline', answer.headline],
    ['card_body', answer.card_body],
    ['instructions', answer.instructions],
    ['success_criterion', answer.success_criterion],
  ];
}
