export interface FunctionComplexity {
  readonly path: string;
  readonly name: string;
  readonly cyclomatic: number;
  readonly cognitive: number;
  readonly line_count: number;
}

export interface Score {
  readonly cyclomatic: number;
  readonly cognitive: number;
  readonly lines: number;
}

export type Baseline = Readonly<Record<string, Score>>;

export interface Regression {
  readonly key: string;
  readonly was: Score;
  readonly now: Score;
}

export interface OverlongFunction {
  readonly key: string;
  readonly lines: number;
}

const BASELINE_MIN_CYCLOMATIC = 5;
export const NEW_FUNCTION_MAX_LINES = 40;
const STYLE_FACTORY_NAME = 'createStyles';

const keyOf = (fn: FunctionComplexity) => `${fn.path}::${fn.name}`;

const isStyleFactory = (key: string) => key.endsWith(`::${STYLE_FACTORY_NAME}`);

const isOverlong = (key: string, score: Score) =>
  !isStyleFactory(key) && score.lines > NEW_FUNCTION_MAX_LINES;

const worst = (a: Score | undefined, b: Score): Score =>
  a === undefined
    ? b
    : {
        cyclomatic: Math.max(a.cyclomatic, b.cyclomatic),
        cognitive: Math.max(a.cognitive, b.cognitive),
        lines: Math.max(a.lines, b.lines),
      };

const scoresByKey = (functions: readonly FunctionComplexity[]): Map<string, Score> => {
  const scores = new Map<string, Score>();
  for (const fn of functions) {
    const key = keyOf(fn);
    scores.set(
      key,
      worst(scores.get(key), {
        cyclomatic: fn.cyclomatic,
        cognitive: fn.cognitive,
        lines: fn.line_count,
      }),
    );
  }
  return scores;
};

export const buildBaseline = (functions: readonly FunctionComplexity[]): Baseline => {
  const entries = [...scoresByKey(functions)]
    .filter(([key, score]) => score.cyclomatic >= BASELINE_MIN_CYCLOMATIC || isOverlong(key, score))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return Object.fromEntries(entries);
};

const isWorse = (key: string, was: Score, now: Score) =>
  now.cyclomatic > was.cyclomatic ||
  now.cognitive > was.cognitive ||
  (!isStyleFactory(key) && now.lines > was.lines);

export const findRegressions = (
  baseline: Baseline,
  functions: readonly FunctionComplexity[],
): Regression[] => {
  const scores = scoresByKey(functions);
  return Object.entries(baseline).flatMap(([key, was]) => {
    const now = scores.get(key);
    return now !== undefined && isWorse(key, was, now) ? [{ key, was, now }] : [];
  });
};

export const findOrphans = (
  baseline: Baseline,
  functions: readonly FunctionComplexity[],
): string[] => {
  const scores = scoresByKey(functions);
  return Object.keys(baseline).filter((key) => !scores.has(key));
};

export const findOverlong = (
  baseline: Baseline,
  functions: readonly FunctionComplexity[],
): OverlongFunction[] =>
  [...scoresByKey(functions)].flatMap(([key, score]) =>
    !(key in baseline) && isOverlong(key, score) ? [{ key, lines: score.lines }] : [],
  );
