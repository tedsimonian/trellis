export interface FunctionComplexity {
  readonly path: string;
  readonly name: string;
  readonly cyclomatic: number;
  readonly cognitive: number;
}

export interface Score {
  readonly cyclomatic: number;
  readonly cognitive: number;
}

export type Baseline = Readonly<Record<string, Score>>;

export interface Regression {
  readonly key: string;
  readonly was: Score;
  readonly now: Score;
}

const BASELINE_MIN_CYCLOMATIC = 5;

const keyOf = (fn: FunctionComplexity) => `${fn.path}::${fn.name}`;

const worst = (a: Score | undefined, b: Score): Score =>
  a === undefined
    ? b
    : {
        cyclomatic: Math.max(a.cyclomatic, b.cyclomatic),
        cognitive: Math.max(a.cognitive, b.cognitive),
      };

const scoresByKey = (functions: readonly FunctionComplexity[]): Map<string, Score> => {
  const scores = new Map<string, Score>();
  for (const fn of functions) {
    const key = keyOf(fn);
    scores.set(key, worst(scores.get(key), { cyclomatic: fn.cyclomatic, cognitive: fn.cognitive }));
  }
  return scores;
};

export const buildBaseline = (functions: readonly FunctionComplexity[]): Baseline => {
  const entries = [...scoresByKey(functions)]
    .filter(([, score]) => score.cyclomatic >= BASELINE_MIN_CYCLOMATIC)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return Object.fromEntries(entries);
};

const isWorse = (was: Score, now: Score) =>
  now.cyclomatic > was.cyclomatic || now.cognitive > was.cognitive;

export const findRegressions = (
  baseline: Baseline,
  functions: readonly FunctionComplexity[],
): Regression[] => {
  const scores = scoresByKey(functions);
  return Object.entries(baseline).flatMap(([key, was]) => {
    const now = scores.get(key);
    return now !== undefined && isWorse(was, now) ? [{ key, was, now }] : [];
  });
};

export const findOrphans = (
  baseline: Baseline,
  functions: readonly FunctionComplexity[],
): string[] => {
  const scores = scoresByKey(functions);
  return Object.keys(baseline).filter((key) => !scores.has(key));
};
