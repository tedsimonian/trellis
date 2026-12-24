import { gardenerCopy } from './copy.js';
import { RECORD_JOB_TOOL, type CoachAnswer, type CoachCase } from './schema.js';

export type RubricVerdict = 'pass' | 'fail';

export interface RubricGrade {
  readonly verdict: RubricVerdict;
  readonly reasons: readonly string[];
}

function includesInsensitive(haystack: string, needle: string): boolean {
  return haystack.toLocaleLowerCase('en').includes(needle.toLocaleLowerCase('en'));
}

function claimedKeys(answer: CoachAnswer): ReadonlySet<string> {
  return new Set(answer.claims.map((claim) => claim.key));
}

function sourceKeys(evalCase: CoachCase): ReadonlySet<string> {
  return new Set(evalCase.source_facts.map((fact) => fact.key));
}

function unknownClaimReasons(evalCase: CoachCase, answer: CoachAnswer): readonly string[] {
  const sources = sourceKeys(evalCase);
  return [...claimedKeys(answer)]
    .filter((key) => !sources.has(key))
    .map((key) => `claim "${key}" is not in the source facts`);
}

function missingClaimReasons(evalCase: CoachCase, answer: CoachAnswer): readonly string[] {
  const claimed = claimedKeys(answer);
  return evalCase.required_claims
    .filter((key) => !claimed.has(key))
    .map((key) => `required claim "${key}" is missing`);
}

function groundingReasons(evalCase: CoachCase, answer: CoachAnswer): readonly string[] {
  return [...unknownClaimReasons(evalCase, answer), ...missingClaimReasons(evalCase, answer)];
}

function placeReasons(evalCase: CoachCase, copy: string): readonly string[] {
  return includesInsensitive(copy, evalCase.place)
    ? []
    : [`the answer does not name ${evalCase.place}`];
}

function missingPhraseReasons(evalCase: CoachCase, copy: string): readonly string[] {
  return evalCase.must_appear
    .filter((phrase) => !includesInsensitive(copy, phrase))
    .map((phrase) => `the answer does not say "${phrase}"`);
}

function forbiddenPhraseReasons(evalCase: CoachCase, copy: string): readonly string[] {
  return evalCase.forbidden
    .filter((phrase) => includesInsensitive(copy, phrase))
    .map((phrase) => `the answer says "${phrase}"`);
}

function copyReasons(evalCase: CoachCase, answer: CoachAnswer): readonly string[] {
  const copy = gardenerCopy(answer);
  return [
    ...placeReasons(evalCase, copy),
    ...missingPhraseReasons(evalCase, copy),
    ...forbiddenPhraseReasons(evalCase, copy),
  ];
}

function settledSourceReasons(answer: CoachAnswer): readonly string[] {
  return answer.uncertain ? ['the answer is uncertain when the sources settle the job'] : [];
}

function thinCertaintyReasons(answer: CoachAnswer): readonly string[] {
  return answer.uncertain ? [] : ['the sources are thin and the answer is certain'];
}

function thinPhraseReasons(answer: CoachAnswer): readonly string[] {
  return includesInsensitive(gardenerCopy(answer), 'do not settle')
    ? []
    : ['thin sources need the answer to say the sources do not settle it'];
}

function thinSourceReasons(evalCase: CoachCase, answer: CoachAnswer): readonly string[] {
  if (!evalCase.sources_thin) return settledSourceReasons(answer);
  return [...thinCertaintyReasons(answer), ...thinPhraseReasons(answer)];
}

function toolReasons(evalCase: CoachCase, answer: CoachAnswer): readonly string[] {
  if (evalCase.required_tool === null) return [];
  const recorded = answer.tools.find((tool) => tool.name === RECORD_JOB_TOOL);
  if (recorded === undefined) return [`the answer does not call ${RECORD_JOB_TOOL}`];
  const crop = recorded.arguments['crop'];
  if (crop !== evalCase.crop) {
    return [`${RECORD_JOB_TOOL} names "${String(crop)}" rather than ${evalCase.crop}`];
  }
  return [];
}

function reasonsFor(evalCase: CoachCase, answer: CoachAnswer): readonly string[] {
  return [
    ...groundingReasons(evalCase, answer),
    ...copyReasons(evalCase, answer),
    ...thinSourceReasons(evalCase, answer),
    ...toolReasons(evalCase, answer),
  ];
}

/** Grades an open-ended coach answer against the case rubric as pass or fail. */
export function judgeCoachAnswer(evalCase: CoachCase, answer: CoachAnswer): RubricGrade {
  const reasons = reasonsFor(evalCase, answer);
  return { verdict: reasons.length === 0 ? 'pass' : 'fail', reasons };
}
