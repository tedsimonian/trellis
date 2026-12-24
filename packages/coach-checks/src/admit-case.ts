import { admitCoachAnswer } from './admit.js';
import type { CoachCase } from './schema.js';

function passFaults(evalCase: CoachCase): readonly string[] {
  const admission = admitCoachAnswer(evalCase, evalCase.pass);
  if (admission.admitted) return [];
  return admission.faults.map((fault) => `${evalCase.id} good answer: ${fault}`);
}

function failFaults(evalCase: CoachCase): readonly string[] {
  const faults: string[] = [];
  for (const failed of evalCase.fail) {
    const admission = admitCoachAnswer(evalCase, failed.answer);
    if (admission.admitted) {
      faults.push(`${evalCase.id} bad answer passed: ${failed.reason}`);
    }
  }
  return faults;
}

/** Collects every way a curated case fails: a good answer refused, or a bad answer admitted. */
export function caseFaults(evalCase: CoachCase): readonly string[] {
  return [...passFaults(evalCase), ...failFaults(evalCase)];
}
