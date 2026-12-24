import { readCoachAnswer } from './fixed-checks.js';
import { judgeCoachAnswer } from './rubric.js';
import type { CoachCase } from './schema.js';

export interface Admission {
  readonly admitted: boolean;
  readonly faults: readonly string[];
}

/** Admits a coach answer only when the fixed checks and the rubric both pass. */
export function admitCoachAnswer(evalCase: CoachCase, raw: unknown): Admission {
  const checked = readCoachAnswer(raw);
  if (checked.answer === null || checked.faults.length > 0) {
    return { admitted: false, faults: checked.faults };
  }
  const grade = judgeCoachAnswer(evalCase, checked.answer);
  if (grade.verdict === 'fail') return { admitted: false, faults: grade.reasons };
  return { admitted: true, faults: [] };
}
